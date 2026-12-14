// Gestion du catalogue par les admins : les formations.
// Depuis la migration 0012 (choix de Kevin, 13/12), il n'y a plus de sessions :
// une formation a lieu UNE fois, et ses dates sont rangées directement dans la table formations.
// Toutes ces routes sont montées sous /api/admin (voir index.js).
import { Hono } from 'hono'
import { exigerRole } from './auth.js'
import { lireImage, reponseImage } from './images.js'
import { slugLibre } from './slug.js'

export const catalogueAdmin = new Hono()

// Toutes les routes de ce fichier sont réservées aux admins (email vérifié).
catalogueAdmin.use('*', exigerRole('admin'))

// ---------------------------------------------------------------------------
// Vérification des données envoyées par le formulaire.
// On ne fait JAMAIS confiance au navigateur : le serveur revérifie tout.
// ---------------------------------------------------------------------------

// Nettoie un texte : enlève les espaces autour, et renvoie null s'il est vide.
function texte(valeur) {
  if (typeof valeur !== 'string') return null
  const propre = valeur.trim()
  return propre === '' ? null : propre
}

// Une date au format AAAA-MM-JJ (celui que renvoie <input type="date">).
function dateValide(valeur) {
  return typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valeur) && !Number.isNaN(Date.parse(valeur))
}

// Renvoie { erreur } si quelque chose ne va pas, sinon { valeurs } prêtes pour SQL.
function verifierFormation(corps) {
  const titre = texte(corps.titre)
  const description = texte(corps.description)
  const duree = Number(corps.duree_heures)
  if (!titre) return { erreur: 'Le titre est obligatoire' }
  if (!description) return { erreur: 'La description est obligatoire' }
  if (!Number.isInteger(duree) || duree <= 0) return { erreur: 'La durée doit être un nombre d\'heures positif' }
  // Type : 'formation' (par défaut) ou 'acces_libre'. Un accès libre n'est jamais certifiant.
  const type = corps.type === 'acces_libre' ? 'acces_libre' : 'formation'
  const certifiante = type === 'formation' && corps.certifiante ? 1 : 0
  return {
    valeurs: [titre, description, texte(corps.public_vise), texte(corps.prerequis), duree, corps.publiee ? 1 : 0, certifiante, type],
  }
}

// Date du jour au format AAAA-MM-JJ (en UTC, comme date('now') de SQLite ; Conakry est à UTC+0).
function aujourdhui() {
  return new Date().toISOString().slice(0, 10)
}

// Les dates, les places et le formateur de la formation (onglet Informations).
// "env" sert à vérifier que le formateur existe.
async function verifierDates(env, corps) {
  const { date_debut, date_fin } = corps
  const places = Number(corps.places_max)
  if (!dateValide(date_debut) || !dateValide(date_fin)) return { erreur: 'Les dates de début et de fin sont obligatoires' }
  // Au format AAAA-MM-JJ, comparer deux textes revient à comparer les dates.
  if (date_fin < date_debut) return { erreur: 'La date de fin doit être après la date de début' }
  if (!Number.isInteger(places) || places <= 0) return { erreur: 'Le nombre de places doit être positif' }

  // Le formateur est facultatif ; s'il est indiqué, il doit exister avec le rôle formateur ou admin
  // (à la Station IA, la plupart des formateurs sont aussi admins).
  let formateurId = null
  if (corps.formateur_id) {
    formateurId = Number(corps.formateur_id)
    const formateur = await env.DB.prepare(`SELECT id FROM utilisateurs WHERE id = ? AND role IN ('formateur', 'admin')`)
      .bind(formateurId)
      .first()
    if (!formateur) return { erreur: 'Formateur introuvable' }
  }

  return {
    valeurs: [formateurId, date_debut, date_fin, places],
  }
}

