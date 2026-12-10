import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

// Vite construit l'interface React.
// `command` vaut 'serve' avec `npm run dev` et 'build' avec `npm run build`.
export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    cloudflare(
      command === 'serve'
        ? {
            // En LOCAL seulement : on fait aussi tourner l'API (../api/wrangler.jsonc)
            // comme Worker "auxiliaire", pour que le service binding fonctionne comme en production.
            auxiliaryWorkers: [{ configPath: '../api/wrangler.jsonc' }],
          }
        : {
            // En PRODUCTION : on ne construit QUE l'interface.
            // L'API est construite et déployée séparément, depuis le dossier api/.
          },
    ),
  ],
}))
