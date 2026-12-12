// Le prénom à afficher pour saluer quelqu'un : son prénom d'usage s'il l'a rempli
// (« Comment souhaitez-vous qu'on vous appelle ? »), sinon son prénom complet.
export function prenomAffiche(personne) {
  return personne.prenom_usage || personne.prenom
}
