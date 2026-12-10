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
- **D1** : la base de données `station-ia-db` (SQLite). Le schéma est dans `migrations/`.

## Structure des fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page HTML de départ ; React s'y insère dans `<div id="root">` |
| `src/main.jsx` | Démarre React |
| `src/App.jsx` | Le composant principal de l'interface |
| `src/index.css` | Les styles |
| `worker/index.js` | L'API Hono : routes publiques et privées |
| `worker/auth.js` | Connexion, déconnexion, garde des rôles, création du premier admin |
| `worker/securite.js` | Hachage des mots de passe (PBKDF2) et jetons de session |
| `src/pages/` | Une page React par fichier |
| `wrangler.jsonc` | La configuration Cloudflare |
| `vite.config.js` | La configuration de Vite et du plugin Cloudflare |
| `migrations/` | Les fichiers SQL qui créent et font évoluer les tables, numérotés dans l'ordre |
| `seed/exemple.sql` | Des données d'exemple pour le développement local uniquement |

## Commandes

| Commande | Effet |
| --- | --- |
| `npm install` | Installe les dépendances |
| `npm run dev` | Lance l'app en local (interface + API) |
| `npm run build` | Construit la version de production dans `dist/` |
| `npm run deploy` | Construit puis déploie sur Cloudflare |
| `npm run db:migrer:local` | Crée les tables dans la base locale |
| `npm run db:exemple:local` | Remplit la base locale avec les données d'exemple |

## Mise en ligne automatique

Le dépôt est relié à Cloudflare (Workers Builds) : chaque fusion sur la branche `main` est déployée automatiquement.

## Base de données en production

Une migration n'est jamais modifiée une fois appliquée : pour changer le schéma, on ajoute un nouveau fichier
(`0002_...sql`). Les migrations `0001` et `0002` ont été appliquées sur la base de production le 10 décembre 2026.

## Secrets

Les secrets ne sont **jamais** écrits dans le code ni sur GitHub.

- En production : tableau de bord Cloudflare, Worker `station-ia`, **Paramètres**, **Variables et secrets**.
- En local : fichier `.dev.vars` (ignoré par Git), par exemple `CODE_PREMIER_ADMIN=un-code-de-test`.

| Secret | Rôle |
| --- | --- |
| `CODE_PREMIER_ADMIN` | Autorise la création du tout premier admin sur `/premier-admin`. À supprimer une fois l'admin créé |
