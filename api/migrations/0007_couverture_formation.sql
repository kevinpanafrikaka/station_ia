-- Image de couverture d'une formation (facultative), affichée en haut de sa carte.
-- Comme pour les photos de profil : le fichier est rangé dans R2 (clé couvertures/<id formation>),
-- et on garde ici seulement un numéro de version (l'heure de l'envoi).
-- NULL = pas d'image : la carte affiche alors un bandeau de couleur avec l'initiale.
ALTER TABLE formations ADD COLUMN couverture_version INTEGER;
