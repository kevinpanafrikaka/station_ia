import { useEffect, useState } from 'react'
import CalendrierSeances from '../../composants/CalendrierSeances.jsx'
import ChampDate from '../../composants/ChampDate.jsx'
import ChampHeure from '../../composants/ChampHeure.jsx'
import Fenetre from '../../composants/Fenetre.jsx'
import { heureCourte } from '../../composants/heures.js'
import MenuDeroulant from '../../composants/MenuDeroulant.jsx'
import { useNotifier } from '../../composants/notifier.js'

// Les jours, dans l'ordre de la semaine française. « valeur » suit getDay() de JavaScript :
// 0 = dimanche, 1 = lundi … 6 = samedi (la même convention que l'API).
const JOURS = [
  { valeur: 1, nom: 'Lundi' }, { valeur: 2, nom: 'Mardi' }, { valeur: 3, nom: 'Mercredi' },
  { valeur: 4, nom: 'Jeudi' }, { valeur: 5, nom: 'Vendredi' }, { valeur: 6, nom: 'Samedi' },
  { valeur: 0, nom: 'Dimanche' },
]

// Durée en heures entre "09:00" et "13:00" → 4 (peut donner 3.5).
function heures(debut, fin) {
  const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return (minutes(fin) - minutes(debut)) / 60
}

// Le « rythme » de la formation, déduit des séances : « Mardi 9 h – 13 h », « Jeudi 13 h – 17 h ».
// On regroupe les séances qui ont le même jour de semaine ET les mêmes horaires.
// Au-delà de 4 groupes, il n'y a pas vraiment de rythme : on n'affiche rien.
function rythme(seances) {
  const groupes = new Map()
  for (const s of seances) {
    const jour = new Date(s.date + 'T00:00:00Z').getUTCDay()
    const cle = `${jour}|${s.heure_debut}|${s.heure_fin}`
    if (!groupes.has(cle)) groupes.set(cle, { jour, heure_debut: s.heure_debut, heure_fin: s.heure_fin })
  }
  if (groupes.size === 0 || groupes.size > 4) return []
  // Tri dans l'ordre de la semaine française : lundi (1) … dimanche (0 → 7).
  return [...groupes.values()].sort((x, y) => ((x.jour || 7) - (y.jour || 7)) || x.heure_debut.localeCompare(y.heure_debut))
}

