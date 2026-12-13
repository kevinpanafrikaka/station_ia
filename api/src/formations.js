// Gestion du catalogue par les admins : formations et sessions.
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

// Même principe pour une session. "env" sert à vérifier que le formateur existe.
async function verifierSession(env, corps) {
  const { date_debut, date_fin, date_limite_candidature } = corps
  const places = Number(corps.places_max)
  if (!dateValide(date_debut) || !dateValide(date_fin)) return { erreur: 'Les dates de début et de fin sont obligatoires' }
  // Au format AAAA-MM-JJ, comparer deux textes revient à comparer les dates.
  if (date_fin < date_debut) return { erreur: 'La date de fin doit être après la date de début' }
  if (!Number.isInteger(places) || places <= 0) return { erreur: 'Le nombre de places doit être positif' }

  const limite = date_limite_candidature ? date_limite_candidature : null
  if (limite && !dateValide(limite)) return { erreur: 'Date limite de candidature invalide' }
  if (limite && limite > date_debut) return { erreur: 'La date limite de candidature doit être avant le début' }

  // Date d'ouverture des candidatures : obligatoire. Les candidatures s'ouvrent toutes seules ce jour-là.
  const ouverture = corps.date_ouverture_candidature
  if (!dateValide(ouverture)) return { erreur: "La date d'ouverture des candidatures est obligatoire" }
  if (ouverture >= date_debut) return { erreur: "L'ouverture des candidatures doit être avant le début de la session" }
  if (limite && ouverture > limite) return { erreur: "L'ouverture des candidatures doit être avant la date limite" }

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
    valeurs: [formateurId, date_debut, date_fin, places, ouverture, limite],
  }
}

// Lit un identifiant dans l'adresse (ex. le 3 de /formations/3).
function lireId(c, nom = 'id') {
  const id = Number(c.req.param(nom))
  return Number.isInteger(id) && id > 0 ? id : null
}

// ---------------------------------------------------------------------------
// Formations
// ---------------------------------------------------------------------------

