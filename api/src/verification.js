// Vérification de l'email : un code à 6 chiffres envoyé par email, à saisir dans l'app.
import { Hono } from 'hono'
import { envoyerEmail, echapper, modeleEmail, urlSite } from './email.js'
import { hacherJeton, comparerSansFuite } from './securite.js'

const DUREE_CODE_MINUTES = 15
const ESSAIS_MAX = 5
const DELAI_RENVOI_SECONDES = 60

// Un code à 6 chiffres tiré au hasard de façon sûre (crypto, et non Math.random qui est prévisible).
function genererCode() {
  const nombre = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000
  return String(nombre).padStart(6, '0') // ex. 42 devient "000042"
}

// Empreinte du code. On y mêle l'identifiant de l'utilisateur : le même code
// n'a pas la même empreinte pour deux personnes.
async function empreinteCode(utilisateurId, code) {
  return hacherJeton(`${utilisateurId}:${code}`)
}

// Crée un nouveau code (remplace l'ancien) et l'envoie par email.
// Renvoie true si l'email est parti.
export async function envoyerCodeVerification(env, utilisateur) {
  const code = genererCode()
  // INSERT OR REPLACE : s'il existait déjà un code pour cet utilisateur, il est remplacé.
  await env.DB.prepare(
    `INSERT OR REPLACE INTO codes_verification (utilisateur_id, code_hash, expire_le, essais_restants, envoye_le)
     VALUES (?, ?, datetime('now', ?), ?, datetime('now'))`
  )
    .bind(utilisateur.id, await empreinteCode(utilisateur.id, code), `+${DUREE_CODE_MINUTES} minutes`, ESSAIS_MAX)
    .run()

  // Lien qui ouvre la page de vérification avec le code déjà rempli : un clic suffit.
  const lien = `${urlSite(env)}/verification?code=${code}`
  const p = 'style="margin:0 0 14px;font-size:15px;line-height:1.6"'

  return envoyerEmail(env, {
    a: utilisateur.email,
    // Le code est dans le sujet : Gmail et les téléphones le repèrent et proposent souvent « Copier le code ».
    sujet: `${code} est votre code Station IA`,
    texte: `Bonjour ${utilisateur.prenom},\n\nVotre code de vérification : ${code}\nIl est valable ${DUREE_CODE_MINUTES} minutes.\n\nOu cliquez sur ce lien : ${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    html: modeleEmail(env, {
      titre: 'Vérifiez votre email',
      contenu: `<p ${p}>Bonjour ${echapper(utilisateur.prenom)},</p>
<p ${p}>Voici votre code pour confirmer votre adresse email sur la Station IA :</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td align="center"
  style="background:#eef2fb;border:2px dashed #3359a2;border-radius:10px;padding:18px">
  <!-- Le code est un seul mot, sans espaces : un double-clic (ou un appui long sur téléphone) le sélectionne en entier. -->
  <span style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:bold;letter-spacing:6px;color:#0f1e3d;user-select:all;-webkit-user-select:all">${code}</span>
  <div style="font-size:12px;color:#6b7280;margin-top:6px">Double-clic (ou appui long sur téléphone) pour sélectionner le code</div>
</td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 20px"><tr><td style="background:#3359a2;border-radius:8px">
  <a href="${lien}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">Valider mon email</a>
</td></tr></table>
<p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280">Ce code est valable ${DUREE_CODE_MINUTES} minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`,
    }),
  })
}

// ---------------------------------------------------------------------------
// Routes /api/auth/verification/... (il faut être connecté)
// ---------------------------------------------------------------------------
export const verification = new Hono()

verification.use('*', async (c, next) => {
  if (!c.get('utilisateur')) return c.json({ erreur: 'Connexion requise' }, 401)
  if (c.get('utilisateur').email_verifie === 1) return c.json({ erreur: 'Email déjà vérifié' }, 409)
  await next()
})

// POST /api/auth/verification/renvoyer : envoie un nouveau code (au plus un par minute).
verification.post('/renvoyer', async (c) => {
  const utilisateur = c.get('utilisateur')
  const recent = await c.env.DB.prepare(
    `SELECT 1 FROM codes_verification WHERE utilisateur_id = ? AND envoye_le > datetime('now', ?)`
  )
    .bind(utilisateur.id, `-${DELAI_RENVOI_SECONDES} seconds`)
    .first()
  if (recent) {
    return c.json({ erreur: 'Attendez une minute avant de demander un nouveau code' }, 429) // 429 = trop de demandes
  }

  const envoye = await envoyerCodeVerification(c.env, utilisateur)
  if (!envoye) return c.json({ erreur: "L'email n'a pas pu être envoyé. Réessayez plus tard." }, 502)
  return c.json({ ok: true })
})

// POST /api/auth/verification/valider  { code }
verification.post('/valider', async (c) => {
  const utilisateur = c.get('utilisateur')
  const corps = await c.req.json().catch(() => ({}))
  const code = String(corps.code ?? '').trim()

  const ligne = await c.env.DB.prepare(
    `SELECT code_hash, essais_restants, expire_le > datetime('now') AS valide
     FROM codes_verification WHERE utilisateur_id = ?`
  )
    .bind(utilisateur.id)
    .first()

  if (!ligne || ligne.valide !== 1) {
    return c.json({ erreur: 'Code expiré : demandez-en un nouveau' }, 410) // 410 = n'existe plus
  }
  if (ligne.essais_restants <= 0) {
    return c.json({ erreur: 'Trop d\'essais : demandez un nouveau code' }, 429)
  }

  const correct = /^\d{6}$/.test(code) && comparerSansFuite(await empreinteCode(utilisateur.id, code), ligne.code_hash)

  if (!correct) {
    // Chaque erreur consomme un essai : sans cette limite, un robot pourrait tester le million de codes possibles.
    await c.env.DB.prepare(
      'UPDATE codes_verification SET essais_restants = essais_restants - 1 WHERE utilisateur_id = ?'
    )
      .bind(utilisateur.id)
      .run()
    const restants = ligne.essais_restants - 1
    return c.json({ erreur: `Code incorrect. Essais restants : ${restants}` }, 400)
  }

  // Code correct : l'email est vérifié, et le code est supprimé (il ne pourra pas resservir).
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE utilisateurs SET email_verifie = 1 WHERE id = ?').bind(utilisateur.id),
    c.env.DB.prepare('DELETE FROM codes_verification WHERE utilisateur_id = ?').bind(utilisateur.id),
  ])
  return c.json({ ok: true })
})
