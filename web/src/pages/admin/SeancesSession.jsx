import { useEffect, useState } from 'react'
import ChampDate from '../../composants/ChampDate.jsx'
import ChampHeure from '../../composants/ChampHeure.jsx'
import MenuDeroulant from '../../composants/MenuDeroulant.jsx'
import { useNotifier } from '../../composants/notifier.js'

// Les jours, dans l'ordre de la semaine française. « valeur » suit getDay() de JavaScript :
// 0 = dimanche, 1 = lundi … 6 = samedi (la même convention que l'API).
const JOURS = [
  { valeur: 1, nom: 'Lundi' }, { valeur: 2, nom: 'Mardi' }, { valeur: 3, nom: 'Mercredi' },
  { valeur: 4, nom: 'Jeudi' }, { valeur: 5, nom: 'Vendredi' }, { valeur: 6, nom: 'Samedi' },
  { valeur: 0, nom: 'Dimanche' },
]

// "2027-01-12" → "mardi 12 janv. 2027"
function dateLongue(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'short', year: 'numeric',
  })
}

// Le jour qui suit une date : "2027-01-28" → "2027-01-29" (sert de date minimum du champ).
function lendemain(dateIso) {
  const jour = new Date(dateIso + 'T00:00:00Z')
  jour.setUTCDate(jour.getUTCDate() + 1)
  return jour.toISOString().slice(0, 10)
}

// Durée en heures entre "09:00" et "13:00" → 4 (peut donner 3.5).
function heures(debut, fin) {
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return (minutes(fin) - minutes(debut)) / 60
}

