// Fonctions de sécurité : mots de passe et jetons.
// Elles utilisent l'API Web Crypto ("crypto.subtle"), intégrée aux Workers : aucune bibliothèque à installer.

// Nombre d'itérations de PBKDF2. Plus il est grand, plus le calcul est lent,
// donc plus il est coûteux pour un pirate de tester des millions de mots de passe.
// 100 000 est le maximum accepté par les Workers Cloudflare.
const ITERATIONS = 100000

// Convertit des octets en texte hexadécimal (ex. [255, 1] -> "ff01").
function versHex(octets) {
  return [...new Uint8Array(octets)].map((o) => o.toString(16).padStart(2, '0')).join('')
}

// Convertit du texte hexadécimal en octets (l'inverse de versHex).
function depuisHex(hex) {
  return new Uint8Array(hex.match(/.{2}/g).map((paire) => parseInt(paire, 16)))
}

// Calcule l'empreinte PBKDF2 d'un mot de passe avec un "sel" donné.
async function deriver(motDePasse, sel, iterations) {
  const cle = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(motDePasse),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations },
    cle,
    256
  )
  return versHex(bits)
}

// Transforme un mot de passe en texte stockable : "pbkdf2$iterations$sel$empreinte".
// Le sel est aléatoire et différent pour chaque utilisateur : deux personnes avec
// le même mot de passe n'ont donc pas la même empreinte.
export async function hacherMotDePasse(motDePasse) {
  const sel = crypto.getRandomValues(new Uint8Array(16))
  const empreinte = await deriver(motDePasse, sel, ITERATIONS)
  return `pbkdf2$${ITERATIONS}$${versHex(sel)}$${empreinte}`
}

// Vérifie un mot de passe saisi contre l'empreinte stockée.
// On recalcule l'empreinte avec le même sel, puis on compare.
export async function verifierMotDePasse(motDePasse, stocke) {
  const [algo, iterations, selHex, empreinteAttendue] = stocke.split('$')
  if (algo !== 'pbkdf2') return false
  const empreinte = await deriver(motDePasse, depuisHex(selHex), Number(iterations))
  return comparerSansFuite(empreinte, empreinteAttendue)
}

// Compare deux textes en prenant toujours le même temps,
// pour ne pas laisser deviner "à partir de quel caractère" ils diffèrent.
export function comparerSansFuite(a, b) {
  if (a.length !== b.length) return false
  let difference = 0
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return difference === 0
}

// Crée un jeton aléatoire impossible à deviner (32 octets = 64 caractères hexadécimaux).
export function genererJeton() {
  return versHex(crypto.getRandomValues(new Uint8Array(32)))
}

// Empreinte SHA-256 d'un jeton : c'est elle qu'on stocke en base, jamais le jeton.
export async function hacherJeton(jeton) {
  const octets = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(jeton))
  return versHex(octets)
}
