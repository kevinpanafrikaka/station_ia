-- Lien public lisible d'une formation : /formations/creation-de-skills-ia au lieu de /formations/5
-- (choix de Kevin : le numéro ne s'affiche plus dans le lien partagé).
-- Le « slug » est calculé à partir du titre à la création, puis ne change plus :
-- un lien déjà envoyé sur WhatsApp continue de marcher même si on corrige le titre.
ALTER TABLE formations ADD COLUMN slug TEXT;

-- Formations déjà existantes : un slug provisoire et unique (l'API leur donnera leur vrai slug
-- au prochain enregistrement s'il manque ; en production, Claude les remplit avec le titre).
UPDATE formations SET slug = 'formation-' || id WHERE slug IS NULL;

-- UNIQUE : deux formations ne peuvent pas avoir le même lien.
CREATE UNIQUE INDEX idx_formations_slug ON formations(slug);
