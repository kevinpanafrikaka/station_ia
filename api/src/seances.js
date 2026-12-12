// Les séances d'une session et ses jours d'accès libre (réservé aux admins),
// montés sous /api/admin (voir index.js).
// Une séance = une date + une heure de début + une heure de fin.
import { Hono } from 'hono'
import { exigerRole } from './auth.js'

export const seancesAdmin = new Hono()
seancesAdmin.use('*', exigerRole('admin'))

// Une date AAAA-MM-JJ, une heure HH:MM.
const DATE = /^\d{4}-\d{2}-\d{2}$/
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/

// Lit un identifiant dans l'adresse (ex. le 3 de /sessions/3/seances).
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

async function lireSession(env, id) {
  return env.DB.prepare('SELECT id, date_debut, date_fin FROM sessions WHERE id = ?').bind(id).first()
}

async function listeSeances(env, sessionId) {
  const { results } = await env.DB.prepare(
    `SELECT id, date, heure_debut, heure_fin FROM seances
     WHERE session_id = ? ORDER BY date, heure_debut`
  )
    .bind(sessionId)
    .all()
  return results
}

// GET /api/admin/sessions/:id/seances : les séances d'une session, dans l'ordre.
seancesAdmin.get('/sessions/:id/seances', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  if (!(await lireSession(c.env, id))) return c.json({ erreur: 'Session introuvable' }, 404)
  return c.json(await listeSeances(c.env, id))
})

// POST /api/admin/sessions/:id/seances/generer
// Corps : { creneaux: [{ jour: 2, heure_debut: '09:00', heure_fin: '13:00' }, …] }
// Crée une séance pour chaque date de la session qui tombe un des jours choisis.
// Les séances existantes sont REMPLACÉES (l'écran prévient l'admin avant).
seancesAdmin.post('/sessions/:id/seances/generer', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const session = await lireSession(c.env, id)
  if (!session) return c.json({ erreur: 'Session introuvable' }, 404)

  const { creneaux } = await c.req.json()
  if (!Array.isArray(creneaux) || creneaux.length === 0 || creneaux.length > 7) {
    return c.json({ erreur: 'Choisissez entre 1 et 7 créneaux' }, 400)
  }
  for (const cr of creneaux) {
    if (!Number.isInteger(cr.jour) || cr.jour < 0 || cr.jour > 6) return c.json({ erreur: 'Jour invalide' }, 400)
    const erreur = erreurHoraires(cr.heure_debut, cr.heure_fin)
    if (erreur) return c.json({ erreur }, 400)
  }

  // Pour chaque date de la session, on garde les créneaux du même jour de la semaine.
  const nouvelles = []
  for (const date of datesEntre(session.date_debut, session.date_fin)) {
    for (const cr of creneaux) {
      if (cr.jour === jourDeLaSemaine(date)) nouvelles.push([date, cr.heure_debut, cr.heure_fin])
    }
  }
  if (nouvelles.length === 0) {
    return c.json({ erreur: 'Aucun de ces jours ne tombe entre le début et la fin de la session' }, 400)
  }

  // batch() envoie toutes les requêtes ensemble, dans une seule transaction :
  // soit tout réussit, soit rien n'est changé (jamais de séances à moitié remplacées).
  const insertion = c.env.DB.prepare('INSERT INTO seances (session_id, date, heure_debut, heure_fin) VALUES (?, ?, ?, ?)')
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM seances WHERE session_id = ?').bind(id),
    ...nouvelles.map((s) => insertion.bind(id, ...s)),
  ])
  return c.json(await listeSeances(c.env, id), 201)
})

// POST /api/admin/sessions/:id/seances : ajouter une séance (ex. séance de rattrapage).
seancesAdmin.post('/sessions/:id/seances', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const session = await lireSession(c.env, id)
  if (!session) return c.json({ erreur: 'Session introuvable' }, 404)

  const { date, heure_debut, heure_fin } = await c.req.json()
  const erreur = verifierSeance(session, date, heure_debut, heure_fin)
  if (erreur) return c.json({ erreur }, 400)

  await c.env.DB.prepare('INSERT INTO seances (session_id, date, heure_debut, heure_fin) VALUES (?, ?, ?, ?)')
    .bind(id, date, heure_debut, heure_fin)
    .run()
  return c.json(await listeSeances(c.env, id), 201)
})

