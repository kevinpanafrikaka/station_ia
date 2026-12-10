-- Migration 0001 : création des tables du MVP de la Station IA.
-- SQLite (D1). Les dates sont stockées en texte au format ISO 8601 (ex. 2027-01-12).

-- Les comptes (admin, formateur, apprenant).
-- Un apprenant n'a un compte qu'après avoir été retenu suite à sa candidature.
CREATE TABLE utilisateurs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL,
  prenom TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  mot_de_passe_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'formateur', 'apprenant')),
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Le catalogue : ce qu'on enseigne.
-- "publiee" = 1 : la formation apparaît dans la partie publique.
CREATE TABLE formations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titre TEXT NOT NULL,
  description TEXT NOT NULL,
  public_vise TEXT,
  prerequis TEXT,
  duree_heures INTEGER NOT NULL CHECK (duree_heures > 0),
  publiee INTEGER NOT NULL DEFAULT 0 CHECK (publiee IN (0, 1)),
  cree_le TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Une édition datée d'une formation, avec son formateur.
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formation_id INTEGER NOT NULL REFERENCES formations(id),
  formateur_id INTEGER REFERENCES utilisateurs(id),
  date_debut TEXT NOT NULL,
  date_fin TEXT NOT NULL,
  places_max INTEGER NOT NULL CHECK (places_max > 0),
  candidatures_ouvertes INTEGER NOT NULL DEFAULT 0 CHECK (candidatures_ouvertes IN (0, 1)),
  date_limite_candidature TEXT,
  CHECK (date_fin >= date_debut)
);

-- Une candidature publique, sans compte.
-- Le jeton sert au lien d'inscription envoyé au candidat retenu.
CREATE TABLE candidatures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  nom TEXT NOT NULL,
  prenom TEXT NOT NULL,
  email TEXT NOT NULL,
  telephone TEXT NOT NULL,
  profession TEXT,
  motivation TEXT NOT NULL,
  consentement INTEGER NOT NULL CHECK (consentement = 1),
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'retenue', 'refusee')),
  jeton_invitation TEXT UNIQUE,
  jeton_expire_le TEXT,
  cree_le TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, email)
);

-- Qui suit quelle session, une fois le compte créé.
CREATE TABLE inscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  apprenant_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  candidature_id INTEGER REFERENCES candidatures(id),
  inscrit_le TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, apprenant_id)
);

-- Une ligne par apprenant et par séance.
CREATE TABLE presences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  apprenant_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  date_seance TEXT NOT NULL,
  present INTEGER NOT NULL CHECK (present IN (0, 1)),
  UNIQUE (session_id, apprenant_id, date_seance)
);

-- Index pour accélérer les recherches les plus fréquentes.
CREATE INDEX idx_sessions_formation ON sessions(formation_id);
CREATE INDEX idx_candidatures_session ON candidatures(session_id);
