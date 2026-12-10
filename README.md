# Station IA : app de gestion des formations

Application web de gestion de la Station IA de l'Institut Français de Guinée :
catalogue et planning des formations, inscriptions, présences et suivi.

## Architecture

```
Navigateur ──► Worker Cloudflare ──► Base D1 (SQLite)
               ├─ fichiers React (interface)
               └─ API Hono (/api/*)
```

- **React + Vite** (`src/`) : l'interface, en JavaScript.
- **Hono** (`worker/index.js`) : l'API. Toutes les adresses qui commencent par `/api/` arrivent ici.
- **Cloudflare Workers** : héberge l'interface et l'API ensemble (configuration dans `wrangler.jsonc`).
- **D1** : la base de données (ajoutée à l'étape 3).

## Structure des fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page HTML de départ ; React s'y insère dans `<div id="root">` |
| `src/main.jsx` | Démarre React |
| `src/App.jsx` | Le composant principal de l'interface |
| `src/index.css` | Les styles |
| `worker/index.js` | L'API Hono |
| `wrangler.jsonc` | La configuration Cloudflare |
| `vite.config.js` | La configuration de Vite et du plugin Cloudflare |

## Commandes

| Commande | Effet |
| --- | --- |
| `npm install` | Installe les dépendances |
| `npm run dev` | Lance l'app en local (interface + API) |
| `npm run build` | Construit la version de production dans `dist/` |
| `npm run deploy` | Construit puis déploie sur Cloudflare |

## Mise en ligne automatique

Le dépôt est relié à Cloudflare (Workers Builds) : chaque fusion sur la branche `main` est déployée automatiquement.
