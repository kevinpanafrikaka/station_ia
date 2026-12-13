// Transforme un titre en « slug » : le morceau lisible d'une adresse web.
//   'Création de Skills IA' -> 'creation-de-skills-ia'
export function slugDuTitre(titre) {
  return titre
    .normalize('NFD') // sépare chaque lettre de son accent : « é » devient « e » + « ´ »
    .replace(/[̀-ͯ]/g, '') // ... puis on retire les accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // tout ce qui n'est pas lettre ou chiffre devient un tiret
    .replace(/^-+|-+$/g, '') // pas de tiret au début ni à la fin
    .slice(0, 60)
    .replace(/-+$/g, '') || 'formation'
}

// Un slug encore libre : 'creation-de-skills-ia', sinon 'creation-de-skills-ia-2', '-3'…
// (deux formations peuvent avoir le même titre, mais pas le même lien).
export async function slugLibre(db, titre) {
  const base = slugDuTitre(titre)
  for (let n = 1; n < 100; n++) {
    const essai = n === 1 ? base : `${base}-${n}`
    const pris = await db.prepare('SELECT 1 FROM formations WHERE slug = ?').bind(essai).first()
    if (!pris) return essai
  }
  return `${base}-${Date.now()}`
}

// Un slug valide : seulement des minuscules, des chiffres et des tirets.
export function slugValide(texte) {
  return /^[a-z0-9-]{1,80}$/.test(texte)
}
