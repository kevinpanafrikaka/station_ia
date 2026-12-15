import { createContext, useContext } from 'react'

// Le « canal » des notifications, partagé entre le fournisseur (Notifications.jsx) et les pages.
// Fichier séparé : un fichier .jsx ne doit exporter que des composants (rechargement à chaud de Vite).
export const ContexteNotifications = createContext(null)

// Dans une page : const notifier = useNotifier() ; puis notifier.succes('…') ou notifier.erreur('…').
// notifier.effacerErreurs() retire les erreurs affichées (au début d'une nouvelle tentative).
export function useNotifier() {
  return useContext(ContexteNotifications)
}
