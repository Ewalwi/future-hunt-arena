# Changelog

Tous les changements notables du projet seront documentés dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet adhère au [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.1] - 2026-01-25

### ✨ Ajouté

#### 🎓 Tutoriel Interactif
- Nouveau système de tutoriel en 8 étapes pour guider les nouveaux joueurs
- Interface animée avec Framer Motion
- Barre de progression visuelle
- Navigation fluide entre les étapes (précédent/suivant)
- Points de navigation cliquables
- Conseils stratégiques détaillés pour chaque étape
- Possibilité de sauter le tutoriel
- Bouton dans le menu principal pour réactiver le tutoriel
- Sauvegarde de l'état dans localStorage (n'apparaît qu'une fois)
- Couvre tous les aspects du jeu :
  - Introduction et prérequis
  - Explication des rôles (Chasseur/Proie)
  - Utilisation du GPS
  - Stratégies pour chaque rôle
  - Description détaillée des 5 pièges
  - Interface et tableau de bord
  - Conseils avancés

#### 🎵 Système de Feedback Amélioré
- Hook `useFeedback` pour gérer tous les feedbacks
- **Sons synthétisés** via Web Audio API :
  - 11 types de feedback distincts
  - Sons procéduraux (pas de fichiers audio nécessaires)
  - Fréquences et tonalités optimisées pour chaque action
  - Contrôle du volume par événement
- **Vibrations haptiques** via Vibration API :
  - Patterns de vibration personnalisés par événement
  - Support mobile (Android principalement)
  - Option pour désactiver par événement
- **Effets visuels** avec particules animées :
  - Système de particules procédural
  - Animations fluides avec requestAnimationFrame
  - Personnalisation de la couleur et du nombre
  - Auto-nettoyage après animation
- **11 types de feedback** :
  - `success` - Actions réussies
  - `error` - Erreurs
  - `warning` - Avertissements
  - `capture` - Capture de la proie (son épique + particules rouges)
  - `trap_placed` - Piège déployé (son tech + particules vertes)
  - `trap_activated` - Piège activé
  - `danger_close` - Chasseur proche (alerte sonore + vibration)
  - `victory` - Victoire (mélodie + particules dorées)
  - `defeat` - Défaite (mélodie descendante)
  - `countdown` - Compte à rebours
  - `notification` - Notifications générales
- Fonction `createParticleEffect()` pour effets visuels
- Préchargement des sons pour éviter les latences

#### 📡 Indicateur de Connexion Réseau
- Affichage en temps réel de l'état de la connexion
- **4 niveaux de qualité** avec indicateurs visuels :
  - Excellente (4G, < 100ms) - Vert néon, 3 barres
  - Bonne (3G, 100-300ms) - Jaune, 2 barres
  - Faible (2G, > 300ms) - Orange, 1 barre
  - Hors ligne - Rouge, 0 barre
- **Mesure de la latence (RTT)** :
  - Via Network Information API (préféré)
  - Fallback avec ping manuel vers /favicon.ico
  - Affichage en millisecondes
- **Alertes automatiques** :
  - Notification visuelle pour connexion instable/perdue
  - Auto-dismiss après 5 secondes
  - Messages adaptés à la situation
- **4 positions disponibles** :
  - Top-left, top-right, bottom-left, bottom-right
- **Mode "alertes uniquement"** pour masquer si connexion excellente
- **Callback personnalisé** lors des changements de connexion
- Design cyberpunk cohérent avec le reste du jeu

### 🔄 Modifié

#### ⚙️ Anti‑triche
- Le host peut maintenant déclencher manuellement toutes les sanctions de l'anti‑cheat : avertissement, élimination d'un joueur ou annulation de la partie. Un panneau de contrôle est affiché en jeu pour l'hôte.


#### Composant LiveGame.tsx
- Intégration du hook `useFeedback`
- Feedback sonore et visuel pour :
  - Placement de pièges (son + particules vertes)
  - Activation de pièges
  - Capture de la proie (son épique + particules rouges)
  - Alerte de danger proche (son + vibration)
  - Scan de zone
- Préchargement des sons au montage du composant
- Effets de particules positionnés stratégiquement
- Feedback d'erreur en cas d'échec de capture

#### Composant VictoryScreen.tsx
- Ajout du feedback de victoire automatique
- Son épique + particules dorées au centre de l'écran
- Déclenchement automatique à l'affichage

#### Composant DefeatScreen.tsx
- Ajout du feedback de défaite automatique
- Mélodie descendante pour indiquer la perte
- Déclenchement automatique à l'affichage

#### Page Index.tsx
- Intégration du tutoriel interactif
- Intégration de l'indicateur réseau
- Gestion de l'état du tutoriel avec localStorage
- Bouton "Revoir le tutoriel" dans le footer
- Handlers pour complétion/skip du tutoriel
- L'indicateur réseau est visible sur toutes les pages

### 📝 Documentation

#### README.md
- Documentation complète du projet
- Section sur les nouvelles fonctionnalités
- Guide d'installation détaillé
- Structure du projet
- Comment jouer (Chasseur et Proie)
- Technologies utilisées
- Configuration Supabase
- Dépannage
- Roadmap v1.1 et v1.2
- Informations sur les contributions