// Compte, côté navigateur, les séances que donneraient ces créneaux (même calcul que l'API),
// pour afficher « Cela fera 6 séances » AVANT de cliquer.
function simuler(formation, creneaux) {
  let nombre = 0
  let total = 0
  const jour = new Date(formation.date_debut + 'T00:00:00Z')
  const fin = new Date(formation.date_fin + 'T00:00:00Z')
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

// L'onglet « Séances » d'une formation : chiffres clés, rythme, et calendrier du mois.
// Les actions (ajouter, modifier, supprimer, replanifier) s'ouvrent dans une fenêtre.
// « surChangement(nombre) » prévient la page quand le nombre de séances change.
function SeancesFormation({ formation, surChangement }) {
  const dureeFormation = formation.duree_heures
  const [seances, setSeances] = useState(null)
  const notifier = useNotifier()
  // La fenêtre ouverte : null, ou { type: 'ajout' | 'modif' | 'replanifier', … }.
  const [fenetre, setFenetre] = useState(null)
  // Par défaut, un créneau : le mardi de 9 h à 13 h.
  const [creneaux, setCreneaux] = useState([{ jour: 2, heure_debut: '09:00', heure_fin: '13:00' }])

  useEffect(() => {
    fetch(`/api/admin/formations/${formation.id}/seances`)
      .then((r) => r.json())
      .then(setSeances)
  }, [formation.id])

  // Toutes les actions de l'API renvoient la liste à jour : on la remplace simplement,
  // puis on ferme la fenêtre. « succes » : le texte du toast si l'action a réussi.
  function appliquer({ ok, json }, succes) {
    if (!ok) {
      notifier.erreur(json.erreur ?? 'Action impossible')
      return
    }
    notifier.succes(succes)
    setSeances(json)
    surChangement(json.length)
    setFenetre(null)
  }

  // Modifie un champ de la séance affichée dans la fenêtre (date, heure de début ou de fin).
  function changerFenetre(champ, valeur) {
    setFenetre({ ...fenetre, seance: { ...fenetre.seance, [champ]: valeur } })
  }

  function changerCreneau(index, champ, valeur) {
    // .map renvoie un NOUVEAU tableau : React voit le changement et réaffiche.
    setCreneaux(creneaux.map((cr, i) => (i === index ? { ...cr, [champ]: valeur } : cr)))
  }

  async function valider(e) {
    e.preventDefault()
    const { type, seance } = fenetre
    if (type === 'replanifier') {
      return appliquer(await envoyer(`/api/admin/formations/${formation.id}/seances/generer`, 'POST', { creneaux }), 'Séances planifiées.')
    }
    if (!seance.date) return notifier.erreur('Choisissez la date de la séance.')
    const { id, date, heure_debut, heure_fin } = seance
    if (type === 'ajout') {
      appliquer(await envoyer(`/api/admin/formations/${formation.id}/seances`, 'POST', { date, heure_debut, heure_fin }), 'Séance ajoutée.')
    } else {
      appliquer(await envoyer(`/api/admin/seances/${id}`, 'PUT', { date, heure_debut, heure_fin }), 'Séance modifiée.')
    }
  }

  async function supprimer() {
    appliquer(await envoyer(`/api/admin/seances/${fenetre.seance.id}`, 'DELETE'), 'Séance supprimée.')
  }

  // Ouvre la fenêtre d'ajout, avec la date du jour cliqué si on en a une.
  function ouvrirAjout(date = '') {
    setFenetre({ type: 'ajout', seance: { date, heure_debut: '09:00', heure_fin: '13:00' } })
  }

  // Ouvre « Replanifier » pré-rempli avec le rythme actuel (sinon : mardi 9 h – 13 h).
  function ouvrirReplanifier() {
    const actuel = rythme(seances)
    if (actuel.length > 0) setCreneaux(actuel)
    setFenetre({ type: 'replanifier' })
  }

  if (!seances) return <section className="panneau panneau-seances"><p>Chargement des séances…</p></section>

  const totalHeures = seances.reduce((t, s) => t + heures(s.heure_debut, s.heure_fin), 0)
  const dureeOk = !dureeFormation || Number(dureeFormation) === totalHeures
  const prevision = simuler(formation, creneaux)
  const groupes = rythme(seances)

  return (
    <section className="panneau panneau-seances">
      <div className="entete-seances">
        <div className="chiffres-seances">
          <div><strong>{seances.length}</strong><span>séance{seances.length > 1 ? 's' : ''}</span></div>
          <div>
            <strong className={dureeOk ? 'duree-ok' : 'duree-ecart'}>{totalHeures} h</strong>
            <span>{dureeFormation ? `sur ${dureeFormation} h prévues` : 'au total'}</span>
          </div>
        </div>
        <div className="actions-seances">
          <button type="button" className="bouton-secondaire" onClick={ouvrirReplanifier}>
            {seances.length === 0 ? 'Planifier' : 'Replanifier'}
          </button>
          <button type="button" onClick={() => ouvrirAjout()}>+ Séance</button>
        </div>
      </div>

      {groupes.length > 0 && (
        <p className="rythme-seances">
          Rythme :
          {groupes.map((g) => (
            <span key={`${g.jour}${g.heure_debut}`}>
              {JOURS.find((j) => j.valeur === g.jour).nom} {heureCourte(g.heure_debut)} – {heureCourte(g.heure_fin)}
            </span>
          ))}
        </p>
      )}

      <CalendrierSeances
        formation={formation}
        seances={seances}
        surClicSeance={(s) => setFenetre({ type: 'modif', seance: s })}
        surClicJour={ouvrirAjout}
      />

      {fenetre && fenetre.type !== 'replanifier' && (
        <Fenetre titre={fenetre.type === 'ajout' ? 'Ajouter une séance' : 'Modifier la séance'} surFermer={() => setFenetre(null)}>
          <form onSubmit={valider}>
            <label className="champ-fenetre">
              <span>Date</span>
              <ChampDate etiquette="Date de la séance" valeur={fenetre.seance.date} min={formation.date_debut} max={formation.date_fin}
                surChangement={(v) => changerFenetre('date', v)} />
            </label>
            <div className="ligne-creneau">
              <ChampHeure etiquette="Heure de début" valeur={fenetre.seance.heure_debut} surChangement={(v) => changerFenetre('heure_debut', v)} />
              <span>à</span>
              <ChampHeure etiquette="Heure de fin" valeur={fenetre.seance.heure_fin} surChangement={(v) => changerFenetre('heure_fin', v)} />
            </div>
            <div className="actions-modale">
              {fenetre.type === 'modif' && (
                <button type="button" className="bouton-danger" onClick={supprimer}>Supprimer</button>
              )}
              <button type="button" className="bouton-secondaire" onClick={() => setFenetre(null)}>Annuler</button>
              <button type="submit">{fenetre.type === 'ajout' ? 'Ajouter' : 'Enregistrer'}</button>
            </div>
          </form>
        </Fenetre>
      )}

      {fenetre?.type === 'replanifier' && (
        <Fenetre titre={seances.length === 0 ? 'Planifier les séances' : 'Replanifier les séances'} surFermer={() => setFenetre(null)}>
          <form onSubmit={valider}>
            <p className="detail">Choisissez les jours et horaires réguliers. L'app crée une séance à chaque occurrence entre le début et la fin de la formation.</p>
            {creneaux.map((cr, i) => (
              <div className="ligne-creneau" key={i}>
                <MenuDeroulant className="champ-jour" etiquette="Jour" valeur={cr.jour}
                  surChangement={(v) => changerCreneau(i, 'jour', v)}
                  options={JOURS.map((j) => ({ valeur: j.valeur, libelle: j.nom }))} />
                <ChampHeure etiquette="Heure de début" valeur={cr.heure_debut} surChangement={(v) => changerCreneau(i, 'heure_debut', v)} />
                <span>à</span>
                <ChampHeure etiquette="Heure de fin" valeur={cr.heure_fin} surChangement={(v) => changerCreneau(i, 'heure_fin', v)} />
                {creneaux.length > 1 && (
                  <button type="button" className="bouton-texte" onClick={() => setCreneaux(creneaux.filter((_, k) => k !== i))}>
                    Retirer
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className="bouton-texte"
              // Le jour suivant le dernier créneau + 1, avec les mêmes horaires.
              onClick={() => setCreneaux([...creneaux, { ...creneaux[creneaux.length - 1], jour: (creneaux[creneaux.length - 1].jour + 2) % 7 }])}
            >
              + Ajouter un jour
            </button>
            <p className="detail">
              {prevision.nombre === 0
                ? 'Aucun de ces jours ne tombe pendant la formation.'
                : `Cela fera ${prevision.nombre} séance${prevision.nombre > 1 ? 's' : ''} (${prevision.total} h).`}
              {seances.length > 0 && ` Les ${seances.length} séances actuelles seront remplacées.`}
            </p>
            <div className="actions-modale">
              <button type="button" className="bouton-secondaire" onClick={() => setFenetre(null)}>Annuler</button>
              <button type="submit" disabled={prevision.nombre === 0}>{seances.length > 0 ? 'Replanifier' : 'Planifier'}</button>
            </div>
          </form>
        </Fenetre>
      )}
    </section>
  )
}

export default SeancesFormation
