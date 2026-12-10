-- Données d'EXEMPLE pour le développement local uniquement.
-- Ne pas exécuter sur la base de production.
INSERT INTO formations (titre, description, public_vise, prerequis, duree_heures, publiee) VALUES
  ('Initiation à l''IA générative', 'Comprendre et utiliser les outils d''IA générative dans son travail.', 'Tout public', 'Savoir utiliser un ordinateur', 20, 1),
  ('Bureautique avancée', 'Tableurs, traitement de texte et présentations pour le monde professionnel.', 'Étudiants et salariés', 'Aucun', 12, 1),
  ('Formation en préparation', 'Formation pas encore publiée : elle ne doit pas apparaître dans le catalogue.', NULL, NULL, 10, 0);

INSERT INTO sessions (formation_id, date_debut, date_fin, places_max, candidatures_ouvertes, date_limite_candidature) VALUES
  (1, '2027-01-12', '2027-01-16', 20, 1, '2027-01-05'),
  (1, '2027-03-02', '2027-03-06', 20, 0, NULL);
