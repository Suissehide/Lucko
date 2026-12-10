# @lucko/design-system

Design system « Plateau pop » de Lucko : tokens + composants React Native, utilisés tels quels par
l'app Expo (`apps/mobile`) et par le site Next.js (`apps/web`, via react-native-web).

Référence visuelle : handoff design « Lucko MVP » (`Lucko DS Plateau pop v2`). Catalogue vivant :
http://lucko.localhost:3010/design-system (web) et `/design-system` dans l'app Expo.

## Organisation (atomic design)

```
src/
├── tokens/      couleurs, polices (font()), typo, espacements, rayons, traits, ombres, z, grille…
├── atoms/       Typography, Button, IconButton, Tag, Chip, StatusPill, CountBadge, Avatar, DateBlock,
│                Toggle, Checkbox, Radio, ProgressSteps, Note, Skeleton, Spinner, Raised
├── molecules/   ScreenHeader, Segmented, TextField, Stepper, RatingBadge, XpBar, ContentCard, ListRow,
│                RoomStatusTimeline, StatCard, ShareBar, Toast, Banner, ChatBubble, Pagination,
│                EmptyState, SkeletonCard, DisclosureCard, ActionTile
├── organisms/   DataTable, Accordion, BarChart, ConfirmDialog, BottomSheet,
│                PlayerTabBar / VenueTabBar, Sidebar
├── templates/   MobileScreen, WebSidebarLayout
├── scene/       HeroScene : pièces 3D Three.js, web uniquement (import séparé : @lucko/design-system/scene)
└── catalogue/   vitrine de tous les composants (import séparé : @lucko/design-system/catalogue)
```

Règle de dépendance : un niveau n'importe que les niveaux en dessous (atoms → tokens, molecules →
atoms + tokens…). **Les pages ne sont pas ici** : ce sont les écrans réels, ils vivent dans
`apps/mobile/src/app` et `apps/web/src/app` et assemblent templates + organismes avec les données de
l'API.

## Utilisation

```tsx
import { Button, ContentCard, Typography, colors } from '@lucko/design-system'

<ContentCard kind="room" raised>
  <Typography variant="title">Pioneer du jeudi</Typography>
  <Button label="Rejoindre" />
</ContentCard>
```

- **Polices** : toujours via `font('body', 800)` / `font('mono', 700)` / `font('display')` ou
  `Typography`, jamais `fontFamily` + `fontWeight` à la main (sur iOS/Android chaque graisse est
  une police distincte). Côté Expo, `apps/mobile/src/app/_layout.tsx` les charge ; côté Next,
  `lucko.css` les importe de Google Fonts.
- **Ombres** : pleines et sans flou, toujours via `<Raised>` (Android n'a pas d'ombre dure).
- **Couleurs** : `textOn(bg)` donne la couleur de texte lisible ; jamais de blanc sur `rating`.
- **Icônes** : uniquement [Lucide](https://lucide.dev/icons) (`lucide-react-native`), jamais d'émoji
  ni de glyphe Unicode (✓, ←, ▲, ◆, +…). Couleur via `color` (tokens), trait épaissi
  (`strokeWidth={2.5}`) pour suivre la graisse 800 du texte.
- **Accessibilité** : `IconButton`, `Toggle`, `Checkbox` exigent un `label` (lu par les lecteurs
  d'écran) ; `Checkbox hideLabel` pour une case seule.

## Un rôle par couleur (LKO-204)

| Couleur | Rôle | `Button` |
| --- | --- | --- |
| Rouge (`room`) | L'action principale de l'écran, une seule par écran : S'inscrire, Rejoindre, Se connecter, Publier, Pointer, Enregistrer. | `kind="room"` (défaut) |
| Jaune (`rating`) | Créer (« + Créer une room », bouton +) et l'élément sélectionné (puces, onglets). | `kind="rating"` |
| Bleu (`event`) | Repère des événements et liens. Jamais un bouton principal. | — |
| Vert (`venue`) | État réussi, « ouvert », partenaire, « Suivi ». Jamais une action. | — |
| Blanc, contour noir | Actions secondaires. | `kind="ghost"` |
| Blanc, contour rouge | Actions destructives (Annuler, Signaler), toujours avec confirmation. | `kind="danger"` |

## Web (Next.js)

`apps/web/next.config.ts` alias `react-native` → `react-native-web` et transpile ce paquet ;
`apps/web/src/app/rnw-styles.tsx` injecte les styles au rendu serveur. `lucko.css` (variables
`--lk-*` et classes `.kw-*`) reste disponible pour les pages statiques en HTML/CSS pur.

## Ajouter un composant

1. Le ranger au bon niveau, un fichier par composant, et l'exporter dans l'`index.ts` du niveau.
2. N'utiliser que les tokens (pas de couleur ni de taille en dur hors spécification).
3. L'ajouter au catalogue (`src/catalogue/Catalogue.tsx`).
4. Toute logique non triviale (calcul, tri, pagination…) dans un fichier pur avec un test Vitest
   (ex. `molecules/pageList.ts`).

## Composants des nouveaux écrans (handoff « Nouveaux composants », 18a)

Prêts dans le catalogue, à utiliser au lieu de recoder ces morceaux dans les écrans :

| Écran (code) | Composants |
|---|---|
| QR et pointage (10a–10d, LKO-77/78) | `QrPass`, `Countdown variant="bar"`, `ScanResult`, `PresenceToggle`, `StatCard layout="label-first"` |
| Résultats et confiance (11a–11c) | `RankPicker`, `RatingScale` (`sm` web, `touch` mobile), `ProgressSteps labels` |
| Progression (12a, 12b) | `Badge`, `XpBar tone="inverse" size="lg"` |
| Tournoi (13a–13d) | `ScorePicker`, `PairingRow` (`list`, `orga`, `tv`), `Countdown` (`clock`, `tv`), `ChecklistRow`, `Segmented color={colors.ink}` |
| Espace lieu (14a, 14c) | `StatCard`, `BarChart` (30–90 barres : `gap`, `color`), `CodeInput`, `SourceTag` |
| Agenda de la ville (9a–9c) | `FilterMenu`, `WantToPlayRow` (`pill` web, `checkbox` mobile), `AgendaRow` (carte événement unique : accueil, agenda, fiche lieu ; `day` au-dessus de l'heure) |
| Room à domicile (16a, 17a–17c) | `FuzzyZoneMap` (app, `components/explore`) avec `FuzzyZoneLabel` + `fuzzyZone`, `ChecklistRow` |

- Écrans sombres (QR, TV, bandeau de ronde) : tokens `dark.*`.
- À faire dans l'écran, pas dans le composant : minuterie de `Countdown`, luminosité max (`expo-brightness`)
  sous `QrPass`, retour haptique après `ScanResult`, ouverture d'un seul `FilterMenu` à la fois
  (`open` / `onOpenChange`).
- `FuzzyZoneMap` : le centre doit arriver déjà décalé par le serveur ; jamais les vraies coordonnées
  avant la révélation.
- `ChecklistItem` (back-office) reste pour les lignes compactes sans cadre ; `ChecklistRow` pour les listes
  encadrées à 4 états.
