-- Les séances d'une session : chaque jour de cours, avec ses horaires.
-- Exemple : la session du 12 au 28 janvier 2027 a 6 séances (mardi 9 h-13 h, jeudi 13 h-17 h).
-- Les présences seront prises séance par séance.
-- Heures au format HH:MM (celui de <input type="time">) : comparer deux textes revient à comparer les heures.
CREATE TABLE seances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  date TEXT NOT NULL,
  heure_debut TEXT NOT NULL,
  heure_fin TEXT NOT NULL,
  CHECK (heure_fin > heure_debut)
);
-- Pour retrouver vite les séances d'une session, dans l'ordre.
CREATE INDEX idx_seances_session ON seances(session_id, date, heure_debut);

-- Formation certifiante (oui = 1, non = 0), choix de Kevin : un vrai champ plutôt qu'une mention
-- dans le texte, pour afficher un badge et, plus tard, générer les certificats.
ALTER TABLE formations ADD COLUMN certifiante INTEGER NOT NULL DEFAULT 0 CHECK (certifiante IN (0, 1));

-- Jours d'accès libre : après chaque formation, des jours où la Station est ouverte à TOUS
-- (pas seulement aux participants). Les admins choisissent les dates, qui changent à chaque fois.
-- Rattachés à la session qui vient de finir ; ils sont seulement affichés sur le site (pas de présences).
CREATE TABLE jours_acces_libre (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id),
  date TEXT NOT NULL,
  heure_debut TEXT NOT NULL,
  heure_fin TEXT NOT NULL,
  CHECK (heure_fin > heure_debut)
);
CREATE INDEX idx_acces_libre_date ON jours_acces_libre(date);
