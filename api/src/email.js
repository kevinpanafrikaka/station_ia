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
