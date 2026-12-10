import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

// Vite construit l'interface React.
// Le plugin Cloudflare fait tourner en local les DEUX Workers, comme en production :
// - le frontend (web/wrangler.jsonc)
// - l'API, déclarée comme Worker "auxiliaire" (../api/wrangler.jsonc)
export default defineConfig({
  plugins: [
    react(),
    cloudflare({
      auxiliaryWorkers: [{ configPath: '../api/wrangler.jsonc' }],
    }),
  ],
})
