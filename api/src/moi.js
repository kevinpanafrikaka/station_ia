// Routes de l'utilisateur connecté, quel que soit son rôle : /api/moi/...
import { Hono } from 'hono'
import { exigerRole } from './auth.js'

export const moi = new Hono()
moi.use('*', exigerRole('admin', 'formateur', 'apprenant'))

// GET /api/moi/formations : les sessions qui concernent la personne connectée.
// - apprenant : les sessions où il est inscrit ;
// - formateur : les sessions qu'il anime.
// (Les admins voient toutes les formations sur une autre page.)
moi.get('/formations', async (c) => {
  const utilisateur = c.get('utilisateur')
  const { results } = await c.env.DB.prepare(
    `SELECT s.id AS session_id, s.date_debut, s.date_fin, f.id AS formation_id, f.titre, f.duree_heures,
       fo.prenom AS formateur_prenom, fo.nom AS formateur_nom,
       CASE WHEN s.formateur_id = ? THEN 'formateur' ELSE 'apprenant' END AS mon_role
     FROM sessions s
     JOIN formations f ON f.id = s.formation_id
     LEFT JOIN utilisateurs fo ON fo.id = s.formateur_id
     WHERE s.formateur_id = ?
        OR EXISTS (SELECT 1 FROM inscriptions i WHERE i.session_id = s.id AND i.apprenant_id = ?)
     ORDER BY s.date_debut`
  )
    .bind(utilisateur.id, utilisateur.id, utilisateur.id)
    .all()
  return c.json(results)
})

// GET /api/moi/resume : les chiffres clés affichés sur la page Profil, selon le rôle.
// Réponse : { membre_depuis, chiffres: [{ valeur, libelle }] }
moi.get('/resume', async (c) => {
  const utilisateur = c.get('utilisateur')
  const db = c.env.DB
  const compte = await db.prepare('SELECT cree_le FROM utilisateurs WHERE id = ?').bind(utilisateur.id).first()
  // Petite fonction : exécute une requête qui renvoie un seul nombre « n ».
  const nombre = async (sql, ...valeurs) => (await db.prepare(sql).bind(...valeurs).first()).n

  let chiffres
  if (utilisateur.role === 'admin') {
    chiffres = [
      { valeur: await nombre('SELECT COUNT(*) AS n FROM formations'), libelle: 'formations' },
      { valeur: await nombre("SELECT COUNT(*) AS n FROM candidatures WHERE statut != 'en_attente'"),
        libelle: 'candidatures traitées' },
      { valeur: await nombre('SELECT COUNT(*) AS n FROM sessions WHERE formateur_id = ?', utilisateur.id),
        libelle: 'sessions animées' },
    ]
  } else if (utilisateur.role === 'formateur') {
    chiffres = [
      { valeur: await nombre('SELECT COUNT(*) AS n FROM sessions WHERE formateur_id = ?', utilisateur.id),
        libelle: 'sessions animées' },
    ]
  } else {
    chiffres = [
      { valeur: await nombre('SELECT COUNT(*) AS n FROM inscriptions WHERE apprenant_id = ?', utilisateur.id),
        libelle: 'sessions suivies' },
    ]
  }
  // En français, 0 et 1 se mettent au singulier : « 1 session suivie ».
  // Tous nos libellés forment leur pluriel avec un « s » à la fin de chaque mot.
  for (const ch of chiffres) {
    if (ch.valeur <= 1) ch.libelle = ch.libelle.replace(/s\b/g, '')
  }
  return c.json({ membre_depuis: compte.cree_le, chiffres })
})

