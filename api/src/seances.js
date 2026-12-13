// Les séances d'une formation (réservé aux admins),
// montés sous /api/admin (voir index.js).
// Une séance = une date + une heure de début + une heure de fin.
import { Hono } from 'hono'
import { exigerRole } from './auth.js'

export const seancesAdmin = new Hono()
seancesAdmin.use('*', exigerRole('admin'))

// Une date AAAA-MM-JJ, une heure HH:MM.
const DATE = /^\d{4}-\d{2}-\d{2}$/
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/

// Lit un identifiant dans l'adresse (ex. le 3 de /formations/3/seances).
function lireId(c) {
  const id = Number(c.req.param('id'))
  return Number.isInteger(id) && id > 0 ? id : null
}

// Vérifie des horaires ; renvoie un message d'erreur, ou null si tout va bien.
function erreurHoraires(debut, fin) {
  if (!HEURE.test(debut ?? '') || !HEURE.test(fin ?? '')) return 'Heures invalides (format HH:MM)'
  if (fin <= debut) return "L'heure de fin doit être après l'heure de début"
  return null
}

// Jour de la semaine d'une date : 0 = dimanche, 1 = lundi … 6 = samedi.
// On lit la date en UTC pour que le fuseau horaire ne décale pas le jour.
function jourDeLaSemaine(date) {
  return new Date(date + 'T00:00:00Z').getUTCDay()
}

// Toutes les dates entre debut et fin (incluses), au format AAAA-MM-JJ.
function datesEntre(debut, fin) {
  const dates = []
  const jour = new Date(debut + 'T00:00:00Z')
  const dernier = new Date(fin + 'T00:00:00Z')
  while (jour <= dernier) {
    dates.push(jour.toISOString().slice(0, 10))
    jour.setUTCDate(jour.getUTCDate() + 1)
  }
  return dates
}

// La formation, avec ses dates (début et fin peuvent être vides tant que l'admin ne les a pas choisies).
async function lireFormation(env, id) {
  return env.DB.prepare('SELECT id, date_debut, date_fin FROM formations WHERE id = ?').bind(id).first()
}

async function listeSeances(env, formationId) {
  const { results } = await env.DB.prepare(
    `SELECT id, date, heure_debut, heure_fin FROM seances
     WHERE formation_id = ? ORDER BY date, heure_debut`
  )
    .bind(formationId)
    .all()
  return results
}

// GET /api/admin/formations/:id/seances : les séances d'une formation, dans l'ordre.
seancesAdmin.get('/formations/:id/seances', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  if (!(await lireFormation(c.env, id))) return c.json({ erreur: 'Formation introuvable' }, 404)
  return c.json(await listeSeances(c.env, id))
})

// POST /api/admin/formations/:id/seances/generer
// Corps : { creneaux: [{ jour: 2, heure_debut: '09:00', heure_fin: '13:00' }, …] }
// Crée une séance pour chaque date de la formation qui tombe un des jours choisis.
// Les séances existantes sont REMPLACÉES (l'écran prévient l'admin avant).
seancesAdmin.post('/formations/:id/seances/generer', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const formation = await lireFormation(c.env, id)
  if (!formation) return c.json({ erreur: 'Formation introuvable' }, 404)
  if (!formation.date_debut) return c.json({ erreur: "Choisissez et enregistrez d'abord les dates de la formation" }, 400)

  const { creneaux } = await c.req.json()
  if (!Array.isArray(creneaux) || creneaux.length === 0 || creneaux.length > 7) {
    return c.json({ erreur: 'Choisissez entre 1 et 7 créneaux' }, 400)
  }
  for (const cr of creneaux) {
    if (!Number.isInteger(cr.jour) || cr.jour < 0 || cr.jour > 6) return c.json({ erreur: 'Jour invalide' }, 400)
    const erreur = erreurHoraires(cr.heure_debut, cr.heure_fin)
    if (erreur) return c.json({ erreur }, 400)
  }

  // Pour chaque date de la formation, on garde les créneaux du même jour de la semaine.
  const nouvelles = []
  for (const date of datesEntre(formation.date_debut, formation.date_fin)) {
    for (const cr of creneaux) {
      if (cr.jour === jourDeLaSemaine(date)) nouvelles.push([date, cr.heure_debut, cr.heure_fin])
    }
  }
  if (nouvelles.length === 0) {
    return c.json({ erreur: 'Aucun de ces jours ne tombe entre le début et la fin de la formation' }, 400)
  }

  // batch() envoie toutes les requêtes ensemble, dans une seule transaction :
  // soit tout réussit, soit rien n'est changé (jamais de séances à moitié remplacées).
  const insertion = c.env.DB.prepare('INSERT INTO seances (formation_id, date, heure_debut, heure_fin) VALUES (?, ?, ?, ?)')
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM seances WHERE formation_id = ?').bind(id),
    ...nouvelles.map((s) => insertion.bind(id, ...s)),
  ])
  return c.json(await listeSeances(c.env, id), 201)
})

// POST /api/admin/formations/:id/seances : ajouter une séance (ex. séance de rattrapage).
seancesAdmin.post('/formations/:id/seances', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const formation = await lireFormation(c.env, id)
  if (!formation) return c.json({ erreur: 'Formation introuvable' }, 404)

  const { date, heure_debut, heure_fin } = await c.req.json()
  const erreur = verifierSeance(formation, date, heure_debut, heure_fin)
  if (erreur) return c.json({ erreur }, 400)

  await c.env.DB.prepare('INSERT INTO seances (formation_id, date, heure_debut, heure_fin) VALUES (?, ?, ?, ?)')
    .bind(id, date, heure_debut, heure_fin)
    .run()
  return c.json(await listeSeances(c.env, id), 201)
})

// Une séance doit tomber entre le début et la fin de sa formation.
function verifierSeance(formation, date, debut, fin) {
  if (!formation.date_debut) return "Choisissez et enregistrez d'abord les dates de la formation"
  if (!DATE.test(date ?? '') || Number.isNaN(Date.parse(date))) return 'Date invalide'
  if (date < formation.date_debut || date > formation.date_fin) return 'La séance doit être entre le début et la fin de la formation'
  return erreurHoraires(debut, fin)
}

// PUT /api/admin/seances/:id : déplacer une séance (jour férié, report…).
seancesAdmin.put('/seances/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const seance = await c.env.DB.prepare('SELECT formation_id FROM seances WHERE id = ?').bind(id).first()
  if (!seance) return c.json({ erreur: 'Séance introuvable' }, 404)
  const formation = await lireFormation(c.env, seance.formation_id)

  const { date, heure_debut, heure_fin } = await c.req.json()
  const erreur = verifierSeance(formation, date, heure_debut, heure_fin)
  if (erreur) return c.json({ erreur }, 400)

  await c.env.DB.prepare('UPDATE seances SET date = ?, heure_debut = ?, heure_fin = ? WHERE id = ?')
    .bind(date, heure_debut, heure_fin, id)
    .run()
  return c.json(await listeSeances(c.env, seance.formation_id))
})

// DELETE /api/admin/seances/:id : supprimer une séance (ex. annulée).
seancesAdmin.delete('/seances/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const seance = await c.env.DB.prepare('SELECT formation_id FROM seances WHERE id = ?').bind(id).first()
  if (!seance) return c.json({ erreur: 'Séance introuvable' }, 404)
  await c.env.DB.prepare('DELETE FROM seances WHERE id = ?').bind(id).run()
  return c.json(await listeSeances(c.env, seance.formation_id))
})
