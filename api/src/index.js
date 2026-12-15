// API de l'app Station IA.
// Ce fichier tourne sur les serveurs de Cloudflare (dans un "Worker"),
// jamais dans le navigateur.
import { Hono } from 'hono'
import { auth, chargerUtilisateur, exigerRole } from './auth.js'
import { equipe, invitationsPubliques } from './invitations.js'
import { catalogueAdmin } from './formations.js'
import { seancesAdmin } from './seances.js'
import { suiviAdmin } from './suivi.js'
import { candidaturesPubliques } from './candidatures.js'
import { candidaturesAdmin, inscriptionPublique } from './candidaturesAdmin.js'
import { membres } from './membres.js'
import { moi, photos } from './moi.js'
import { slugValide } from './slug.js'
import { reponseImage } from './images.js'

// On crée l'application Hono : c'est elle qui reçoit les requêtes HTTP.
const app = new Hono()

// Pour TOUTES les routes /api/*, on regarde d'abord si quelqu'un est connecté.
app.use('/api/*', chargerUtilisateur)

// Les routes de connexion sont dans auth.js, montées sous /api/auth.
app.route('/api/auth', auth)

// Les invitations (voir invitations.js) : gestion par le super admin, et page publique du lien.
app.route('/api/admin/equipe', equipe)
app.route('/api/invitations', invitationsPubliques)

// La gestion des formations par les admins (voir formations.js).
// Traitement des candidatures (admins) et inscription du candidat retenu (voir candidaturesAdmin.js).
app.route('/api/admin/candidatures', candidaturesAdmin)
app.route('/api/inscription', inscriptionPublique)

// La liste des comptes (admins) et « mes formations » (tout utilisateur connecté).
// À monter AVANT '/api/admin' ci-dessous, sinon catalogueAdmin répondrait à leur place.
app.route('/api/admin/membres', membres)
app.route('/api/moi', moi)
app.route('/api/photos', photos)

app.route('/api/admin', catalogueAdmin)
// Les séances de chaque formation (dates et horaires de chaque cours) : seances.js, réservé aux admins.
app.route('/api/admin', seancesAdmin)
app.route('/api/admin', suiviAdmin)

// Les candidatures envoyées depuis la partie publique (voir candidatures.js).
app.route('/api/candidatures', candidaturesPubliques)

// GET /api/sante : vérifie que l'API répond.
// "c" (pour "context") contient la requête et permet de construire la réponse.
app.get('/api/sante', (c) => {
  return c.json({
    statut: 'ok',
    message: "L'API de la Station IA fonctionne",
    date: new Date().toISOString(),
  })
})

// ---------------------------------------------------------------------------
// Routes PUBLIQUES (aucune connexion nécessaire) : lecture seule du catalogue.
// Les routes qui modifient le catalogue sont dans formations.js, réservées aux admins.
// ---------------------------------------------------------------------------

// GET /api/formations : liste des formations publiées,
// avec leur date de début (si elle est à venir) et l'état des candidatures.
app.get('/api/formations', async (c) => {
  // c.env.DB est la base D1 déclarée dans wrangler.jsonc ("binding": "DB").
  // prepare() prépare la requête SQL, all() l'exécute et renvoie toutes les lignes.
  const { results } = await c.env.DB.prepare(
    `SELECT
       -- Pas de f.id : le public ne voit que le slug (le lien lisible).
       f.slug, f.titre, f.description, f.duree_heures, f.certifiante, f.type,
       -- « prochaine_session » : la date de début si la formation n'a pas encore commencé, sinon NULL.
       CASE WHEN f.date_debut > date('now') THEN f.date_debut END AS prochaine_session,
       CASE WHEN f.date_ouverture_candidature <= date('now') AND f.date_debut > date('now')
             AND (f.date_limite_candidature IS NULL OR f.date_limite_candidature >= date('now'))
            THEN 1 ELSE 0 END AS candidatures_ouvertes
     FROM formations f
     WHERE f.publiee = 1
     ORDER BY prochaine_session IS NULL, prochaine_session, f.titre`
  ).all()

  return c.json(results)
})

// GET /api/formations/:slug : le détail d'une formation, ses dates et son planning.
// Le lien public utilise le slug (ex. creation-de-skills-ia), jamais le numéro de la formation.
// GET /api/formations/:slug/couverture : l'affiche d'une formation PUBLIÉE, visible par tous.
// (Les admins ont leur propre route, qui montre aussi les formations masquées.)
app.get('/api/formations/:slug/couverture', async (c) => {
  const slug = c.req.param('slug')
  if (!slugValide(slug)) return c.json({ erreur: 'Image introuvable' }, 404)
  const formation = await c.env.DB.prepare('SELECT id FROM formations WHERE slug = ? AND publiee = 1')
    .bind(slug)
    .first()
  if (!formation) return c.json({ erreur: 'Image introuvable' }, 404)
  const objet = await c.env.FICHIERS.get(`couvertures/${formation.id}`)
  if (!objet) return c.json({ erreur: 'Image introuvable' }, 404)
  return reponseImage(objet)
})

app.get('/api/formations/:slug', async (c) => {
  // c.req.param('slug') lit le ":slug" de l'adresse, par exemple creation-de-skills-ia.
  const slug = c.req.param('slug')
  if (!slugValide(slug)) {
    return c.json({ erreur: 'Formation introuvable' }, 404)
  }

  // Le "?" est un paramètre : bind(slug) y place la valeur de façon sûre.
  // On ne colle JAMAIS une valeur venant de l'utilisateur directement dans le SQL :
  // c'est ce qui protège contre l'injection SQL.
  const formation = await c.env.DB.prepare(
    `SELECT id, slug, titre, description, public_vise, prerequis, duree_heures, certifiante, type,
       date_debut, date_fin, places_max, date_ouverture_candidature, date_limite_candidature,
       couverture_version,
       -- 1 seulement si on peut VRAIMENT candidater aujourd'hui (mêmes règles que dans candidatures.js).
       CASE WHEN date_ouverture_candidature <= date('now') AND date_debut > date('now')
             AND (date_limite_candidature IS NULL OR date_limite_candidature >= date('now'))
            THEN 1 ELSE 0 END AS candidatures_ouvertes
     FROM formations
     WHERE slug = ? AND publiee = 1`
  )
    .bind(slug)
    .first() // first() renvoie une seule ligne, ou null si rien n'est trouvé

  if (!formation) {
    return c.json({ erreur: 'Formation introuvable' }, 404)
  }

  // Le planning (jours et horaires), pour que les candidats sachent quand ils viendront.
  const { results: seances } = await c.env.DB.prepare(
    'SELECT date, heure_debut, heure_fin FROM seances WHERE formation_id = ? ORDER BY date, heure_debut'
  )
    .bind(formation.id)
    .all()

  // Le numéro de la formation a servi à la requête ci-dessus ; on ne le renvoie pas au public.
  const { id: _id, ...publique } = formation
  return c.json({ ...publique, seances })
})

// ---------------------------------------------------------------------------
// Routes PRIVÉES : le garde exigerRole() bloque les personnes non autorisées.
// ---------------------------------------------------------------------------

// GET /api/admin/ping : route de test réservée aux admins.
app.get('/api/admin/ping', exigerRole('admin'), (c) => {
  const admin = c.get('utilisateur')
  return c.json({ message: `Bonjour ${admin.prenom}, vous êtes bien admin.` })
})

// On exporte l'app : Cloudflare l'appelle à chaque requête qui commence par /api/
export default app
