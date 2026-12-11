# Station IA : app de gestion des formations

Application web de gestion de la Station IA de l'Institut Français de Guinée :
catalogue et planning des formations, inscriptions, présences et suivi.

## Architecture : deux Workers

```
Navigateur ──► Worker « station-ia » (web/)  ──service binding──►  Worker « station-ia-api » (api/) ──► Base D1
               ├─ fichiers React (interface)                       └─ API Hono, sans adresse publique
               └─ transmet /api/* à l'API
```

- **`web/`, Worker `station-ia`** : sert l'interface React. Quand le navigateur demande une adresse qui
  commence par `/api/`, ce Worker la transmet à l'API par un **service binding** (`env.API`).
- **`api/`, Worker `station-ia-api`** : l'API Hono et l'accès à la base D1 `station-ia-db`.
  Il n'a **pas d'adresse publique** (`workers_dev: false`) : seul le Worker `station-ia` peut l'appeler.
- Pour le navigateur, tout vient de la même adresse : pas de CORS à gérer, et les cookies de session marchent normalement.

## Structure des fichiers

| Fichier | Rôle |
| --- | --- |
| `api/src/index.js` | Point d'entrée de l'API Hono : routes publiques et privées |
| `api/src/auth.js` | Connexion, déconnexion, gardes des rôles, création du premier admin (super admin) |
| `api/src/email.js` | Envoi d'emails via l'API Brevo |
| `api/src/verification.js` | Vérification de l'email par un code à 6 chiffres |
| `api/src/invitations.js` | Liens d'invitation : le super admin invite des admins et des formateurs |
| `api/src/formations.js` | Gestion des formations et des sessions par les admins (routes `/api/admin/...`) |
| `api/src/securite.js` | Hachage des mots de passe (PBKDF2) et jetons de session |
| `api/migrations/` | Les fichiers SQL qui créent et font évoluer les tables, numérotés dans l'ordre |
| `api/seed/exemple.sql` | Des données d'exemple pour le développement local uniquement |
| `api/wrangler.jsonc` | Configuration Cloudflare de l'API (base D1, pas d'adresse publique) |
| `web/index.html` | La page HTML de départ ; React s'y insère dans `<div id="root">` |
| `web/src/main.jsx` | Démarre React et le routeur |
| `web/src/App.jsx` | Navbar, routes et footer |
| `web/src/pages/` | Une page React par fichier |
| `web/src/index.css` | Les styles |
| `web/worker/index.js` | Le petit Worker qui transmet `/api/*` à l'API |
| `web/wrangler.jsonc` | Configuration Cloudflare de l'interface (fichiers statiques + service binding `API`) |
| `web/vite.config.js` | Configuration de Vite ; lance aussi l'API en local (`auxiliaryWorkers`) |

## Commandes

Chaque dossier a ses propres dépendances : lance `npm install` dans `api/` **et** dans `web/`.

| Dossier | Commande | Effet |
| --- | --- | --- |
| `api/` | `npm run db:migrer:local` | Crée les tables dans la base locale |
| `api/` | `npm run db:exemple:local` | Remplit la base locale avec les données d'exemple |
| `api/` | `npm run deploy` | Déploie l'API sur Cloudflare |
| `web/` | `npm run dev` | Lance l'app en local : interface **et** API ensemble |
| `web/` | `npm run build` | Construit la version de production dans `web/dist/` |
| `web/` | `npm run deploy` | Construit puis déploie l'interface |

En local, la base D1 est stockée dans `web/.wrangler/state` : les commandes `db:*` de `api/` écrivent au même endroit,
pour que `npm run dev` la retrouve.

## Mise en ligne automatique

Le dépôt est relié à Cloudflare (Workers Builds) par **deux** projets, un par Worker :

| Worker | Dossier racine | Commande de build | Commande de déploiement |
| --- | --- | --- | --- |
| `station-ia-api` | `api` | (aucune) | `npx wrangler deploy` |
| `station-ia` | `web` | `npm run build` | `npx wrangler deploy` |

L'API doit exister **avant** l'interface : sinon le service binding `API` ne trouve pas sa cible et le déploiement de `station-ia` échoue.

## Base de données en production

Une migration n'est jamais modifiée une fois appliquée : pour changer le schéma, on ajoute un nouveau fichier
(`0003_...sql`). Les migrations `0001` et `0002` ont été appliquées sur la base de production le 10 décembre 2026.

**Une migration doit être appliquée en production AVANT de fusionner le code qui l'utilise** : sinon l'API
interroge une colonne ou une table qui n'existe pas encore et renvoie des erreurs.

## Secrets

Les secrets ne sont **jamais** écrits dans le code ni sur GitHub. Ils appartiennent à l'**API**, pas à l'interface.

- En production : tableau de bord Cloudflare, Worker `station-ia-api`, **Paramètres**, **Variables et secrets**.
- En local : fichier `api/.dev.vars` (ignoré par Git), par exemple `CODE_PREMIER_ADMIN=un-code-de-test`.
  Sans `BREVO_CLE_API` en local, aucun email n'est envoyé : le code de vérification s'affiche dans le terminal de `npm run dev`.

| Secret | Rôle |
| --- | --- |
| `BREVO_CLE_API` | Clé API Brevo pour envoyer les emails (codes de vérification…) |
| `EMAIL_EXPEDITEUR` | Adresse expéditrice, vérifiée dans Brevo. Rangée en secret pour qu'un déploiement ne l'efface pas |
| `CODE_PREMIER_ADMIN` | Autorise la création du tout premier admin (le **super admin**) sur `/premier-admin`. À supprimer une fois le compte créé |

## Rôles et comptes

- **Super admin** : le premier compte, créé une seule fois avec `CODE_PREMIER_ADMIN`. Il se connecte ensuite
  avec son email et son mot de passe. Lui seul invite les admins et les formateurs (page **Mon espace → Gérer l'équipe**).
- **Admin / formateur** : créent leur compte avec un **lien d'invitation** (valable 7 jours, à usage unique, lié à un email).
  Le lien n'est affiché qu'une fois : la base ne garde que son empreinte.
- **Apprenant** : compte créé après une candidature retenue (à venir).
- **Vérification de l'email** : après la création d'un compte, un code à 6 chiffres est envoyé par email
  (valable 15 min, 5 essais, renvoi au plus une fois par minute). Tant qu'il n'est pas saisi, les routes admin
  et formateur répondent 403.
