// Connexion, déconnexion et contrôle des rôles.
import { Hono } from 'hono'
import { envoyerCodeVerification, verification } from './verification.js'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import {
  hacherMotDePasse,
  verifierMotDePasse,
  comparerSansFuite,
  genererJeton,
  hacherJeton,
} from './securite.js'

const NOM_COOKIE = 'sid'
const DUREE_SESSION_JOURS = 7
export const LONGUEUR_MIN_MOT_DE_PASSE = 8

// Options du cookie de session :
// - httpOnly : le JavaScript de la page ne peut pas le lire (protège contre le vol via XSS)
// - secure : envoyé uniquement en HTTPS
// - sameSite Lax : pas envoyé par les requêtes venant d'autres sites (protège contre le CSRF)
const OPTIONS_COOKIE = {
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
  path: '/',
  maxAge: DUREE_SESSION_JOURS * 24 * 60 * 60, // en secondes
}

// Nettoie un email : sans espaces autour, en minuscules.
export function normaliserEmail(email) {
  return String(email ?? '').trim().toLowerCase()
}

export function emailValide(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// ---------------------------------------------------------------------------
// Middlewares : des fonctions qui s'exécutent AVANT les routes.
// ---------------------------------------------------------------------------

// Le jeton de session de la requête en cours (cookie), ou undefined.
// Sert par exemple à fermer toutes les AUTRES sessions d'une personne.
export function jetonDeSession(c) {
  return getCookie(c, NOM_COOKIE)
}

// Lit le cookie et, s'il correspond à une session valide, retrouve l'utilisateur.
// Le résultat est rangé dans c.get('utilisateur') (ou null si personne n'est connecté).
export async function chargerUtilisateur(c, next) {
  c.set('utilisateur', null)
  const jeton = getCookie(c, NOM_COOKIE)

  if (jeton) {
    const utilisateur = await c.env.DB.prepare(
      `SELECT u.id, u.nom, u.prenom, u.email, u.role, u.super_admin, u.email_verifie, u.photo_version, u.prenom_usage
       FROM connexions cx
       JOIN utilisateurs u ON u.id = cx.utilisateur_id
       WHERE cx.jeton_hash = ? AND cx.expire_le > datetime('now')`
    )
      .bind(await hacherJeton(jeton))
      .first()
    c.set('utilisateur', utilisateur)
  }

  await next() // on passe à la suite (la route demandée)
}

// Crée un "garde" qui laisse passer seulement les rôles indiqués.
// Exemple : app.get('/api/admin/...', exigerRole('admin'), (c) => ...)
export function exigerRole(...rolesAutorises) {
  return async (c, next) => {
    const utilisateur = c.get('utilisateur')
    if (!utilisateur) {
      return c.json({ erreur: 'Connexion requise' }, 401) // 401 = pas identifié
    }
    if (!rolesAutorises.includes(utilisateur.role)) {
      return c.json({ erreur: 'Accès refusé' }, 403) // 403 = identifié mais pas autorisé
    }
    if (utilisateur.email_verifie !== 1) {
      return c.json({ erreur: 'Vérifiez d\'abord votre email' }, 403)
    }
    await next()
  }
}

// Garde réservé au super admin (le premier admin, créé avec le code secret).
export async function exigerSuperAdmin(c, next) {
  const utilisateur = c.get('utilisateur')
  if (!utilisateur) return c.json({ erreur: 'Connexion requise' }, 401)
  if (utilisateur.role !== 'admin' || utilisateur.super_admin !== 1) {
    return c.json({ erreur: 'Réservé au super admin' }, 403)
  }
  if (utilisateur.email_verifie !== 1) return c.json({ erreur: 'Vérifiez d\'abord votre email' }, 403)
  await next()
}

// Crée une session pour un utilisateur et pose le cookie.
export async function ouvrirSession(c, utilisateurId) {
  const jeton = genererJeton()
  await c.env.DB.prepare(
    `INSERT INTO connexions (jeton_hash, utilisateur_id, expire_le)
     VALUES (?, ?, datetime('now', ?))`
  )
    .bind(await hacherJeton(jeton), utilisateurId, `+${DUREE_SESSION_JOURS} days`)
    .run()
  setCookie(c, NOM_COOKIE, jeton, OPTIONS_COOKIE)
}

// ---------------------------------------------------------------------------
// Routes /api/auth/...
// ---------------------------------------------------------------------------
export const auth = new Hono()

// POST /api/auth/connexion  { email, motDePasse }
auth.post('/connexion', async (c) => {
  const corps = await c.req.json().catch(() => ({}))
  const email = normaliserEmail(corps.email)
  const motDePasse = String(corps.motDePasse ?? '')

  const utilisateur = await c.env.DB.prepare(
    'SELECT id, mot_de_passe_hash FROM utilisateurs WHERE email = ?'
  )
    .bind(email)
    .first()

  // Même message que l'email soit inconnu ou le mot de passe faux :
  // on ne révèle pas quels emails ont un compte.
  const valide = utilisateur && (await verifierMotDePasse(motDePasse, utilisateur.mot_de_passe_hash))
  if (!valide) {
    return c.json({ erreur: 'Email ou mot de passe incorrect' }, 401)
  }

  await ouvrirSession(c, utilisateur.id)
  return c.json({ ok: true })
})

// POST /api/auth/deconnexion : supprime la session en base et efface le cookie.
auth.post('/deconnexion', async (c) => {
  const jeton = getCookie(c, NOM_COOKIE)
  if (jeton) {
    await c.env.DB.prepare('DELETE FROM connexions WHERE jeton_hash = ?')
      .bind(await hacherJeton(jeton))
      .run()
  }
  deleteCookie(c, NOM_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

// GET /api/auth/moi : qui est connecté ? (utilisé par React au chargement)
auth.get('/moi', (c) => {
  const utilisateur = c.get('utilisateur')
  if (!utilisateur) return c.json({ erreur: 'Non connecté' }, 401)
  return c.json(utilisateur)
})

// POST /api/auth/premier-admin  { code, nom, prenom, email, motDePasse }
// Crée le tout premier compte admin, qui devient le SUPER ADMIN. Deux verrous :
// 1. il faut le code secret CODE_PREMIER_ADMIN (rangé dans les secrets Cloudflare, jamais dans le code) ;
// 2. la route refuse dès qu'un admin existe déjà.
auth.post('/premier-admin', async (c) => {
  const codeAttendu = c.env.CODE_PREMIER_ADMIN
  if (!codeAttendu) {
    return c.json({ erreur: 'Création du premier admin désactivée' }, 403)
  }

  const corps = await c.req.json().catch(() => ({}))
  if (!comparerSansFuite(String(corps.code ?? ''), codeAttendu)) {
    return c.json({ erreur: 'Code incorrect' }, 403)
  }

  const adminExistant = await c.env.DB.prepare(
    "SELECT id, email_verifie FROM utilisateurs WHERE role = 'admin' LIMIT 1"
  ).first()
  if (adminExistant) {
    // Cas fréquent : le compte a été créé, puis la page a été rechargée avant la saisie du code.
    // Le compte existe mais reste inutilisable : on indique comment reprendre.
    if (adminExistant.email_verifie !== 1) {
      return c.json(
        {
          erreur: "Le compte admin est déjà créé, mais son email n'est pas encore confirmé. Connectez-vous pour saisir le code.",
          aConfirmer: true,
        },
        409
      )
    }
    return c.json({ erreur: 'Un admin existe déjà' }, 409) // 409 = conflit
  }

  const nom = String(corps.nom ?? '').trim()
  const prenom = String(corps.prenom ?? '').trim()
  const email = normaliserEmail(corps.email)
  const motDePasse = String(corps.motDePasse ?? '')

  if (!nom || !prenom || !emailValide(email)) {
    return c.json({ erreur: 'Nom, prénom et email valides obligatoires' }, 400)
  }
  if (motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE) {
    return c.json({ erreur: `Mot de passe : ${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum` }, 400)
  }

  const resultat = await c.env.DB.prepare(
    `INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe_hash, role, super_admin)
     VALUES (?, ?, ?, ?, 'admin', 1)`
  )
    .bind(nom, prenom, email, await hacherMotDePasse(motDePasse))
    .run()

  const id = resultat.meta.last_row_id
  await ouvrirSession(c, id)
  // On envoie le code de vérification. Si l'envoi échoue, le compte existe quand même :
  // la personne pourra demander un nouveau code depuis son espace.
  const emailEnvoye = await envoyerCodeVerification(c.env, { id, email, prenom })
  return c.json({ ok: true, emailEnvoye }, 201) // 201 = créé
})

// Les routes de vérification de l'email : /api/auth/verification/...
auth.route('/verification', verification)
