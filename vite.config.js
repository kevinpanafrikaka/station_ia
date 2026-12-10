import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

// Vite construit l'interface React.
// Le plugin Cloudflare fait tourner l'API (worker/index.js) dans le même serveur de développement,
// avec le même moteur que Cloudflare en production.
export default defineConfig({
  plugins: [react(), cloudflare()],
})
