// API de l'app Station IA.
// Ce fichier tourne sur les serveurs de Cloudflare (dans un "Worker"),
// jamais dans le navigateur.
import { Hono } from 'hono'

// On crée l'application Hono : c'est elle qui reçoit les requêtes HTTP.
const app = new Hono()

// Première route : GET /api/sante
// Elle sert juste à vérifier que l'API répond.
// "c" (pour "context") contient la requête et permet de construire la réponse.
app.get('/api/sante', (c) => {
  return c.json({
    statut: 'ok',
    message: "L'API de la Station IA fonctionne",
    date: new Date().toISOString(),
  })
})

// On exporte l'app : Cloudflare l'appelle à chaque requête qui commence par /api/
export default app
