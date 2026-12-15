import { useEffect, useState } from 'react'
import Avatar from '../../composants/Avatar.jsx'
import MenuDeroulant from '../../composants/MenuDeroulant.jsx'
import { heureCourte } from '../../composants/heures.js'
import { useNotifier } from '../../composants/notifier.js'
import './SuiviFormation.css'

// En dessous de ce taux de présence, on signale l'apprenant (seuil indicatif, à confirmer avec la Station IA).
const SEUIL_PRESENCE = 80

// Date du jour au format AAAA-MM-JJ, à l'heure de Conakry ('sv-SE' donne justement ce format).
const aujourdhui = () => new Date().toLocaleDateString('sv-SE')

function dateLisible(date) {
  return new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

// Onglet Suivi d'une formation : les inscrits, l'appel de chaque séance, et les taux de présence.
function SuiviFormation({ formationId }) {
  const notifier = useNotifier()
  const [donnees, setDonnees] = useState(null) // { inscrits, seances, presences }
  const [dateChoisie, setDateChoisie] = useState('') // la séance choisie dans le menu ('' = la plus récente)
  // Ce que le formateur a touché sur l'appel en cours : { idApprenant: true (présent) / false (absent) }.
  const [modifs, setModifs] = useState({})
  const [version, setVersion] = useState(0) // +1 pour recharger après un enregistrement
  const [envoi, setEnvoi] = useState(false)

  // Charge (ou recharge, quand « version » change) toutes les données du suivi.
  useEffect(() => {
    fetch(`/api/admin/formations/${formationId}/suivi`)
      .then(async (reponse) => {
        const json = await reponse.json()
        if (!reponse.ok) throw new Error(json.erreur ?? 'Suivi impossible à charger')
        setDonnees(json)
      })
      .catch((e) => notifier.erreur(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formationId, version])

  // Les séances déjà passées (ou d'aujourd'hui) : on ne fait pas l'appel d'une séance à venir.
  const seancesPassees = donnees ? donnees.seances.filter((s) => s.date <= aujourdhui()) : []

  // La séance affichée : celle choisie, sinon la plus récente. Calculée à chaque affichage (pas besoin d'état).
  const date = dateChoisie || (seancesPassees.length > 0 ? seancesPassees[seancesPassees.length - 1].date : '')

  // L'appel affiché, pour chaque inscrit : ce que le formateur vient de toucher, sinon ce qui est déjà
  // enregistré, sinon « présent » (il ne reste qu'à toucher les absents).
  const appel = {}
  for (const p of donnees?.inscrits ?? []) {
    const deja = donnees.presences.find((x) => x.apprenant_id === p.id && x.date_seance === date)
    appel[p.id] = p.id in modifs ? modifs[p.id] : deja ? deja.present === 1 : true
  }
  // Changer de séance efface les modifications non enregistrées de la précédente.
  function choisirSeance(d) {
    setDateChoisie(d)
    setModifs({})
  }

  if (!donnees) return <p>Chargement…</p>

  if (donnees.inscrits.length === 0) {
    return (
      <section className="carte suivi-vide">
        <h2>Aucun apprenant inscrit pour le moment</h2>
        <p className="detail">
          Les candidats retenus apparaîtront ici dès qu'ils auront créé leur compte (leur carte devient verte dans l'onglet Candidatures).
        </p>
      </section>
    )
  }

  const appelDejaFait = (d) => donnees.presences.some((x) => x.date_seance === d)
  const seancesFaites = seancesPassees.filter((s) => appelDejaFait(s.date))

  // Taux de présence d'un apprenant, sur les séances dont l'appel a été fait.
  function statsApprenant(id) {
    const siennes = donnees.presences.filter((x) => x.apprenant_id === id)
    const presents = siennes.filter((x) => x.present === 1).length
    return { presents, total: siennes.length, taux: siennes.length ? Math.round((presents / siennes.length) * 100) : null }
  }
  const tauxGlobal = donnees.presences.length
    ? Math.round((donnees.presences.filter((x) => x.present === 1).length / donnees.presences.length) * 100)
    : null

  async function enregistrer() {
    setEnvoi(true)
    const reponse = await fetch(`/api/admin/formations/${formationId}/presences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date_seance: date,
        presences: Object.entries(appel).map(([id, present]) => ({ apprenant_id: Number(id), present })),
      }),
    })
    const json = await reponse.json().catch(() => ({}))
    setEnvoi(false)
    if (!reponse.ok) {
      notifier.erreur(json.erreur ?? "L'appel n'a pas pu être enregistré")
      return
    }
    notifier.succes('Appel enregistré')
    setModifs({})
    setVersion((v) => v + 1)
  }

  const nbPresents = Object.values(appel).filter(Boolean).length

  return (
    <div className="suite-fiche suivi-formation">
      {/* Les chiffres clés */}
      <section className="chiffres-suivi">
        <div className="carte"><strong>{donnees.inscrits.length}</strong><span>inscrit(s)</span></div>
        <div className="carte"><strong>{seancesFaites.length} / {donnees.seances.length}</strong><span>appels faits / séances</span></div>
        <div className="carte"><strong>{tauxGlobal === null ? '–' : `${tauxGlobal} %`}</strong><span>de présence</span></div>
      </section>

      {/* L'appel d'une séance */}
      <section className="carte">
        <h2>Faire l'appel</h2>
        {seancesPassees.length === 0 ? (
          <p className="detail">
            La première séance n'a pas encore eu lieu. L'appel sera possible à partir du jour de la séance.
          </p>
        ) : (
          <>
            <MenuDeroulant
              etiquette="Séance"
              valeur={date}
              surChangement={choisirSeance}
              options={[...seancesPassees].reverse().map((s) => ({
                valeur: s.date,
                libelle: `${dateLisible(s.date)} · ${heureCourte(s.heure_debut)} – ${heureCourte(s.heure_fin)}${appelDejaFait(s.date) ? '' : ' · à faire'}`,
              }))}
            />
            <p className="detail etat-appel">
              {appelDejaFait(date) ? 'Appel déjà enregistré : vous pouvez le corriger.' : 'Appel pas encore fait. Tout le monde est présent par défaut : touchez les absents.'}
            </p>
            <ul className="liste-appel">
              {donnees.inscrits.map((p) => (
                <li key={p.id}>
                  <Avatar personne={p} className="avatar-appel" />
                  <span className="nom-appel">{p.prenom} {p.nom}</span>
                  <div className="choix-presence" role="group" aria-label={`Présence de ${p.prenom} ${p.nom}`}>
                    <button type="button" className={appel[p.id] ? 'actif present' : ''} aria-pressed={appel[p.id] === true}
                      onClick={() => setModifs({ ...modifs, [p.id]: true })}>Présent</button>
                    <button type="button" className={appel[p.id] === false ? 'actif absent' : ''} aria-pressed={appel[p.id] === false}
                      onClick={() => setModifs({ ...modifs, [p.id]: false })}>Absent</button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="pied-appel">
              <span className="detail">{nbPresents} présent(s) sur {donnees.inscrits.length}</span>
              <button type="button" onClick={enregistrer} disabled={envoi}>
                {envoi ? 'Enregistrement…' : "Enregistrer l'appel"}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Le bilan par apprenant */}
      <section className="carte">
        <h2>Présence par apprenant</h2>
        <ul className="bilan-presence">
          {donnees.inscrits.map((p) => {
            const st = statsApprenant(p.id)
            const alerte = st.taux !== null && st.taux < SEUIL_PRESENCE
            return (
              <li key={p.id} className={alerte ? 'alerte' : ''}>
                <Avatar personne={p} className="avatar-appel" />
                <span className="nom-appel">{p.prenom} {p.nom}</span>
                <span className="taux">
                  {st.total === 0 ? 'Aucun appel' : `${st.presents} / ${st.total} · ${st.taux} %`}
                  {alerte && <span className="sous-seuil">sous {SEUIL_PRESENCE} %</span>}
                </span>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

export default SuiviFormation
