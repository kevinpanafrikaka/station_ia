import { Navigate, useOutletContext } from 'react-router'

// Protège une page de l'espace selon le rôle : sinon, retour au tableau de bord.
// Exemple : <Reserve admin><Membres /></Reserve>
// C'est seulement du confort d'affichage : la vraie protection est côté API
// (exigerRole / exigerSuperAdmin), car on ne fait jamais confiance au navigateur.
function Reserve({ admin = false, superAdmin = false, children }) {
  const { utilisateur } = useOutletContext()
  const estAdmin = utilisateur.role === 'admin'
  const estSuperAdmin = estAdmin && utilisateur.super_admin === 1
  if ((admin && !estAdmin) || (superAdmin && !estSuperAdmin)) return <Navigate to="/espace" replace />
  return children
}

export default Reserve