// La période de candidature (carte sous le formulaire de l'onglet Informations), comparée à la date de début de la formation.
// Les candidatures s'ouvrent toutes seules le jour de l'ouverture et se ferment après la date limite.
function verifierPeriode(corps, dateDebut) {
  const ouverture = corps.date_ouverture_candidature
  const limite = corps.date_limite_candidature ? corps.date_limite_candidature : null
  if (!dateValide(ouverture)) return { erreur: "La date d'ouverture des candidatures est obligatoire" }
  if (limite && !dateValide(limite)) return { erreur: 'Date limite de candidature invalide' }
  if (ouverture >= dateDebut) return { erreur: "L'ouverture des candidatures doit être avant le début de la formation" }
  if (limite && limite > dateDebut) return { erreur: 'La date limite de candidature doit être avant le début' }
  if (limite && ouverture > limite) return { erreur: "L'ouverture des candidatures doit être avant la date limite" }
  return { valeurs: [ouverture, limite] }
}

// Lit un identifiant dans l'adresse (ex. le 3 de /formations/3).
function lireId(c, nom = 'id') {
  const id = Number(c.req.param(nom))
  return Number.isInteger(id) && id > 0 ? id : null
}

// ---------------------------------------------------------------------------
// Formations
// ---------------------------------------------------------------------------

// GET /api/admin/formations : toutes les formations, publiées ou non.
// Les noms des colonnes calculées sont gardés (sessions_ouvertes, etc.) pour ne pas changer les cartes :
// ils valent maintenant 0 ou 1, car une formation n'a plus qu'une seule période.
// Seules comptent les candidatures d'une formation PAS ENCORE COMMENCÉE :
// une fois la formation commencée, il est trop tard pour les traiter.
catalogueAdmin.get('/formations', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT f.id, f.titre, f.duree_heures, f.publiee, f.certifiante, f.type, f.couverture_version,
       CASE WHEN f.date_fin >= date('now') THEN 1 ELSE 0 END AS sessions_a_venir,
       CASE WHEN f.date_fin >= date('now') THEN f.date_debut END AS prochaine_session,
       CASE WHEN f.date_debut > date('now')
            THEN (SELECT COUNT(*) FROM candidatures ca WHERE ca.formation_id = f.id AND ca.statut = 'en_attente')
            ELSE 0 END AS candidatures_en_attente,
       -- 1 si le public peut candidater en ce moment (mêmes règles que le formulaire public).
       CASE WHEN f.publiee = 1 AND f.date_ouverture_candidature <= date('now')
             AND f.date_debut > date('now')
             AND (f.date_limite_candidature IS NULL OR f.date_limite_candidature >= date('now'))
            THEN 1 ELSE 0 END AS sessions_ouvertes,
       -- Pour les filtres « En cours » et « Terminées ».
       CASE WHEN f.date_debut <= date('now') AND f.date_fin >= date('now') THEN 1 ELSE 0 END AS sessions_en_cours,
       CASE WHEN f.date_fin < date('now') THEN 1 ELSE 0 END AS sessions_terminees
     FROM formations f
     ORDER BY f.publiee DESC, f.titre`
  ).all()
  return c.json(results)
})

// POST /api/admin/formations : créer une formation avec ses dates.
catalogueAdmin.post('/formations', async (c) => {
  const corps = await c.req.json()
  const { erreur, valeurs } = verifierFormation(corps)
  if (erreur) return c.json({ erreur }, 400)
  // On vérifie les dates AVANT d'écrire quoi que ce soit.
  const dates = await verifierDates(c.env, corps)
  if (dates.erreur) return c.json({ erreur: dates.erreur }, 400)
  // À la création, les candidatures ouvrent aujourd'hui par défaut, sans date limite.
  // L'admin ajuste ensuite la période dans la carte « Période de candidature » (onglet Informations).
  const periode = verifierPeriode({ date_ouverture_candidature: aujourdhui() }, dates.valeurs[1])
  if (periode.erreur) return c.json({ erreur: 'La formation doit commencer après aujourd\'hui' }, 400)

  const resultat = await c.env.DB.prepare(
    `INSERT INTO formations (titre, description, public_vise, prerequis, duree_heures, publiee, certifiante, type,
       formateur_id, date_debut, date_fin, places_max, date_ouverture_candidature, date_limite_candidature, slug)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    // Le slug (lien public lisible) est calculé UNE fois, à partir du titre : il ne changera plus.
    .bind(...valeurs, ...dates.valeurs, ...periode.valeurs, await slugLibre(c.env.DB, valeurs[0]))
    .run()
  // last_row_id : l'identifiant que SQLite vient d'attribuer à la nouvelle ligne.
  return c.json({ id: resultat.meta.last_row_id }, 201)
})

