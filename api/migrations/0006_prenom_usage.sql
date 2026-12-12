-- Prénom d'usage : « Comment souhaitez-vous qu'on vous appelle ? » (facultatif).
-- Affiché dans la colonne et le « Bonjour » à la place du prénom complet quand il est rempli.
ALTER TABLE utilisateurs ADD COLUMN prenom_usage TEXT;
