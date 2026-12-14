-- Vérification de l'email AVANT l'envoi d'une candidature (demande de Kevin, 14/12).
-- Le candidat n'a pas de compte : le code est rattaché à son email (et non à un utilisateur).
-- Une seule ligne par email : un nouveau code remplace l'ancien.
CREATE TABLE codes_candidature (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,           -- empreinte SHA-256 du code, jamais le code lui-même
  expire_le TEXT NOT NULL,           -- 15 minutes après l'envoi
  essais_restants INTEGER NOT NULL,  -- 5 essais par code, contre les robots qui testent tous les codes
  envoye_le TEXT NOT NULL,           -- pour imposer 1 minute entre deux envois
  envois_du_jour INTEGER NOT NULL DEFAULT 1, -- au plus 5 codes par email et par jour (quota Brevo)
  jour TEXT NOT NULL                 -- date du jour des envois comptés ci-dessus
);