// Une séance doit tomber entre le début et la fin de sa session.
function verifierSeance(session, date, debut, fin) {
  if (!DATE.test(date ?? '') || Number.isNaN(Date.parse(date))) return 'Date invalide'
  if (date < session.date_debut || date > session.date_fin) return 'La séance doit être entre le début et la fin de la session'
  return erreurHoraires(debut, fin)
}

// PUT /api/admin/seances/:id : déplacer une séance (jour férié, report…).
seancesAdmin.put('/seances/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const seance = await c.env.DB.prepare('SELECT session_id FROM seances WHERE id = ?').bind(id).first()
  if (!seance) return c.json({ erreur: 'Séance introuvable' }, 404)
  const session = await lireSession(c.env, seance.session_id)

  const { date, heure_debut, heure_fin } = await c.req.json()
  const erreur = verifierSeance(session, date, heure_debut, heure_fin)
  if (erreur) return c.json({ erreur }, 400)

  await c.env.DB.prepare('UPDATE seances SET date = ?, heure_debut = ?, heure_fin = ? WHERE id = ?')
    .bind(date, heure_debut, heure_fin, id)
    .run()
  return c.json(await listeSeances(c.env, seance.session_id))
})

// DELETE /api/admin/seances/:id : supprimer une séance (ex. annulée).
seancesAdmin.delete('/seances/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const seance = await c.env.DB.prepare('SELECT session_id FROM seances WHERE id = ?').bind(id).first()
  if (!seance) return c.json({ erreur: 'Séance introuvable' }, 404)
  await c.env.DB.prepare('DELETE FROM seances WHERE id = ?').bind(id).run()
  return c.json(await listeSeances(c.env, seance.session_id))
})

// ---------------------------------------------------------------------------
// Jours d'accès libre : après la session, ouverts à tous, seulement affichés sur le site.
// ---------------------------------------------------------------------------

async function listeAccesLibre(env, sessionId) {
  const { results } = await env.DB.prepare(
    `SELECT id, date, heure_debut, heure_fin FROM jours_acces_libre
     WHERE session_id = ? ORDER BY date, heure_debut`
  )
    .bind(sessionId)
    .all()
  return results
}

// GET /api/admin/sessions/:id/acces-libre
seancesAdmin.get('/sessions/:id/acces-libre', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  if (!(await lireSession(c.env, id))) return c.json({ erreur: 'Session introuvable' }, 404)
  return c.json(await listeAccesLibre(c.env, id))
})

// POST /api/admin/sessions/:id/acces-libre  { date, heure_debut, heure_fin }
// Le jour doit tomber APRÈS la fin de la session (c'est la règle de la Station IA).
seancesAdmin.post('/sessions/:id/acces-libre', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const session = await lireSession(c.env, id)
  if (!session) return c.json({ erreur: 'Session introuvable' }, 404)

  const { date, heure_debut, heure_fin } = await c.req.json()
  if (!DATE.test(date ?? '') || Number.isNaN(Date.parse(date))) return c.json({ erreur: 'Date invalide' }, 400)
  if (date <= session.date_fin) return c.json({ erreur: "Un jour d'accès libre doit être après la fin de la session" }, 400)
  const erreur = erreurHoraires(heure_debut, heure_fin)
  if (erreur) return c.json({ erreur }, 400)

  await c.env.DB.prepare('INSERT INTO jours_acces_libre (session_id, date, heure_debut, heure_fin) VALUES (?, ?, ?, ?)')
    .bind(id, date, heure_debut, heure_fin)
    .run()
  return c.json(await listeAccesLibre(c.env, id), 201)
})

// DELETE /api/admin/acces-libre/:id
seancesAdmin.delete('/acces-libre/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const jour = await c.env.DB.prepare('SELECT session_id FROM jours_acces_libre WHERE id = ?').bind(id).first()
  if (!jour) return c.json({ erreur: 'Jour introuvable' }, 404)
  await c.env.DB.prepare('DELETE FROM jours_acces_libre WHERE id = ?').bind(id).run()
  return c.json(await listeAccesLibre(c.env, jour.session_id))
})