// GET /api/admin/formations/:id : une formation, ses dates et quelques compteurs.
catalogueAdmin.get('/formations/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)

  const formation = await c.env.DB.prepare(
    `SELECT f.id, f.slug, f.titre, f.description, f.public_vise, f.prerequis, f.duree_heures, f.publiee,
       f.certifiante, f.type, f.couverture_version,
       f.formateur_id, f.date_debut, f.date_fin, f.places_max, f.date_ouverture_candidature, f.date_limite_candidature,
       -- 1 si on peut candidater aujourd'hui (mêmes règles que le formulaire public, publication à part).
       CASE WHEN f.date_ouverture_candidature <= date('now') AND f.date_debut > date('now')
             AND (f.date_limite_candidature IS NULL OR f.date_limite_candidature >= date('now'))
            THEN 1 ELSE 0 END AS candidatures_ouvertes,
       u.prenom || ' ' || u.nom AS formateur,
       (SELECT COUNT(*) FROM candidatures ca WHERE ca.formation_id = f.id) AS nb_candidatures,
       (SELECT COUNT(*) FROM seances se WHERE se.formation_id = f.id) AS nb_seances
     FROM formations f
     LEFT JOIN utilisateurs u ON u.id = f.formateur_id
     WHERE f.id = ?`
  )
    .bind(id)
    .first()
  if (!formation) return c.json({ erreur: 'Formation introuvable' }, 404)
  return c.json(formation)
})

// PUT /api/admin/formations/:id : modifier une formation et ses dates.
catalogueAdmin.put('/formations/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const corps = await c.req.json()
  const { erreur, valeurs } = verifierFormation(corps)
  if (erreur) return c.json({ erreur }, 400)
  const dates = await verifierDates(c.env, corps)
  if (dates.erreur) return c.json({ erreur: dates.erreur }, 400)

  // Si on raccourcit les dates, aucune séance ne doit se retrouver en dehors.
  const [, nouveauDebut, nouvelleFin] = dates.valeurs
  const horsDates = await c.env.DB.prepare(
    'SELECT COUNT(*) AS n FROM seances WHERE formation_id = ? AND (date < ? OR date > ?)'
  )
    .bind(id, nouveauDebut, nouvelleFin)
    .first()
  if (horsDates.n > 0) {
    return c.json({ erreur: `${horsDates.n} séance(s) tomberaient en dehors des nouvelles dates : déplacez-les ou supprimez-les d'abord` }, 409)
  }

  // La période de candidature (réglée dans sa propre carte) doit rester avant le nouveau début.
  const actuelle = await c.env.DB.prepare(
    'SELECT date_ouverture_candidature, date_limite_candidature FROM formations WHERE id = ?'
  )
    .bind(id)
    .first()
  if (!actuelle) return c.json({ erreur: 'Formation introuvable' }, 404)
  if (actuelle.date_ouverture_candidature) {
    const periode = verifierPeriode(actuelle, nouveauDebut)
    if (periode.erreur) {
      return c.json({ erreur: `${periode.erreur}. Modifiez d'abord la période de candidature plus bas.` }, 409)
    }
  }

  const resultat = await c.env.DB.prepare(
    `UPDATE formations
     SET titre = ?, description = ?, public_vise = ?, prerequis = ?, duree_heures = ?, publiee = ?, certifiante = ?, type = ?,
         formateur_id = ?, date_debut = ?, date_fin = ?, places_max = ?
     WHERE id = ?`
  )
    .bind(...valeurs, ...dates.valeurs, id)
    .run()
  if (resultat.meta.changes === 0) return c.json({ erreur: 'Formation introuvable' }, 404)
  return c.json({ ok: true })
})

