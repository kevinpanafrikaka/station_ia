// Worker du frontend. Il ne fait qu'une chose : transmettre les appels /api/*
// au Worker backend "station-ia-api", via le service binding env.API.
// Le reste (pages React, CSS, images) est servi directement par Cloudflare
// depuis les fichiers statiques, sans passer par ce code.
export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname.startsWith('/api/')) {
      // La requête est transmise telle quelle (méthode, en-têtes, cookies, corps)
      // et la réponse de l'API est renvoyée telle quelle au navigateur.
      return env.API.fetch(request)
    }

    return new Response('Introuvable', { status: 404 })
  },
}
