// Les choix proposés dans le formulaire de candidature, et leur libellé affiché.
// La « valeur » est ce qui est enregistré en base ; elle doit correspondre aux CHECK de la migration 0013
// et à la liste de l'API (api/src/candidatures.js).
export const GENRES = [
  { valeur: 'femme', libelle: 'Femme' },
  { valeur: 'homme', libelle: 'Homme' },
]
export const TRANCHES_AGE = [
  { valeur: 'moins_18', libelle: 'Moins de 18 ans' },
  { valeur: '18_25', libelle: '18 à 25 ans' },
  { valeur: '26_35', libelle: '26 à 35 ans' },
  { valeur: '36_50', libelle: '36 à 50 ans' },
  { valeur: 'plus_50', libelle: 'Plus de 50 ans' },
]
export const NIVEAUX_IA = [
  { valeur: 'jamais', libelle: 'Je n\'ai jamais utilisé d\'IA' },
  { valeur: 'deja_utilise', libelle: 'J\'ai déjà utilisé ChatGPT ou un outil similaire' },
  { valeur: 'regulier', libelle: 'J\'utilise l\'IA régulièrement' },
  { valeur: 'avance', libelle: 'Avancé (je crée des outils avec l\'IA)' },
]
export const ORDINATEUR = [
  { valeur: '1', libelle: 'Oui' },
  { valeur: '0', libelle: 'Non' },
]
export const SOURCES = [
  { valeur: 'whatsapp', libelle: 'WhatsApp' },
  { valeur: 'facebook', libelle: 'Facebook' },
  { valeur: 'site_ifg', libelle: 'Site de l\'IFG' },
  { valeur: 'bouche_a_oreille', libelle: 'Bouche-à-oreille' },
  { valeur: 'autre', libelle: 'Autre' },
]

// Retrouve le libellé d'une valeur (ou « — » si la valeur est vide ou inconnue).
export function libelle(liste, valeur) {
  return liste.find((o) => o.valeur === String(valeur))?.libelle ?? '—'
}
