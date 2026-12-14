-- Nouveaux champs du formulaire de candidature (choix de Kevin, 14/12).
-- Ils restent NULL pour les anciennes candidatures : l'API les rend obligatoires pour les nouvelles.
ALTER TABLE candidatures ADD COLUMN genre TEXT CHECK (genre IN ('femme', 'homme'));
ALTER TABLE candidatures ADD COLUMN tranche_age TEXT CHECK (tranche_age IN ('moins_18', '18_25', '26_35', '36_50', 'plus_50'));
ALTER TABLE candidatures ADD COLUMN structure TEXT;
ALTER TABLE candidatures ADD COLUMN niveau_ia TEXT CHECK (niveau_ia IN ('jamais', 'deja_utilise', 'regulier', 'avance'));
ALTER TABLE candidatures ADD COLUMN ordinateur INTEGER CHECK (ordinateur IN (0, 1));
ALTER TABLE candidatures ADD COLUMN source TEXT CHECK (source IN ('whatsapp', 'facebook', 'site_ifg', 'bouche_a_oreille', 'autre'));
