# Mes Campings

Application web (statique, sans serveur) pour répertorier les campings visités : adresse, téléphone,
plan du camping, emplacement occupé, date de venue, avis internet, photos, et un classement par
préférence. Chaque camping est aussi identifié comme bord de **Méditerranée**, bord de l'**Atlantique**
ou **pas au bord de l'eau**.

## ⚠️ Comment ouvrir l'appli (important)

Ne double-clique **pas** directement sur `index.html` : les navigateurs (Firefox, Chrome...)
bloquent par sécurité le chargement du fichier `data/campings.json` quand la page est ouverte
ainsi (protocole `file://`), et l'appli semblera vide ou figée sur d'anciennes données.

**Double-clique plutôt sur [`lancer-appli.bat`](lancer-appli.bat)** : une fenêtre noire s'ouvre
(le serveur local) et ton navigateur s'ouvre automatiquement sur l'application, avec les données
à jour. Laisse la fenêtre noire ouverte tant que tu utilises l'appli ; ferme-la pour arrêter.
(Nécessite Python, déjà installé sur ce PC.)

Une fois le dépôt poussé sur GitHub avec GitHub Pages activé, tu pourras aussi simplement ouvrir
l'URL `https://ssprof.github.io/mes-campings/` sans passer par ce script.

## Utilisation au quotidien

### 1. Ajouter un camping via Claude (recommandé)
Donne simplement le nom d'un camping à Claude dans le chat. Claude recherche sur internet
uniquement les informations demandées (adresse, téléphone, plan si disponible, avis internet),
identifie le littoral (Méditerranée / Atlantique / aucun), ajoute l'entrée dans
[`data/campings.json`](data/campings.json), puis pousse la mise à jour sur GitHub. Tu peux ensuite
lui envoyer tes photos personnelles et la date de visite pour compléter la fiche.

### 2. Ajouter/modifier un camping directement dans l'appli
Ouvre `index.html` dans ton navigateur (ou l'URL GitHub Pages une fois déployée) et clique sur
**« + Ajouter un camping »**. Le formulaire permet de saisir toutes les infos et d'importer des
photos/le plan directement depuis ton ordinateur (elles sont stockées en base64 dans les données,
pas besoin de gérer des fichiers séparés).

⚠️ Les ajouts/modifications faits **dans le navigateur** sont sauvegardés localement
(`localStorage`), pas encore dans le dépôt GitHub. Pour les rendre définitifs :
- soit tu cliques sur **« ⭳ Exporter data/campings.json »** puis tu remplaces le fichier
  `data/campings.json` du dépôt par celui téléchargé et tu commit/push,
- soit tu demandes à Claude de le faire pour toi.

### 3. Classer tes campings par préférence
Clique sur **« Classer mes campings »**, puis fais glisser les fiches pour les ordonner du plus
préféré (en haut) au moins préféré (en bas). Le classement est enregistré immédiatement et affiché
sous forme de médaille numérotée sur chaque fiche. Tu peux aussi simplement demander à Claude
« classe mes campings » en lui donnant ton ordre de préférence en discussion.

### 4. Filtrer / trier / rechercher
La barre du haut permet de filtrer par littoral (Méditerranée / Atlantique / pas au bord de l'eau),
de trier (préférence, date de visite, nom) et de rechercher un camping par nom.

## Structure du projet

```
mes-campings/
├── index.html          # Page unique de l'application
├── css/style.css        # Style
├── js/app.js            # Logique (chargement des données, filtres, formulaire, classement)
├── data/campings.json   # Base de données (source de vérité, gérée via Git/GitHub)
└── README.md
```

## Schéma d'une fiche camping (`data/campings.json`)

```json
{
  "id": "camping-des-pins",
  "nom": "Camping des Pins",
  "adresse": "123 route de la Plage, 34000 Montpellier",
  "telephone": "+33 4 67 00 00 00",
  "littoral": "mediterranee",
  "distancePlage": "300 m",
  "distanceDomicile": "≈ 410 km",
  "dureeTrajet": "≈ 5h20 (camping-car, temps voiture +1h)",
  "emplacement": "Emplacement 42, ombragé, proche piscine",
  "dateVisite": "2025-08-10",
  "dateFin": "2025-08-24",
  "plan": "",
  "photos": [],
  "avis": [
    { "source": "Google", "note": "4.2/5", "commentaire": "Résumé de l'avis...", "lien": "https://..." }
  ],
  "rang": 1
}
```

`littoral` accepte : `mediterranee`, `atlantique`, `aucun`.
`rang` : entier (1 = préféré) ou `null` si non classé.
`dateVisite` / `dateFin` : dates d'arrivée et de départ. La durée du séjour (semaines/jours) est
calculée et affichée automatiquement, pas besoin de la saisir.
`distancePlage` : distance jusqu'à la plage (texte libre, ex. "300 m" ou "5 min à pied"), affichée
directement sur la fiche sous forme de badge 🏖️.
`distanceDomicile` / `dureeTrajet` : distance et temps de trajet depuis le domicile (3 impasse des
Coudriers, 64230 Lescar), affichés en badge 🚐. Le temps de trajet inclut +1h par rapport au temps
voiture classique, pour tenir compte de la conduite en camping-car.

## Déploiement sur GitHub Pages

1. Le dépôt GitHub `mes-campings` doit exister et contenir ces fichiers sur la branche `main`.
2. Dans les paramètres du dépôt GitHub → **Pages** → Source : branche `main`, dossier `/ (root)`.
3. L'application sera accessible à `https://<utilisateur>.github.io/mes-campings/`.

## Notes

- Aucune clé API ni serveur nécessaire : tout fonctionne dans le navigateur.
- Les recherches d'informations sur un camping donné sont faites par Claude à la demande (pas de
  bouton de recherche automatique intégré, pour éviter d'avoir besoin d'une clé API payante).
- Les photos/plans importés via le formulaire sont redimensionnés et compressés côté navigateur
  avant d'être enregistrés, pour garder des fichiers raisonnables.
