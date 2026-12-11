-- Migration 0004 : vérification de l'email par un code à 6 chiffres.

-- 1 = l'utilisateur a prouvé que l'email lui appartient.
ALTER TABLE utilisateurs ADD COLUMN email_verifie INTEGER NOT NULL DEFAULT 0 CHECK (email_verifie IN (0, 1));

-- Un seul code en cours par utilisateur (utilisateur_id est la clé primaire).
-- Comme pour les mots de passe, on ne stocke que l'empreinte du code, jamais le code.
CREATE TABLE codes_verification (
  utilisateur_id INTEGER PRIMARY KEY REFERENCES utilisateurs(id),
  code_hash TEXT NOT NULL,
  expire_le TEXT NOT NULL,
  essais_restants INTEGER NOT NULL DEFAULT 5,
  envoye_le TEXT NOT NULL DEFAULT (datetime('now'))
);
