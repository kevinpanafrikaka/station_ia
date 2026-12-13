-- Ouverture automatique des candidatures (choix de Kevin, 13/12) : plus d'interrupteur manuel.
-- Une session accepte les candidatures quand :
--   date_ouverture_candidature <= aujourd'hui
--   ET la session n'a pas commencé
--   ET la date limite (facultative) n'est pas dépassée.
-- L'ancienne colonne candidatures_ouvertes reste dans la table mais n'est plus utilisée
-- (la supprimer avec SQLite obligerait à recréer toute la table).
ALTER TABLE sessions ADD COLUMN date_ouverture_candidature TEXT;

-- Les sessions qui étaient déjà ouvertes le restent : on leur donne la date du jour.
-- Les sessions fermées gardent NULL (pas encore de date d'ouverture = fermées).
UPDATE sessions SET date_ouverture_candidature = date('now') WHERE candidatures_ouvertes = 1;