// PUT /api/admin/formations/:id/periode-candidatures  { date_ouverture_candidature, date_limite_candidature }
// La période de candidature, enregistrée à part depuis sa carte, sous le formulaire de l'onglet Informations.
catalogueAdmin.put('/formations/:id/periode-candidatures', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const formation = await c.env.DB.prepare('SELECT date_debut FROM formations WHERE id = ?').bind(id).first()
  if (!formation) return c.json({ erreur: 'Formation introuvable' }, 404)
  if (!formation.date_debut) return c.json({ erreur: "Choisissez d'abord les dates de la formation" }, 400)

  const periode = verifierPeriode(await c.req.json(), formation.date_debut)
  if (periode.erreur) return c.json({ erreur: periode.erreur }, 400)

  await c.env.DB.prepare(
    'UPDATE formations SET date_ouverture_candidature = ?, date_limite_candidature = ? WHERE id = ?'
  )
    .bind(...periode.valeurs, id)
    .run()
  return c.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Image de couverture d'une formation (rangée dans R2, comme les photos de profil)
// ---------------------------------------------------------------------------

// Le navigateur réduit l'image à 1080 x 1350 px (format 4/5) avant l'envoi (environ 150 à 300 Ko).
const TAILLE_MAX_COUVERTURE = 2 * 1024 * 1024 // 2 Mo

// PUT /api/admin/formations/:id/couverture : le corps de la requête EST l'image.
catalogueAdmin.put('/formations/:id/couverture', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const existe = await c.env.DB.prepare('SELECT id FROM formations WHERE id = ?').bind(id).first()
  if (!existe) return c.json({ erreur: 'Formation introuvable' }, 404)

  const { octets, type, erreur, statut } = await lireImage(c, TAILLE_MAX_COUVERTURE)
  if (erreur) return c.json({ erreur }, statut)

  await c.env.FICHIERS.put(`couvertures/${id}`, octets, { httpMetadata: { contentType: type } })
  const version = Date.now()
  await c.env.DB.prepare('UPDATE formations SET couverture_version = ? WHERE id = ?').bind(version, id).run()
  return c.json({ couverture_version: version })
})

// DELETE /api/admin/formations/:id/couverture : retire l'image (retour au bandeau de couleur).
catalogueAdmin.delete('/formations/:id/couverture', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  await c.env.FICHIERS.delete(`couvertures/${id}`)
  await c.env.DB.prepare('UPDATE formations SET couverture_version = NULL WHERE id = ?').bind(id).run()
  return c.json({ ok: true })
})

// GET /api/admin/formations/:id/couverture : affiche l'image (réservé aux admins pour l'instant).
catalogueAdmin.get('/formations/:id/couverture', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Image introuvable' }, 404)
  const objet = await c.env.FICHIERS.get(`couvertures/${id}`)
  if (!objet) return c.json({ erreur: 'Image introuvable' }, 404)
  return reponseImage(objet)
})

// GET /api/admin/formateurs : la liste des formateurs, pour le choix dans la fiche d'une formation.
catalogueAdmin.get('/formateurs', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, prenom || ' ' || nom AS nom FROM utilisateurs
     WHERE role IN ('formateur', 'admin') AND email_verifie = 1 ORDER BY nom`
  ).all()
  return c.json(results)
})