// GET /api/admin/formations : toutes les formations, publiées ou non,
// avec le nombre de sessions à venir et de candidatures en attente.
// Seules comptent les candidatures des sessions PAS ENCORE COMMENCÉES :
// une fois la session commencée, il est trop tard pour les traiter.
catalogueAdmin.get('/formations', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT f.id, f.titre, f.duree_heures, f.publiee, f.certifiante, f.type, f.couverture_version,
       COUNT(s.id) AS sessions_a_venir,
       MIN(s.date_debut) AS prochaine_session,
       (SELECT COUNT(*) FROM candidatures ca JOIN sessions s2 ON s2.id = ca.session_id
        WHERE s2.formation_id = f.id AND ca.statut = 'en_attente'
          AND s2.date_debut > date('now')) AS candidatures_en_attente,
       -- Sessions où le public peut candidater en ce moment (mêmes règles que le formulaire public).
       (SELECT COUNT(*) FROM sessions s3
        WHERE s3.formation_id = f.id AND f.publiee = 1
          AND s3.date_ouverture_candidature <= date('now')
          AND s3.date_debut > date('now')
          AND (s3.date_limite_candidature IS NULL OR s3.date_limite_candidature >= date('now'))) AS sessions_ouvertes,
       -- Pour les filtres « En cours » et « Terminées ».
       (SELECT COUNT(*) FROM sessions s4 WHERE s4.formation_id = f.id
          AND s4.date_debut <= date('now') AND s4.date_fin >= date('now')) AS sessions_en_cours,
       (SELECT COUNT(*) FROM sessions s5 WHERE s5.formation_id = f.id
          AND s5.date_fin < date('now')) AS sessions_terminees
     FROM formations f
     LEFT JOIN sessions s ON s.formation_id = f.id AND s.date_fin >= date('now')
     GROUP BY f.id
     ORDER BY f.publiee DESC, f.titre`
  ).all()
  return c.json(results)
})

// Une formation = une seule période (sa « session »), choix de Kevin du 13/12.
// Le formulaire envoie les deux d'un coup : { ...formation, session: { date_debut, date_fin, ... } }.
// En base, on garde la table sessions (candidatures, séances et inscriptions y sont rattachées),
// mais l'admin ne la voit plus : il remplit tout dans la fiche de la formation.

// La session « unique » d'une formation : la plus récente s'il en existe plusieurs (anciennes données).
async function sessionDeLaFormation(db, formationId) {
  return db.prepare('SELECT id FROM sessions WHERE formation_id = ? ORDER BY date_debut DESC LIMIT 1')
    .bind(formationId)
    .first()
}

// POST /api/admin/formations : créer une formation ET sa session.
catalogueAdmin.post('/formations', async (c) => {
  const corps = await c.req.json()
  const { erreur, valeurs } = verifierFormation(corps)
  if (erreur) return c.json({ erreur }, 400)
  // On vérifie la session AVANT d'écrire quoi que ce soit : pas de formation créée à moitié.
  const session = await verifierSession(c.env, corps.session ?? {})
  if (session.erreur) return c.json({ erreur: session.erreur }, 400)

  const resultat = await c.env.DB.prepare(
    `INSERT INTO formations (titre, description, public_vise, prerequis, duree_heures, publiee, certifiante, type, slug)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    // Le slug (lien public lisible) est calculé UNE fois, à partir du titre : il ne changera plus.
    .bind(...valeurs, await slugLibre(c.env.DB, valeurs[0]))
    .run()
  // last_row_id : l'identifiant que SQLite vient d'attribuer à la nouvelle ligne.
  const id = resultat.meta.last_row_id
  await c.env.DB.prepare(
    `INSERT INTO sessions (formateur_id, date_debut, date_fin, places_max, date_ouverture_candidature,
       date_limite_candidature, formation_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(...session.valeurs, id)
    .run()
  return c.json({ id }, 201)
})

// GET /api/admin/formations/:id : une formation et TOUTES ses sessions (passées comprises).
catalogueAdmin.get('/formations/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)

  const formation = await c.env.DB.prepare(
    `SELECT id, slug, titre, description, public_vise, prerequis, duree_heures, publiee, certifiante, type, couverture_version
     FROM formations WHERE id = ?`
  )
    .bind(id)
    .first()
  if (!formation) return c.json({ erreur: 'Formation introuvable' }, 404)

  const { results: sessions } = await c.env.DB.prepare(
    `SELECT s.id, s.formateur_id, s.date_debut, s.date_fin, s.places_max,
       s.date_ouverture_candidature, s.date_limite_candidature,
       -- 1 si on peut candidater aujourd'hui (mêmes règles que le formulaire public).
       CASE WHEN s.date_ouverture_candidature <= date('now') AND s.date_debut > date('now')
             AND (s.date_limite_candidature IS NULL OR s.date_limite_candidature >= date('now'))
            THEN 1 ELSE 0 END AS candidatures_ouvertes,
       u.prenom || ' ' || u.nom AS formateur,
       (SELECT COUNT(*) FROM candidatures ca WHERE ca.session_id = s.id) AS nb_candidatures,
       (SELECT COUNT(*) FROM seances se WHERE se.session_id = s.id) AS nb_seances
     FROM sessions s
     LEFT JOIN utilisateurs u ON u.id = s.formateur_id
     WHERE s.formation_id = ?
     ORDER BY s.date_debut DESC`
  )
    .bind(id)
    .all()

  return c.json({ ...formation, sessions })
})

// PUT /api/admin/formations/:id : modifier une formation ET sa session (dates, places, candidatures).
catalogueAdmin.put('/formations/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const corps = await c.req.json()
  const { erreur, valeurs } = verifierFormation(corps)
  if (erreur) return c.json({ erreur }, 400)
  const session = await verifierSession(c.env, corps.session ?? {})
  if (session.erreur) return c.json({ erreur: session.erreur }, 400)

  const existe = await c.env.DB.prepare('SELECT id FROM formations WHERE id = ?').bind(id).first()
  if (!existe) return c.json({ erreur: 'Formation introuvable' }, 404)

  // L'id de la session est lu en base, jamais envoyé par le navigateur.
  const actuelle = await sessionDeLaFormation(c.env.DB, id)
  if (actuelle) {
    // Si on raccourcit les dates, aucune séance ne doit se retrouver en dehors.
    const [, nouveauDebut, nouvelleFin] = session.valeurs
    const horsDates = await c.env.DB.prepare(
      'SELECT COUNT(*) AS n FROM seances WHERE session_id = ? AND (date < ? OR date > ?)'
    )
      .bind(actuelle.id, nouveauDebut, nouvelleFin)
      .first()
    if (horsDates.n > 0) {
      return c.json({ erreur: `${horsDates.n} séance(s) tomberaient en dehors des nouvelles dates : déplacez-les ou supprimez-les d'abord` }, 409)
    }
  }

  // batch = les deux écritures dans une seule transaction : tout passe, ou rien.
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE formations
       SET titre = ?, description = ?, public_vise = ?, prerequis = ?, duree_heures = ?, publiee = ?, certifiante = ?, type = ?
       WHERE id = ?`
    ).bind(...valeurs, id),
    actuelle
      ? c.env.DB.prepare(
          `UPDATE sessions
           SET formateur_id = ?, date_debut = ?, date_fin = ?, places_max = ?,
               date_ouverture_candidature = ?, date_limite_candidature = ?
           WHERE id = ?`
        ).bind(...session.valeurs, actuelle.id)
      // Formation sans session (ex. une copie) : on la crée maintenant.
      : c.env.DB.prepare(
          `INSERT INTO sessions (formateur_id, date_debut, date_fin, places_max, date_ouverture_candidature,
             date_limite_candidature, formation_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).bind(...session.valeurs, id),
  ])
  return c.json({ ok: true })
})