// "09:00" → "9 h", "13:30" → "13 h 30"
function heureCourte(t) {
  const [h, m] = t.split(':')
  return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}`
}

// Compte, côté navigateur, les séances que donneraient ces créneaux (même calcul que l'API),
// pour afficher « Cela fera 6 séances » AVANT de cliquer.
function simuler(session, creneaux) {
  let nombre = 0
  let total = 0
  const jour = new Date(session.date_debut + 'T00:00:00Z')
  const fin = new Date(session.date_fin + 'T00:00:00Z')
  while (jour <= fin) {
    for (const cr of creneaux) {
      if (cr.jour === jour.getUTCDay() && cr.heure_fin > cr.heure_debut) {
        nombre += 1
        total += heures(cr.heure_debut, cr.heure_fin)
      }
    }
    jour.setUTCDate(jour.getUTCDate() + 1)
  }
  return { nombre, total }
}

async function envoyer(adresse, methode, corps) {
  const reponse = await fetch(adresse, {
    method: methode,
    headers: { 'Content-Type': 'application/json' },
    body: corps ? JSON.stringify(corps) : undefined,
  })
  return { ok: reponse.ok, json: await reponse.json() }
}

// Le panneau « Séances » d'une session : générer le planning, puis l'ajuster séance par séance.
// « surChangement(nombre) » prévient la page quand le nombre de séances change.
function SeancesSession({ session, dureeFormation, surChangement, surFermer }) {
  const [seances, setSeances] = useState(null)
  const notifier = useNotifier()
  // Par défaut, un créneau : le mardi de 9 h à 13 h.
  const [creneaux, setCreneaux] = useState([{ jour: 2, heure_debut: '09:00', heure_fin: '13:00' }])
  const [seanceEditee, setSeanceEditee] = useState(null) // { id, date, heure_debut, heure_fin } ou null
  const [nouvelle, setNouvelle] = useState({ date: '', heure_debut: '09:00', heure_fin: '13:00' })

  // Jours d'accès libre après la session (ouverts à tous, seulement affichés sur le site).
  const [accesLibre, setAccesLibre] = useState([])
  const [jourLibre, setJourLibre] = useState({ date: '', heure_debut: '09:00', heure_fin: '17:00' })

  useEffect(() => {
    fetch(`/api/admin/sessions/${session.id}/seances`)
      .then((r) => r.json())
      .then(setSeances)
    fetch(`/api/admin/sessions/${session.id}/acces-libre`)
      .then((r) => r.json())
      .then(setAccesLibre)
  }, [session.id])

  async function ajouterJourLibre(e) {
    e.preventDefault()
    if (!jourLibre.date) return notifier.erreur("Choisissez la date du jour d'accès libre.")
    const { ok, json } = await envoyer(`/api/admin/sessions/${session.id}/acces-libre`, 'POST', jourLibre)
    if (!ok) return notifier.erreur(json.erreur ?? 'Ajout impossible')
    notifier.succes("Jour d'accès libre ajouté.")
    setAccesLibre(json)
    setJourLibre({ ...jourLibre, date: '' })
  }

  async function supprimerJourLibre(id) {
    const { ok, json } = await envoyer(`/api/admin/acces-libre/${id}`, 'DELETE')
    if (!ok) return notifier.erreur(json.erreur ?? 'Suppression impossible')
    notifier.succes("Jour d'accès libre retiré.")
    setAccesLibre(json)
  }

  // Toutes les actions de l'API renvoient la liste à jour : on la remplace simplement.
  // « succes » : le texte du toast à afficher si l'action a réussi.
  function appliquer({ ok, json }, succes) {
    if (!ok) {
      notifier.erreur(json.erreur ?? 'Action impossible')
      return false
    }
    notifier.succes(succes)
    setSeances(json)
    surChangement(json.length)
    return true
  }

  function changerCreneau(index, champ, valeur) {
    // .map renvoie un NOUVEAU tableau : React voit le changement et réaffiche.
    setCreneaux(creneaux.map((cr, i) => (i === index ? { ...cr, [champ]: valeur } : cr)))
  }

  async function generer(e) {
    e.preventDefault()
    appliquer(await envoyer(`/api/admin/sessions/${session.id}/seances/generer`, 'POST', { creneaux }), 'Séances générées.')
  }

  async function enregistrerSeance(e) {
    e.preventDefault()
    const { id, ...valeurs } = seanceEditee
    if (appliquer(await envoyer(`/api/admin/seances/${id}`, 'PUT', valeurs), 'Séance modifiée.')) setSeanceEditee(null)
  }

  async function ajouterSeance(e) {
    e.preventDefault()
    if (!nouvelle.date) return notifier.erreur('Choisissez la date de la séance.')
    if (appliquer(await envoyer(`/api/admin/sessions/${session.id}/seances`, 'POST', nouvelle), 'Séance ajoutée.')) {
      setNouvelle({ ...nouvelle, date: '' })
    }
  }

  if (!seances) return <section className="panneau panneau-seances"><p>Chargement des séances…</p></section>

  const prevision = simuler(session, creneaux)
  const totalHeures = seances.reduce((t, s) => t + heures(s.heure_debut, s.heure_fin), 0)

  return (
    <section className="panneau panneau-seances">
      <div className="entete-seances">
        <h3>Séances du {dateLongue(session.date_debut)} au {dateLongue(session.date_fin)}</h3>
        <button type="button" className="bouton-secondaire" onClick={surFermer}>Fermer</button>
      </div>


      {/* 1. Générer : on choisit les jours et horaires, l'app crée toutes les séances.
          <details> = bloc repliable sans JavaScript ; ouvert d'office s'il n'y a encore aucune séance. */}
      <details className="bloc-generateur" open={seances.length === 0}>
      <summary>{seances.length === 0 ? 'Planifier à partir de jours réguliers' : 'Tout replanifier à partir de jours réguliers'}</summary>
      <form className="generateur" onSubmit={generer}>
        <p className="detail">Jours et horaires réguliers :</p>
        {creneaux.map((cr, i) => (
          <div className="ligne-creneau" key={i}>
            <MenuDeroulant className="champ-jour" etiquette="Jour" valeur={cr.jour}
              surChangement={(v) => changerCreneau(i, 'jour', v)}
              options={JOURS.map((j) => ({ valeur: j.valeur, libelle: j.nom }))} />
            <ChampHeure etiquette="Heure de début" valeur={cr.heure_debut} surChangement={(v) => changerCreneau(i, 'heure_debut', v)} />
            <span>à</span>
            <ChampHeure etiquette="Heure de fin" valeur={cr.heure_fin} surChangement={(v) => changerCreneau(i, 'heure_fin', v)} />
            {creneaux.length > 1 && (
              <button type="button" className="bouton-secondaire" onClick={() => setCreneaux(creneaux.filter((_, k) => k !== i))}>
                Retirer
              </button>
            )}
          </div>
        ))}
        <div className="ligne">
          <button
            type="button"
            className="bouton-secondaire"
            // Le jour suivant le dernier créneau, avec les mêmes horaires.
            onClick={() => setCreneaux([...creneaux, { ...creneaux[creneaux.length - 1], jour: (creneaux[creneaux.length - 1].jour + 2) % 7 }])}
          >
            + Ajouter un jour
          </button>
          <button type="submit" disabled={prevision.nombre === 0}>
            {seances.length > 0 ? 'Regénérer les séances' : 'Générer les séances'}
          </button>
        </div>
        <p className="detail">
          {prevision.nombre === 0
            ? 'Aucun de ces jours ne tombe pendant la session.'
            : `Cela fera ${prevision.nombre} séance${prevision.nombre > 1 ? 's' : ''} (${prevision.total} h).`}
          {seances.length > 0 && ` Les ${seances.length} séances actuelles seront remplacées.`}
        </p>
      </form>
      </details>

      {/* 2. La liste, à ajuster séance par séance (jour férié, report…). */}
      {seances.length === 0 ? (
        <p>Aucune séance pour l'instant.</p>
      ) : (
        <>
          <p className="resume-seances">
            <strong>{seances.length} séance{seances.length > 1 ? 's' : ''}</strong>, {totalHeures} h au total
            {dureeFormation && Number(dureeFormation) !== totalHeures && (
              <span className="alerte-duree"> (la formation indique {dureeFormation} h)</span>
            )}
          </p>
          <ol className="liste-seances">
            {seances.map((s, i) => (
              <li key={s.id}>
                {seanceEditee?.id === s.id ? (
                  <form className="ligne-creneau" onSubmit={enregistrerSeance}>
                    <ChampDate etiquette="Date de la séance" valeur={seanceEditee.date} min={session.date_debut} max={session.date_fin}
                      surChangement={(v) => setSeanceEditee({ ...seanceEditee, date: v })} />
                    <ChampHeure etiquette="Heure de début" valeur={seanceEditee.heure_debut}
                      surChangement={(v) => setSeanceEditee({ ...seanceEditee, heure_debut: v })} />
                    <span>à</span>
                    <ChampHeure etiquette="Heure de fin" valeur={seanceEditee.heure_fin}
                      surChangement={(v) => setSeanceEditee({ ...seanceEditee, heure_fin: v })} />
                    <button type="submit">Enregistrer</button>
                    <button type="button" className="bouton-secondaire" onClick={() => setSeanceEditee(null)}>Annuler</button>
                  </form>
                ) : (
                  <>
                    <span className="numero-seance">{i + 1}</span>
                    <span className="date-seance">{dateLongue(s.date)}</span>
                    <span className="detail">{heureCourte(s.heure_debut)} – {heureCourte(s.heure_fin)}</span>
                    <span className="actions">
                      <button type="button" className="bouton-secondaire" onClick={() => setSeanceEditee(s)}>Modifier</button>
                      <button type="button" className="bouton-secondaire"
                        onClick={async () => appliquer(await envoyer(`/api/admin/seances/${s.id}`, 'DELETE'), 'Séance supprimée.')}>
                        Supprimer
                      </button>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ol>
        </>
      )}

      {/* 3. Une séance en plus (rattrapage). */}
      <form className="ligne-creneau" onSubmit={ajouterSeance}>
        <ChampDate etiquette="Date de la nouvelle séance" valeur={nouvelle.date} min={session.date_debut} max={session.date_fin}
          surChangement={(v) => setNouvelle({ ...nouvelle, date: v })} />
        <ChampHeure etiquette="Heure de début" valeur={nouvelle.heure_debut} surChangement={(v) => setNouvelle({ ...nouvelle, heure_debut: v })} />
        <span>à</span>
        <ChampHeure etiquette="Heure de fin" valeur={nouvelle.heure_fin} surChangement={(v) => setNouvelle({ ...nouvelle, heure_fin: v })} />
        <button type="submit" className="bouton-secondaire">+ Ajouter une séance</button>
      </form>

      {/* 4. Les jours d'accès libre, après la fin de la session. */}
      <div className="bloc-acces-libre">
        <h3>Jours d'accès libre après la session</h3>
        <p className="detail">Ouverts à tous, affichés sur le site public. Choisissez des dates après le {dateLongue(session.date_fin)}.</p>
        {accesLibre.length > 0 && (
          <ul className="liste-seances">
            {accesLibre.map((a) => (
              <li key={a.id}>
                <span className="date-seance">{dateLongue(a.date)}</span>
                <span className="detail">{heureCourte(a.heure_debut)} – {heureCourte(a.heure_fin)}</span>
                <span className="actions">
                  <button type="button" className="bouton-secondaire" onClick={() => supprimerJourLibre(a.id)}>Supprimer</button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <form className="ligne-creneau" onSubmit={ajouterJourLibre}>
          <ChampDate etiquette="Date du jour d'accès libre" valeur={jourLibre.date} min={lendemain(session.date_fin)}
            surChangement={(v) => setJourLibre({ ...jourLibre, date: v })} />
          <ChampHeure etiquette="Heure de début" valeur={jourLibre.heure_debut} surChangement={(v) => setJourLibre({ ...jourLibre, heure_debut: v })} />
          <span>à</span>
          <ChampHeure etiquette="Heure de fin" valeur={jourLibre.heure_fin} surChangement={(v) => setJourLibre({ ...jourLibre, heure_fin: v })} />
          <button type="submit" className="bouton-secondaire">+ Ajouter un jour d'accès libre</button>
        </form>
      </div>
    </section>
  )
}

export default SeancesSession
