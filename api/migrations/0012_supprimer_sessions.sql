-- Suppression des sessions (choix de Kevin, 13/12) : chaque formation a lieu UNE seule fois.
-- Les dates, les places, le formateur et la période de candidature passent dans « formations ».
-- Candidatures, inscriptions, présences et séances sont rattachées directement à la formation.
-- Pour une formation qui avait plusieurs sessions (aucune en production), on garde la plus récente.

-- 1. Les champs de la session dans la formation (NULL tant que l'admin n'a pas choisi les dates).
ALTER TABLE formations ADD COLUMN date_debut TEXT;
ALTER TABLE formations ADD COLUMN date_fin TEXT;
ALTER TABLE formations ADD COLUMN places_max INTEGER;
ALTER TABLE formations ADD COLUMN formateur_id INTEGER REFERENCES utilisateurs(id);
ALTER TABLE formations ADD COLUMN date_ouverture_candidature TEXT;
ALTER TABLE formations ADD COLUMN date_limite_candidature TEXT;

UPDATE formations SET
  date_debut = (SELECT s.date_debut FROM sessions s WHERE s.formation_id = formations.id ORDER BY s.date_debut DESC LIMIT 1),
  date_fin = (SELECT s.date_fin FROM sessions s WHERE s.formation_id = formations.id ORDER BY s.date_debut DESC LIMIT 1),
  places_max = (SELECT s.places_max FROM sessions s WHERE s.formation_id = formations.id ORDER BY s.date_debut DESC LIMIT 1),
  formateur_id = (SELECT s.formateur_id FROM sessions s WHERE s.formation_id = formations.id ORDER BY s.date_debut DESC LIMIT 1),
  date_ouverture_candidature = (SELECT s.date_ouverture_candidature FROM sessions s WHERE s.formation_id = formations.id ORDER BY s.date_debut DESC LIMIT 1),
  date_limite_candidature = (SELECT s.date_limite_candidature FROM sessions s WHERE s.formation_id = formations.id ORDER BY s.date_debut DESC LIMIT 1);

-- 2. Les tables qui pointaient vers une session pointent maintenant vers la formation.
-- SQLite ne sait pas changer une colonne : on recrée chaque table, on recopie, puis on renomme.
-- Les clés étrangères ne sont vérifiées qu'à la fin de la migration (le temps de tout reconstruire).
PRAGMA defer_foreign_keys = true;

CREATE TABLE candidatures_nouv (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formation_id INTEGER NOT NULL REFERENCES formations(id),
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
  UNIQUE (formation_id, email)
);
INSERT INTO candidatures_nouv (id, formation_id, nom, prenom, email, telephone, profession, motivation,
  consentement, statut, jeton_invitation, jeton_expire_le, cree_le)
  SELECT c.id, s.formation_id, c.nom, c.prenom, c.email, c.telephone, c.profession, c.motivation,
    c.consentement, c.statut, c.jeton_invitation, c.jeton_expire_le, c.cree_le
  FROM candidatures c JOIN sessions s ON s.id = c.session_id;

CREATE TABLE inscriptions_nouv (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formation_id INTEGER NOT NULL REFERENCES formations(id),
  apprenant_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  candidature_id INTEGER REFERENCES candidatures(id),
  inscrit_le TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (formation_id, apprenant_id)
);
INSERT INTO inscriptions_nouv (id, formation_id, apprenant_id, candidature_id, inscrit_le)
  SELECT i.id, s.formation_id, i.apprenant_id, i.candidature_id, i.inscrit_le
  FROM inscriptions i JOIN sessions s ON s.id = i.session_id;

CREATE TABLE presences_nouv (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formation_id INTEGER NOT NULL REFERENCES formations(id),
  apprenant_id INTEGER NOT NULL REFERENCES utilisateurs(id),
  date_seance TEXT NOT NULL,
  present INTEGER NOT NULL CHECK (present IN (0, 1)),
  UNIQUE (formation_id, apprenant_id, date_seance)
);
INSERT INTO presences_nouv (id, formation_id, apprenant_id, date_seance, present)
  SELECT p.id, s.formation_id, p.apprenant_id, p.date_seance, p.present
  FROM presences p JOIN sessions s ON s.id = p.session_id;

CREATE TABLE seances_nouv (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  formation_id INTEGER NOT NULL REFERENCES formations(id),
  date TEXT NOT NULL,
  heure_debut TEXT NOT NULL,
  heure_fin TEXT NOT NULL,
  CHECK (heure_fin > heure_debut)
);
INSERT INTO seances_nouv (id, formation_id, date, heure_debut, heure_fin)
  SELECT se.id, s.formation_id, se.date, se.heure_debut, se.heure_fin
  FROM seances se JOIN sessions s ON s.id = se.session_id;

DROP TABLE presences;
DROP TABLE inscriptions;
DROP TABLE seances;
DROP TABLE candidatures;
DROP TABLE sessions;

ALTER TABLE candidatures_nouv RENAME TO candidatures;
ALTER TABLE inscriptions_nouv RENAME TO inscriptions;
ALTER TABLE presences_nouv RENAME TO presences;
ALTER TABLE seances_nouv RENAME TO seances;

CREATE INDEX idx_candidatures_formation ON candidatures(formation_id);
CREATE INDEX idx_seances_formation ON seances(formation_id, date, heure_debut);