#### docs/FEATURES.md
- Guide détaillé des nouvelles fonctionnalités
- Tutoriel interactif : structure et personnalisation
- Système de feedback : types, utilisation, exemples
- Indicateur réseau : configuration, props, intégration
- Exemples de code complets
- Configuration avancée
- Support mobile
- Section débogage
- Ressources externes

#### CHANGELOG.md
- Ce fichier pour suivre tous les changements

### 🐛 Corrections

- Amélioration de la gestion de l'alerte de danger pour la proie
- Remplacement de la vibration manuelle par le système de feedback
- Suppression des console.log inutiles dans les événements
- Optimisation des dépendances des useEffect

### 🎨 Améliorations UI/UX

- Animations fluides du tutoriel avec Framer Motion
- Transitions douces pour l'indicateur réseau
- Effets de particules pour renforcer les actions importantes
- Feedback immédiat pour toutes les actions du joueur
- Cohérence visuelle avec le thème cyberpunk

### ⚡ Performances

- Préchargement des sons pour éviter les latences
- Utilisation de l'API Web Audio (plus performante que HTMLAudioElement)
- Particules avec requestAnimationFrame pour 60 FPS
- Auto-nettoyage des éléments DOM des particules
- Debouncing des mesures réseau (toutes les 10s)
- Cache des sons pour éviter les rechargements

### 🔒 Sécurité

- Validation de l'état du tutoriel côté client
- Gestion sécurisée du localStorage
- Gestion des erreurs pour les APIs non supportées

---

## [1.0.0] - 2026-01-20

### ✨ Release Initiale

#### 🎮 Fonctionnalités de Base
- Jeu multijoueur en temps réel
- Géolocalisation GPS avec tracking précis
- 2 rôles : Chasseur et Proie
- Système de lobby avec codes de partie à 6 chiffres
- Chronomètre de partie configurable
- Mécanique de capture (< 2m)

#### 🛠️ Système de Pièges
- 5 types de pièges pour la proie :
  - 👻 Leurre GPS (fake_position)
  - 📡 Brouilleur Radar (radar_jam)
  - 🎯 Hologramme (decoy)
  - ⚡ Boost Vitesse (speed_boost)
  - 👁️ Invisibilité (invisibility)
- Cooldowns différents par piège
- Validation anti-spam
- Effets visuels sur la carte

#### 🗺️ Carte Interactive
- Intégration Leaflet avec thème cyberpunk
- Affichage temps réel des joueurs
- Marqueurs de pièges pour la proie
- Indicateur de direction pour le chasseur
- Affichage de la distance

#### 💾 Backend Supabase
- Tables : games, game_players, traps, trap_effects, game_events
- Realtime subscriptions pour :
  - Positions GPS
  - État de la partie
  - Pièges et effets
  - Événements de jeu
- Row Level Security (RLS)

#### 🔒 Anti-triche & Notifications
- Actions de l'anti-ch​eck (élimination, avertissement) sont maintenant loggées en tant qu'événements `anticheat_*`
- Interface affiche un titre "ANTI‑TRICHE" et raison explicite dans les notifications
- Ajout d'un journal des événements accessible en jeu
- Desktop notifications contextualisées pour anti-triche

#### 🎨 Interface
- Design cyberpunk futuriste
- Animations Framer Motion
- Composants shadcn/ui
- Thème sombre avec effets néon
- Responsive mobile/desktop

#### 🔊 Audio
- Musique de fond (futuristic-synthwave.mp3)
- Musique de jeu (cyberpunk-futuristic.mp3)
- Composant BackgroundMusic avec contrôle

#### 📱 Mobile
- Interface adaptative
- Panneau latéral coulissant
- Bottom sheet pour les pièges
- Gestion tactile de la carte

---

## [Unreleased]

### 🚀 En Développement

#### Version 1.1.0 (Planifié)
- [ ] Mode Équipe (2v2, 3v3)
- [ ] Power-ups sur la carte
- [ ] Système de progression/XP
- [ ] Validation anti-triche côté serveur
- [ ] Détection de vitesse anormale
- [ ] Optimisation Realtime Subscriptions

#### Version 1.2.0 (Planifié)
- [ ] Replay des parties
- [ ] Matchmaking automatique
- [ ] Classements globaux
- [ ] Nouveaux pièges
- [ ] Zones de sécurité

#### Version 2.0.0 (Vision)
- [ ] Mode Battle Royale
- [ ] Événements saisonniers
- [ ] Chat vocal
- [ ] Skins et personnalisation
- [ ] Système de guilde/clan

---

## Types de Changements

- **✨ Ajouté** : Nouvelles fonctionnalités
- **🔄 Modifié** : Changements dans les fonctionnalités existantes
- **❌ Déprécié** : Fonctionnalités bientôt supprimées
- **🗑️ Supprimé** : Fonctionnalités supprimées
- **🐛 Corrections** : Corrections de bugs
- **🔒 Sécurité** : Corrections de vulnérabilités
- **⚡ Performances** : Améliorations de performances
- **📝 Documentation** : Changements dans la documentation
- **🎨 UI/UX** : Améliorations d'interface

---

**Note**: Les versions suivent le format [MAJOR.MINOR.PATCH]
- MAJOR : Changements incompatibles avec les versions précédentes
- MINOR : Ajout de fonctionnalités rétrocompatibles
- PATCH : Corrections de bugs rétrocompatibles