// PATCH /api/moi  { prenom, nom, prenom_usage }
// La personne connectée modifie son nom, son prénom et son prénom d'usage (facultatif).
// L'email et le rôle ne se modifient pas ici.
moi.patch('/', async (c) => {
  const utilisateur = c.get('utilisateur')
  const corps = await c.req.json().catch(() => ({}))
  const prenom = String(corps.prenom ?? '').trim()
  const nom = String(corps.nom ?? '').trim()
  // Vide = pas de prénom d'usage : on enregistre NULL, et l'app affiche le prénom complet.
  const prenomUsage = String(corps.prenom_usage ?? '').trim() || null
  if (!prenom || !nom) return c.json({ erreur: 'Le prénom et le nom sont obligatoires' }, 400)
  if (prenom.length > 100 || nom.length > 100 || (prenomUsage && prenomUsage.length > 40)) {
    return c.json({ erreur: 'Texte trop long' }, 400)
  }
  await c.env.DB.prepare('UPDATE utilisateurs SET prenom = ?, nom = ?, prenom_usage = ? WHERE id = ?')
    .bind(prenom, nom, prenomUsage, utilisateur.id)
    .run()
  return c.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Photo de profil
// ---------------------------------------------------------------------------
const TAILLE_MAX_PHOTO = 1024 * 1024 // 1 Mo (le navigateur envoie environ 20 Ko après réduction)

// Reconnaît le VRAI type d'une image grâce à ses premiers octets (sa « signature »),
// au lieu de croire le nom du fichier ou l'en-tête envoyé, faciles à falsifier.
function typeImage(octets) {
  if (octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff) return 'image/jpeg'
  if (octets[0] === 0x89 && octets[1] === 0x50 && octets[2] === 0x4e && octets[3] === 0x47) return 'image/png'
  const texte = (debut, fin) => String.fromCharCode(...octets.slice(debut, fin))
  if (texte(0, 4) === 'RIFF' && texte(8, 12) === 'WEBP') return 'image/webp'
  return null
}

// PUT /api/moi/photo : le corps de la requête EST l'image (pas de formulaire).
moi.put('/photo', async (c) => {
  const utilisateur = c.get('utilisateur')
  // Refus rapide, avant même de lire le fichier, si la taille annoncée dépasse la limite.
  if (Number(c.req.header('content-length') ?? 0) > TAILLE_MAX_PHOTO) {
    return c.json({ erreur: 'Image trop lourde (1 Mo maximum)' }, 413)
  }
  const octets = new Uint8Array(await c.req.arrayBuffer())
  if (octets.length === 0) return c.json({ erreur: 'Aucune image reçue' }, 400)
  if (octets.length > TAILLE_MAX_PHOTO) return c.json({ erreur: 'Image trop lourde (1 Mo maximum)' }, 413)
  const type = typeImage(octets)
  if (!type) return c.json({ erreur: 'Format non accepté : JPEG, PNG ou WebP uniquement' }, 415)

  await c.env.FICHIERS.put(`photos/${utilisateur.id}`, octets, { httpMetadata: { contentType: type } })
  const version = Date.now()
  await c.env.DB.prepare('UPDATE utilisateurs SET photo_version = ? WHERE id = ?').bind(version, utilisateur.id).run()
  return c.json({ photo_version: version })
})

// DELETE /api/moi/photo : retire la photo (on revient aux initiales).
moi.delete('/photo', async (c) => {
  const utilisateur = c.get('utilisateur')
  await c.env.FICHIERS.delete(`photos/${utilisateur.id}`)
  await c.env.DB.prepare('UPDATE utilisateurs SET photo_version = NULL WHERE id = ?').bind(utilisateur.id).run()
  return c.json({ ok: true })
})

// GET /api/photos/:id : affiche la photo d'un utilisateur.
// Réservé aux personnes connectées : les photos ne sont jamais publiques.
export const photos = new Hono()
photos.use('*', exigerRole('admin', 'formateur', 'apprenant'))

photos.get('/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id) || id <= 0) return c.json({ erreur: 'Photo introuvable' }, 404)
  const objet = await c.env.FICHIERS.get(`photos/${id}`)
  if (!objet) return c.json({ erreur: 'Photo introuvable' }, 404)
  return new Response(objet.body, {
    headers: {
      'Content-Type': objet.httpMetadata?.contentType ?? 'application/octet-stream',
      // L'adresse contient ?v=<version> : une nouvelle photo = nouvelle adresse.
      // Le navigateur peut donc garder celle-ci longtemps, mais seulement pour lui (private).
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
