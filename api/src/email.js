// Envoi d'emails via l'API de Brevo (https://api.brevo.com).
// La clé API est un SECRET Cloudflare (BREVO_CLE_API) : jamais dans le code ni sur GitHub.
// L'adresse expéditrice (EMAIL_EXPEDITEUR) doit être vérifiée dans le compte Brevo.

// Envoie un email. Renvoie true si Brevo l'a accepté, false sinon.
export async function envoyerEmail(env, { a, sujet, html, texte }) {
  if (!env.BREVO_CLE_API || !env.EMAIL_EXPEDITEUR) {
    // Pas de configuration (cas du développement local) : on n'envoie rien,
    // on affiche seulement le contenu dans le terminal pour pouvoir tester.
    console.log(`[email non envoyé : Brevo non configuré] À : ${a} | Sujet : ${sujet} | ${texte}`)
    return false
  }

  const reponse = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_CLE_API,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: "STATION IA de l'IFG", email: env.EMAIL_EXPEDITEUR },
      to: [{ email: a }],
      subject: sujet,
      htmlContent: html,
      textContent: texte,
    }),
  })

  if (!reponse.ok) {
    // On note l'erreur dans les journaux du Worker (visibles dans Cloudflare), sans la clé.
    console.error('Brevo a refusé l\'email :', reponse.status, await reponse.text())
    return false
  }
  return true
}

// Empêche un texte saisi par quelqu'un (un prénom, par exemple) d'être lu comme du HTML dans l'email.
// "<b>" devient "&#60;b&#62;" : il s'affiche tel quel au lieu d'être interprété.
export function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (car) => `&#${car.charCodeAt(0)};`)
}

// Adresse du site, utilisée pour les liens et le logo dans les emails.
// URL_SITE est une variable déclarée dans wrangler.jsonc ("vars").
export function urlSite(env) {
  return env.URL_SITE ?? 'https://station-ia.stationia.workers.dev'
}

// Habillage commun à tous les emails : bandeau bleu nuit avec le logo, carte blanche, pied de page.
// Les emails n'acceptent ni CSS externe ni JavaScript : tout est en styles "inline" et en tableaux,
// la seule mise en page que Gmail, Outlook et les applis mobiles affichent tous correctement.
// "contenu" est du HTML déjà préparé (et déjà échappé) par l'appelant.
export function modeleEmail(env, { titre, contenu }) {
  const site = urlSite(env)
  return `<!DOCTYPE html>
<html lang="fr">
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
    <tr><td style="background:#0f1e3d;padding:20px 28px">
      <img src="${site}/logo-station-ia-blanc.png" alt="Station IA – Institut Français de Guinée" height="44" style="display:block;height:44px;border:0">
    </td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 16px;font-size:22px;color:#0f1e3d">${titre}</h1>
      ${contenu}
    </td></tr>
    <tr><td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;line-height:1.5">
      Station IA – Institut Français de Guinée<br>
      Pont 8 Novembre, Centre Culturel Franco-Guinéen, Conakry<br>
      <a href="${site}" style="color:#3359a2">${site.replace('https://', '')}</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`
}
