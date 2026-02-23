# 🎮 Future Hunt Arena

Un jeu de chasse multijoueur en temps réel basé sur la géolocalisation GPS avec un thème cyberpunk futuriste.

![Version](https://img.shields.io/badge/version-1.0.1-blue)
![React](https://img.shields.io/badge/React-18.3.1-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-blue)

## 🌟 Fonctionnalités

### 🎯 Gameplay
- **Multijoueur temps réel** : 2-8 joueurs simultanés
- **Géolocalisation GPS** : Déplacez-vous réellement pour jouer
- **2 Rôles** :
  - 🎯 **CHASSEUR** : Traquez et capturez la proie
  - 👁️ **PROIE** : Survivez en utilisant des pièges stratégiques

### 🛠️ Pièges (Proie uniquement)
- 👻 **Leurre GPS** : Affiche une fausse position au chasseur (60s cooldown)
- 📡 **Brouilleur Radar** : Bloque le radar du chasseur (90s cooldown)
- 🎯 **Hologramme** : Crée un clone visible (120s cooldown)
- ⚡ **Boost Vitesse** : Double votre vitesse (180s cooldown)
- 👁️ **Invisibilité** : Devenez invisible (300s cooldown)

### ✨ Nouvelles Fonctionnalités (v1.0.1)

#### 📚 Tutoriel Interactif
- Guide pas à pas pour les nouveaux joueurs
- 8 étapes détaillées avec conseils stratégiques
- Peut être réactivé depuis le menu principal
- S'affiche automatiquement à la première utilisation

#### 🎵 Système de Feedback Amélioré
- **Sons synthétisés** pour chaque action du jeu
- **Vibrations haptiques** (si supporté par l'appareil)
- **Effets visuels** avec particules animées
- **Événements couverts** :
  - ✅ Succès (placement piège, capture)
  - ❌ Erreurs
  - ⚠️ Alertes (danger proche)
  - 🎉 Victoire/Défaite
  - 🔔 Notifications générales

#### 📡 Indicateur de Connexion Réseau
- Affiche l'état de la connexion en temps réel
- Mesure de la qualité (4G, 3G, 2G, hors ligne)
- Affichage de la latence (ms)
- Alertes visuelles en cas de connexion instable
- Position personnalisable (4 coins de l'écran)

## 🚀 Installation

### Prérequis
- Node.js 18+ ou Bun
- Compte Supabase (pour la base de données)

### Installation

```bash
# Cloner le dépôt
git clone <votre-repo>
cd future-hunt-arena

# Installer les dépendances
npm install
# ou
bun install

# Configurer les variables d'environnement
cp .env.example .env
# Ajouter vos clés Supabase dans .env

# Lancer en développement
npm run dev
# ou
bun dev
```

## 📁 Structure du Projet

```
future-hunt-arena/
├── src/
│   ├── components/
│   │   ├── tutorial/
│   │   │   └── GameTutorial.tsx      # Tutoriel interactif
│   │   ├── NetworkIndicator.tsx      # Indicateur réseau
│   │   ├── LiveGame.tsx              # Composant de jeu principal
│   │   ├── GameLobby.tsx             # Lobby multijoueur
│   │   └── ui/                       # Composants UI shadcn
│   ├── hooks/
│   │   ├── useFeedback.ts            # Hook feedback amélioré
│   │   ├── useGeolocation.ts         # Gestion GPS
│   │   └── useMultiplayer.ts         # Logique multijoueur
│   ├── services/
│   │   ├── trapEffectsService.ts     # Gestion des pièges
│   │   ├── gpsService.ts             # Services GPS
│   │   └── realtimeSyncService.ts    # Sync temps réel
│   ├── contexts/
│   │   └── MultiplayerContext.tsx    # Context multijoueur
│   └── pages/
│       └── Index.tsx                 # Page principale
├── supabase/                         # Configuration Supabase
├── public/
│   └── audio/                        # Fichiers audio
└── package.json
```

## 🎮 Comment Jouer

### Créer une Partie
1. Cliquez sur **CRÉER UNE PARTIE**
2. Entrez votre nom
3. Configurez les paramètres (durée, rayon de vision, pièges)
4. Partagez le code à 6 chiffres avec vos amis
5. Lancez la partie quand tous sont prêts

### Rejoindre une Partie
1. Cliquez sur **REJOINDRE**
2. Entrez votre nom
3. Saisissez le code de la partie
4. Attendez que l'hôte lance la partie

### Pendant la Partie

#### En tant que CHASSEUR 🎯
- Suivez la flèche de direction et la distance affichée
- Approchez-vous à moins de 2m de la proie pour la capturer
- Attention aux pièges qui peuvent brouiller votre vision !
- Utilisez le scan de zone pour détecter la proie

#### En tant que PROIE 👁️
- Déployez des pièges stratégiquement pour échapper au chasseur
- Restez mobile et utilisez le terrain à votre avantage
- Vous détectez le chasseur uniquement s'il est à moins de 20m
- Survivez jusqu'à la fin du temps pour gagner !

## 🛠️ Technologies Utilisées

- **Frontend** :
  - React 18.3.1
  - TypeScript 5.8.3
  - Vite 5.4.19
  - Tailwind CSS 3.4.17
  - Framer Motion 12.23.26 (animations)
  - shadcn/ui (composants)

- **Backend** :
  - Supabase (BaaS)
  - PostgreSQL (base de données)
  - Realtime subscriptions

- **APIs & Libraries** :
  - Geolocation API (GPS)
  - Web Audio API (sons)
  - Vibration API (feedback haptique)
  - Network Information API (qualité réseau)
  - Leaflet (cartes)

## 🎨 Customisation

### Modifier les Couleurs du Thème
Éditez `tailwind.config.ts` :
```typescript
colors: {
  'neon-green': '#00ff88',
  'neon-blue': '#00d4ff',
  'neon-red': '#ff0044',
  // Vos couleurs personnalisées
}
```

### Ajuster les Cooldowns des Pièges
Dans `LiveGame.tsx` :
```typescript
const cooldowns: Record<string, number> = {
  fake_position: 60,     // secondes
  radar_jam: 90,
  decoy: 120,
  speed_boost: 180,
  invisibility: 300,
};
```

### Personnaliser les Sons
Remplacez les fichiers dans `public/audio/` ou modifiez `useFeedback.ts` pour ajuster les fréquences et durées.

## 📊 Configuration Supabase

### Tables Nécessaires
- `games` : Parties actives
- `game_players` : Joueurs dans les parties
- `traps` : Pièges déployés
- `trap_effects` : Effets actifs des pièges
- `game_events` : Événements de jeu (capture, piège, élimination, ainsi que les actions du système anti‑triche)

### Realtime Subscriptions
Le jeu utilise les subscriptions Supabase pour :
- Mise à jour des positions GPS
- Synchronisation des pièges
- État de la partie
- Événements de capture

## 🐛 Dépannage

### GPS ne fonctionne pas
- Vérifiez que vous avez autorisé l'accès à la localisation
- Le jeu nécessite HTTPS (ou localhost)
- Assurez-vous d'être en extérieur pour une meilleure précision

### Problèmes de Connexion
- Vérifiez votre connexion internet
- L'indicateur réseau affiche l'état en temps réel
- Une connexion 4G est recommandée

### Audio ne fonctionne pas
- Certains navigateurs bloquent l'audio sans interaction utilisateur
- Cliquez sur l'écran pour activer l'audio
- Vérifiez le volume de votre appareil

## 🔒 Sécurité & Anti-Triche

### Mesures Implémentées
- Validation des mouvements côté serveur (à venir)
- Détection de vitesse anormale
- Timestamps vérifiés
- Permissions GPS strictes
- 🎛️ Actions anti‑triche manuelles : l'hôte peut avertir/éliminer un joueur ou abandonner la partie depuis l'interface en jeu

### Recommandations
- Ne partagez jamais vos clés API publiquement
- Utilisez les Row Level Security (RLS) de Supabase
- Limitez le taux de requêtes par joueur

## 🚧 Roadmap

### Version 1.1 (À venir)
- [ ] Mode Équipe (2v2, 3v3)
- [ ] Power-ups sur la carte
- [ ] Système de progression/XP
- [ ] Classements globaux

### Version 1.2
- [ ] Replay des parties
- [ ] Matchmaking automatique
- [ ] Nouveaux types de pièges
- [ ] Cartes thématiques

### Version 2.0
- [ ] Événements saisonniers
- [ ] Mode Battle Royale
- [ ] Chat vocal
- [ ] Skins et personnalisation

## 📝 Licence

Ce projet est sous licence UNLICENSED (propriétaire).

## 👤 Auteur

**Ewalwi**
- GitHub: [@Ewalwi](https://github.com/Ewalwi/)

## 🤝 Contributions

Les contributions sont les bienvenues ! N'hésitez pas à :
1. Fork le projet
2. Créer une branche (`git checkout -b feature/AmazingFeature`)
3. Commit vos changements (`git commit -m 'Add some AmazingFeature'`)
4. Push sur la branche (`git push origin feature/AmazingFeature`)
5. Ouvrir une Pull Request

## 📞 Support

Pour toute question ou problème :
- Ouvrez une issue sur GitHub
- Contactez via les réseaux sociaux

## 🙏 Remerciements

- shadcn/ui pour les composants
- Supabase pour le backend
- La communauté React

---

**Bon jeu et que le meilleur gagne ! 🎮**