// POST /api/admin/formations/:id/dupliquer : refaire une formation à d'autres dates.
// On recopie le contenu (textes, type, image) mais PAS les dates : la copie est masquée,
// sans session, et l'admin choisit les nouvelles dates avant de la publier.
catalogueAdmin.post('/formations/:id/dupliquer', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const f = await c.env.DB.prepare(
    `SELECT titre, description, public_vise, prerequis, duree_heures, certifiante, type, couverture_version
     FROM formations WHERE id = ?`
  )
    .bind(id)
    .first()
  if (!f) return c.json({ erreur: 'Formation introuvable' }, 404)

  // Même titre : le slug, lui, sera différent (« -2 », « -3 »…), donc deux liens publics distincts.
  const resultat = await c.env.DB.prepare(
    `INSERT INTO formations (titre, description, public_vise, prerequis, duree_heures, publiee, certifiante, type, slug)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
  )
    .bind(f.titre, f.description, f.public_vise, f.prerequis, f.duree_heures, f.certifiante, f.type, await slugLibre(c.env.DB, f.titre))
    .run()
  const nouvelId = resultat.meta.last_row_id

  // L'image est copiée dans R2 sous le nouveau numéro.
  if (f.couverture_version) {
    const image = await c.env.FICHIERS.get(`couvertures/${id}`)
    if (image) {
      await c.env.FICHIERS.put(`couvertures/${nouvelId}`, await image.arrayBuffer(), { httpMetadata: image.httpMetadata })
      await c.env.DB.prepare('UPDATE formations SET couverture_version = ? WHERE id = ?').bind(Date.now(), nouvelId).run()
    }
  }
  return c.json({ id: nouvelId }, 201)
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

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

// POST /api/admin/formations/:id/sessions : ajouter une session à une formation.
catalogueAdmin.post('/formations/:id/sessions', async (c) => {
  const formationId = lireId(c)
  if (!formationId) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const existe = await c.env.DB.prepare('SELECT id FROM formations WHERE id = ?').bind(formationId).first()
  if (!existe) return c.json({ erreur: 'Formation introuvable' }, 404)

  const { erreur, valeurs } = await verifierSession(c.env, await c.req.json())
  if (erreur) return c.json({ erreur }, 400)

  const resultat = await c.env.DB.prepare(
    `INSERT INTO sessions (formateur_id, date_debut, date_fin, places_max, date_ouverture_candidature,
       date_limite_candidature, formation_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(...valeurs, formationId)
    .run()
  return c.json({ id: resultat.meta.last_row_id }, 201)
})

// PUT /api/admin/sessions/:id : modifier une session (dates, places, dates des candidatures…).
catalogueAdmin.put('/sessions/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)
  const { erreur, valeurs } = await verifierSession(c.env, await c.req.json())
  if (erreur) return c.json({ erreur }, 400)

  // Si on raccourcit la session, aucune séance ne doit se retrouver en dehors des nouvelles dates.
  const [, nouveauDebut, nouvelleFin] = valeurs
  const horsDates = await c.env.DB.prepare(
    'SELECT COUNT(*) AS n FROM seances WHERE session_id = ? AND (date < ? OR date > ?)'
  )
    .bind(id, nouveauDebut, nouvelleFin)
    .first()
  if (horsDates.n > 0) {
    return c.json({ erreur: `${horsDates.n} séance(s) tomberaient en dehors des nouvelles dates : déplacez-les ou supprimez-les d'abord` }, 409)
  }

  const resultat = await c.env.DB.prepare(
    `UPDATE sessions
     SET formateur_id = ?, date_debut = ?, date_fin = ?, places_max = ?,
         date_ouverture_candidature = ?, date_limite_candidature = ?
     WHERE id = ?`
  )
    .bind(...valeurs, id)
    .run()
  if (resultat.meta.changes === 0) return c.json({ erreur: 'Session introuvable' }, 404)
  return c.json({ ok: true })
})

// DELETE /api/admin/sessions/:id : supprimer une session créée par erreur.
// Refusé dès qu'elle a des candidatures ou des inscrits : on ne perd jamais ces données.
catalogueAdmin.delete('/sessions/:id', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Identifiant invalide' }, 400)

  const liens = await c.env.DB.prepare(
    `SELECT
       (SELECT COUNT(*) FROM candidatures WHERE session_id = ?) +
       (SELECT COUNT(*) FROM inscriptions WHERE session_id = ?) AS total`
  )
    .bind(id, id)
    .first()
  if (liens.total > 0) {
    return c.json({ erreur: 'Impossible : cette session a déjà des candidatures ou des inscrits' }, 409)
  }

  // On supprime la session avec ses séances, dans une seule transaction.
  const [, resultat] = await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM seances WHERE session_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(id),
  ])
  if (resultat.meta.changes === 0) return c.json({ erreur: 'Session introuvable' }, 404)
  return c.json({ ok: true })
})

// GET /api/admin/formateurs : la liste des formateurs, pour le choix dans une session.
catalogueAdmin.get('/formateurs', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, prenom || ' ' || nom AS nom FROM utilisateurs
     WHERE role IN ('formateur', 'admin') AND email_verifie = 1 ORDER BY nom`
  ).all()
  return c.json(results)
})
