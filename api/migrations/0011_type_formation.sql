-- Type d'activité (choix de Kevin, 13/12) : une formation classique ou un accès libre.
-- Un accès libre fonctionne exactement comme une formation (fiche, sessions, séances,
-- places, candidatures, publication) mais n'est jamais certifiant et a sa propre rubrique.
ALTER TABLE formations ADD COLUMN type TEXT NOT NULL DEFAULT 'formation'
  CHECK (type IN ('formation', 'acces_libre'));

-- Les anciens « jours d'accès libre » rattachés à une session sont remplacés par ce type.
-- La table était vide en production (vérifié le 13/12) : on la supprime.
DROP TABLE IF EXISTS jours_acces_libre;
