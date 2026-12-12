// Outils communs aux images envoyées par les utilisateurs (photos de profil, couvertures).

// Reconnaît le format d'une image d'après ses premiers octets (sa « signature »),
// sans faire confiance au nom du fichier ni au type annoncé par le navigateur.
export function typeImage(octets) {
  if (octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff) return 'image/jpeg'
  if (octets[0] === 0x89 && octets[1] === 0x50 && octets[2] === 0x4e && octets[3] === 0x47) return 'image/png'
  const texte = (debut, fin) => String.fromCharCode(...octets.slice(debut, fin))
  if (texte(0, 4) === 'RIFF' && texte(8, 12) === 'WEBP') return 'image/webp'
  return null
}

// Lit l'image envoyée dans le corps de la requête et la vérifie.
// Renvoie { octets, type } ou { erreur, statut }.
export async function lireImage(c, tailleMax) {
  const libelle = `${Math.round(tailleMax / 1024 / 1024)} Mo maximum`
  // Refus rapide, avant même de lire le fichier, si la taille annoncée dépasse la limite.
  if (Number(c.req.header('content-length') ?? 0) > tailleMax) return { erreur: `Image trop lourde (${libelle})`, statut: 413 }
  const octets = new Uint8Array(await c.req.arrayBuffer())
  if (octets.length === 0) return { erreur: 'Aucune image reçue', statut: 400 }
  if (octets.length > tailleMax) return { erreur: `Image trop lourde (${libelle})`, statut: 413 }
  const type = typeImage(octets)
  if (!type) return { erreur: 'Format non accepté : JPEG, PNG ou WebP uniquement', statut: 415 }
  return { octets, type }
}

// Renvoie un fichier R2 comme réponse HTTP. L'adresse contient ?v=<version> :
// une nouvelle image = nouvelle adresse, donc le navigateur peut garder celle-ci longtemps.
export function reponseImage(objet) {
  return new Response(objet.body, {
    headers: {
      'Content-Type': objet.httpMetadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
