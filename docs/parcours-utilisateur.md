# Parcours utilisateur

Le tour complet de Lucko, rôle par rôle, à dérouler à la main avant la bêta. Chaque étape a un identifiant stable (`V-03`, `G-07`…) :

1. **Maintenant : tests manuels.** On coche ce qui marche et on note ce qui coince dans le [journal des passes](#journal-des-passes), avec un ticket LKO pour chaque souci.
2. **Ensuite : tests automatiques.** Quand une section passe sans souci, chaque étape devient un parcours Maestro (app) ou Playwright (web) avec une capture de référence vérifiée en CI. L'identifiant de l'étape est repris dans le nom du test et de la capture : on sait toujours quelle étape a cassé.

La colonne « Auto » indique ce qui est déjà couvert par un parcours de `apps/mobile/.maestro/`.

## Préparer une passe

- Base de dev fraîchement seedée (`pnpm db:seed`) : les dates du seed sont recalculées, les soirées « ce soir » existent.
- API et app lancées (`pnpm dev`), ou le staging pour une passe sur téléphone réel.
- Une passe = une plateforme : **web desktop**, **web téléphone** (largeur 390 px), **iOS** ou **Android**. Noter la plateforme et la version (commit ou numéro d'OTA) dans le journal.
- Comptes du seed (mots de passe dans le README) :

| Compte | Rôle |
|---|---|
| aucun | Visiteur non connecté |
| `nouveau@lucko.dev` | Compte neuf, passe par l'onboarding |
| `player@lucko.dev` | Joueur complet (LK, parties, historique) |
| `mineur@lucko.dev` | Joueur de 16 ans |
| `staff@lucko.dev` | Gérant du Dé Fêlé |
| `admin@lucko.dev` | Admin Lucko |

Pour chaque étape, regarder aussi : textes coupés ou en double, cibles trop petites (moins de 44 px), chargements sans fin, messages d'erreur incompréhensibles, retour arrière qui mène au mauvais endroit.

## V — Visiteur non connecté

| ID | Action | Attendu | Auto |
|---|---|---|---|
| V-01 | Ouvrir l'app | Accueil « Où jouer ce soir » : carte et liste des lieux et soirées, sans demande de connexion | |
| V-02 | Toucher un lieu sur la carte | Aperçu du lieu ; la croix le ferme ; « Voir le lieu » ouvre la fiche | `carte.yaml` |
| V-03 | Fiche lieu | Adresse en haut, appeler et site en un tap, événements à venir, horaires et fermetures lisibles | |
| V-04 | Lieux : filtres par type, vue carte plein écran | Liste et carte cohérentes, légende et couleurs identiques partout | |
| V-05 | Agenda : changer de période, filtrer par jeu, type, distance | Résultats filtrés ; l'URL garde les filtres (web) | |
| V-06 | Fiche événement | Description, carte, inscrits, ajout au calendrier ; s'inscrire demande la connexion | |
| V-07 | Toucher « Mes parties » | Écran de connexion ; la croix revient en arrière | `connexion.yaml` |
| V-08 | Recharger une page connectée (web) ou l'ouvrir par un lien | Connexion demandée puis retour sur la page demandée, pas sur l'accueil | `connexion.yaml` |
| V-09 | Site : accueil, page lieu, page événement, À propos, Aide, mentions légales | Pages complètes, liens vers l'app fonctionnels, pas de pied de page dans l'app installée | |
| V-10 | Ouvrir un lien partagé de room, d'événement, de lieu ou de tournoi | S'ouvre dans l'app si elle est installée, sinon sur le web | |

## N — Nouveau compte

| ID | Action | Attendu | Auto |
|---|---|---|---|
| N-01 | S'inscrire par e-mail et mot de passe | Libellés clairs, mot de passe affichable, erreurs compréhensibles | |
| N-02 | Se connecter avec Apple ou Google (si activé) | Boutons conformes aux chartes ; la date de naissance est demandée ensuite | |
| N-03 | Mot de passe oublié | E-mail reçu, lien de réinitialisation qui marche | |
| N-04 | Onboarding : jeux, ville et rayon, pseudo | Chaque étape s'enregistre ; quitter puis rouvrir reprend à l'étape non faite | |
| N-05 | Fin de l'onboarding (`nouveau@lucko.dev`) | Arrivée sur l'accueil avec des soirées proches des jeux choisis | |

## J — Joueur (`player@lucko.dev`)

| ID | Action | Attendu | Auto |
|---|---|---|---|
| J-01 | Se connecter | Retour sur l'écran demandé ; la session tient après relance | `connexion.yaml` |
| J-02 | « Je veux jouer à… » depuis l'agenda | Jeux et moment enregistrés d'un coup | |
| J-03 | Créer une room : jeu, lieu (ou chez soi), heure, joueurs | Jeux suivis en tête, recherche ; écran « Room créée » | |
| J-04 | Fiche de la room créée | Infos justes ; partage du lien ; gestion des demandes par l'hôte | |
| J-05 | Rejoindre une room d'un autre joueur, puis la quitter | Demande envoyée, liste d'attente si complet, départ confirmé | |
| J-06 | S'inscrire à un événement, puis se désinscrire | Inscription visible dans Mes parties ; liste d'attente si complet | |
| J-07 | Messages : chat d'une room et d'un événement | Envoi en temps réel ; conversations vides masquées | |
| J-08 | Mes parties | À venir et historique groupés par période, filtre par jeu | |
| J-09 | Suivre un lieu | Le lieu apparaît dans « Lieux suivis » (profil et agenda) | |
| J-10 | Mon QR Lucko | Jeton qui se renouvelle avec compte à rebours | |
| J-11 | Après une partie : pointer les présents (hôte) | Présents enregistrés, ouvert aussi depuis le rappel | |
| J-12 | Room classée : saisir le résultat, le confirmer ou le contester depuis un autre compte | Classement validé à la majorité, contestation avec motif | |
| J-13 | Mon XP et profil | Niveau, derniers gains, LK par jeu, disponibilités ; pastille LK libellée | |
| J-14 | Modifier le profil et les jeux suivis | Changements visibles partout (profil, création de room) | |
| J-15 | Ligue d'un lieu | Barème, soirées, classement avec ma place | |
| J-16 | Réglages : bloquer un joueur, envoyer un retour, se déconnecter | Joueur bloqué invisible ; retour reçu dans le back-office ; déconnexion propre | |
| J-17 | Supprimer son compte (sur un compte jetable) | Confirmation, puis compte supprimé et déconnecté | |

## M — Mineur (`mineur@lucko.dev`)

| ID | Action | Attendu | Auto |
|---|---|---|---|
| M-01 | Parcourir l'agenda | Soirées 18+ masquées ; lieux sans accueil des mineurs signalés | |
| M-02 | Créer une room | Pas d'option « chez soi » | |
| M-03 | Écrire à un adulte hors d'une room | Impossible | |
| M-04 | Voir son profil depuis un autre compte | Profil non listé, badge -18 | |
| M-05 | Accord parental (moins de 15 ans) puis « Mes enfants » côté parent | Activité visible sans les messages ; accord retirable | |

## G — Gérant (`staff@lucko.dev`, Dé Fêlé)

| ID | Action | Attendu | Auto |
|---|---|---|---|
| G-01 | Ouvrir l'espace lieu depuis le profil | Accueil « Ce soir » : inscrits, attente, pointés ; menu groupé, un seul nom | `espace-lieu.yaml` |
| G-02 | Remplir ce soir | Aperçu de l'alerte aux joueurs proches (sans envoyer en dev) | `espace-lieu.yaml` |
| G-03 | Événements : créer, puis via « … » modifier, dupliquer, annuler | Chaque action confirmée ; série et date seule bien distinguées | |
| G-04 | Horaires et fermetures exceptionnelles | Période sur deux mois lisible (« 26 déc. – 23 janv. ») | |
| G-05 | Modifier la fiche du lieu | Changements visibles sur la fiche publique | |
| G-06 | Avantage Lucko | Affiché sur la fiche et au scan | |
| G-07 | Équipe : ajouter un joueur par pseudo, changer son rôle, le retirer | Droits du rôle rappelés ; le lieu garde toujours un gérant | |
| G-08 | Scanner le QR d'un joueur (QR de J-10) | Résultat clair, avantage affiché, « Scanner le suivant » | |
| G-09 | Pointage de la soirée | Joueurs scannés déjà présents, recherche par pseudo | |
| G-10 | Contestations de résultats | Le gérant tranche, la décision est tracée | |
| G-11 | Facturation du mois | Venues facturables, total prévisionnel, CSV téléchargé | |
| G-12 | Tournoi : créer, inscriptions, check-in, rondes ; ouvrir l'écran de salle | Écran TV sans compte : minuteur, appariements, classement | |
| G-13 | « C'est mon lieu » sur un autre lieu (avec un compte joueur) | Demande envoyée, visible dans le back-office | |

## A — Admin (`admin@lucko.dev`)

| ID | Action | Attendu | Auto |
|---|---|---|---|
| A-01 | Tableau de bord | Alerte prioritaire, files à traiter, journal | |
| A-02 | Revendications de lieu : accepter celle de G-13 | Le compte devient gérant du lieu | |
| A-03 | Utilisateurs : ouvrir une fiche, rattacher à un lieu comme gérant ou staff | Rôle actif dans l'espace lieu | |
| A-04 | Lieux : créer un lieu, en modifier un | Visible dans l'app et sur le site | |
| A-05 | Signalements, résultats, retours (celui de J-16), liste d'attente, venues, avatars, jeux | Chaque file s'ouvre et se traite | |

## Journal des passes

Une ligne par souci trouvé. Une passe sans souci s'écrit aussi (« RAS ») : c'est ce qui dit qu'une section est prête pour l'étape 2.

| Date | Plateforme | Version | ID | Souci | Ticket |
|---|---|---|---|---|---|
| 2026-12-15 | Web desktop | `64fcedc` | V-01 | Pas de bouton « Se connecter » dans la barre du haut | LKO-209 (corrigé, #168) |
| 2026-12-15 | Web desktop | `64fcedc` | V-01 | « 18 h 30 » sur deux lignes ; onglets impossibles à ouvrir dans un nouvel onglet | LKO-213 |
| 2026-12-15 | Web desktop | `64fcedc` | V-02 | Aperçu, croix et « Voir le lieu » : RAS. Boutons de la carte en anglais pour les lecteurs d'écran | LKO-213 |
| 2026-12-15 | Web desktop | `64fcedc` | V-03 | Congés affichés « 2 févr. – 30 janv. » (données du seed) | LKO-213 |
| 2026-12-15 | Web desktop | `64fcedc` | V-04 | « Tous » ne décoche pas les types de lieu choisis | LKO-213 |
| 2026-12-15 | Web desktop | `64fcedc` | V-05 | « Gratuit » masque les soirées en « Accès libre » | LKO-213 |
| 2026-12-15 | Web desktop | `64fcedc` | V-06 | Après connexion, la fiche affiche encore « Se connecter pour s'inscrire ». Ajout au calendrier pas testé | LKO-207 (corrigé, #166) |
| 2026-12-15 | Web desktop | `64fcedc` | V-07 | Pas de croix sur l'écran de connexion | LKO-210 (corrigé, #169) |
| 2026-12-15 | Web desktop | `64fcedc` | V-08 | RAS avec un compte existant. Nouveau compte : la page demandée est perdue après l'onboarding (vu dans le code) | LKO-212 |
| 2026-12-15 | Web desktop | `64fcedc` | V-09 | Lien contact@lucko.fr cassé sur 6 pages, aussi en production | LKO-208 (corrigé, #167) |
| 2026-12-15 | Web desktop | `64fcedc` | V-10 | RAS dans le navigateur. Ouverture dans l'app installée pas vérifiée | — |
| 2026-12-15 | Web desktop | `64fcedc` | N-01 | RAS | — |
| 2026-12-15 | Web desktop | `64fcedc` | N-02 | Pas vérifié : Apple, Google et Discord ne sont pas configurés en local | — |
| 2026-12-15 | Web desktop | `64fcedc` | N-03 | E-mail et lien : RAS. Pas de bouton pour afficher le nouveau mot de passe | LKO-213 |
| 2026-12-15 | Web desktop | `64fcedc` | N-04 | RAS | — |
| 2026-12-15 | Web desktop | `64fcedc` | N-05 | Onboarding sauté après la connexion tant que la page n'est pas rechargée | LKO-207 (corrigé, #166) |
| 2026-12-15 | Web desktop | `64fcedc` | N-05 | Les jeux choisis ne passent pas en premier sur l'accueil | LKO-211 |

## Étape 2 : passer en tests automatiques

Quand une section est « RAS » sur au moins deux plateformes :

- **Web** (app Expo exportée pour le web et site Next) : Playwright avec `toHaveScreenshot`, en largeur desktop et téléphone. C'est le moins cher à faire tourner en CI : pas d'émulateur. À brancher dans `.github/workflows/ci.yml` avec la base seedée (voir LKO-111 « Vraie CI »).
- **App native** : un parcours Maestro par section, avec `takeScreenshot` aux étapes clés. Plus lourd en CI (émulateur Android) : réserver aux parcours propres au natif (QR, scan, notifications, liens profonds).
- Les captures de référence sont mises à jour volontairement, dans la PR qui change l'écran, jamais pour faire passer un test.
