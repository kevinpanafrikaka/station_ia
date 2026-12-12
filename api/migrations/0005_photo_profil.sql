-- Photo de profil (facultative).
-- Le fichier lui-même est rangé dans R2 (espace « station-ia-fichiers »), sous la clé photos/<id utilisateur>.
-- Ici, on garde seulement un numéro de version (l'heure de l'envoi) :
-- NULL = pas de photo ; un nouveau numéro = nouvelle photo, ce qui force le navigateur à ne pas réutiliser l'ancienne.
ALTER TABLE utilisateurs ADD COLUMN photo_version INTEGER;
