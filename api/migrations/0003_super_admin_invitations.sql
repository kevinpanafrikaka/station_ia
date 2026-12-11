-- Migration 0003 : super admin et invitations.

-- 1. Le super admin est un admin avec un droit en plus : inviter (ou retirer) les autres membres de l'équipe.
--    On ajoute une colonne plutôt que de changer la liste des rôles : en SQLite, modifier un CHECK
--    oblige à recréer toute la table, alors qu'ajouter une colonne est simple et sans risque.
ALTER TABLE utilisateurs ADD COLUMN super_admin INTEGER NOT NULL DEFAULT 0 CHECK (super_admin IN (0, 1));

-- 2. Les invitations : un lien unique pour qu'un admin ou un formateur crée son compte.
--    Comme pour les connexions, on ne stocke que l'empreinte SHA-256 du jeton, jamais le jeton lui-même.
--    Conséquence : le lien n'est visible qu'au moment de sa création.
CREATE TABLE invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jeton_hash TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'formateur')),
  cree_par INTEGER NOT NULL REFERENCES utilisateurs(id),
  expire_le TEXT NOT NULL,
  utilisee_le TEXT, -- NULL tant que personne ne s'en est servi
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_invitations_email ON invitations(email);
