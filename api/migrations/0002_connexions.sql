-- Migration 0002 : sessions de connexion.
-- (On évite le nom "sessions", déjà utilisé pour les sessions de formation.)
-- On ne stocke JAMAIS le jeton lui-même, seulement son empreinte SHA-256 :
-- si la base fuitait, les jetons volés ne permettraient pas de se connecter.
CREATE TABLE connexions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jeton_hash TEXT NOT NULL UNIQUE,
  utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  expire_le TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_connexions_utilisateur ON connexions(utilisateur_id);
