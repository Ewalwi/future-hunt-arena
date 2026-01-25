# 📚 Guide des Nouvelles Fonctionnalités v1.0.1

## Table des Matières
1. [Tutoriel Interactif](#tutoriel-interactif)
2. [Système de Feedback Amélioré](#système-de-feedback-amélioré)
3. [Indicateur de Connexion Réseau](#indicateur-de-connexion-réseau)
4. [Exemples d'Utilisation](#exemples-dutilisation)

---

## 🎓 Tutoriel Interactif

### Vue d'ensemble
Le tutoriel interactif guide les nouveaux joueurs à travers toutes les mécaniques du jeu en 8 étapes progressives.

### Fonctionnalités
- ✅ Affichage automatique à la première visite
- ✅ Navigation fluide avec animations
- ✅ Barre de progression visuelle
- ✅ Conseils stratégiques pour chaque étape
- ✅ Possibilité de sauter le tutoriel
- ✅ Réactivable depuis le menu principal

### Étapes du Tutoriel

#### 1. Bienvenue
- Introduction au jeu
- Prérequis (GPS, réseau)
- Conseils généraux

#### 2. Les Rôles
- Explication Chasseur vs Proie
- Conditions de victoire
- Stratégies de base

#### 3. Géolocalisation GPS
- Importance de la précision GPS
- Bonnes pratiques
- Autorisations nécessaires

#### 4. Jouer en Chasseur
- Utilisation du radar
- Suivi de la cible
- Mécanique de capture

#### 5. Jouer en Proie
- Déploiement de pièges
- Gestion des cooldowns
- Stratégies de survie

#### 6. Les Pièges
- Description détaillée des 5 pièges
- Durées et effets
- Quand les utiliser

#### 7. Le Tableau de Bord
- Interface de jeu
- Informations importantes
- Où trouver les stats

#### 8. Conseils Stratégiques
- Astuces avancées
- Erreurs à éviter
- Optimisation du gameplay

### Intégration

Le tutoriel est automatiquement intégré dans `Index.tsx` :

```tsx
import GameTutorial from "@/components/tutorial/GameTutorial";

const [showTutorial, setShowTutorial] = useState(() => {
  const hasSeenTutorial = localStorage.getItem('hasSeenTutorial');
  return !hasSeenTutorial;
});

// Dans le rendu
{showTutorial && (
  <GameTutorial
    onComplete={handleTutorialComplete}
    onSkip={handleTutorialSkip}
  />
)}
```

### Personnalisation

Pour modifier les étapes du tutoriel, éditez `tutorialSteps` dans `GameTutorial.tsx` :

```typescript
const tutorialSteps: TutorialStep[] = [
  {
    id: "custom_step",
    title: "Mon Étape Personnalisée",
    description: "Description...",
    icon: <CustomIcon />,
    highlight: "dashboard", // Optionnel
    tips: ["Conseil 1", "Conseil 2"], // Optionnel
  },
  // ... autres étapes
];
```

---

## 🎵 Système de Feedback Amélioré

### Vue d'ensemble
Un système complet de feedback visuel, sonore et haptique pour améliorer l'immersion du joueur.

### Composants

#### 1. Sons Synthétisés
Utilise la Web Audio API pour générer des sons en temps réel :

```typescript
const feedback = useFeedback();

// Jouer un ton simple
feedback.playTone(
  800,        // Fréquence (Hz)
  200,        // Durée (ms)
  'sine',     // Type d'onde
  0.5         // Volume (0-1)
);
```

#### 2. Vibrations Haptiques
Feedback tactile via l'API Vibration :

```typescript
// Pattern simple
feedback.vibrate(100); // 100ms

// Pattern complexe
feedback.vibrate([100, 50, 100, 50, 200]);
```

#### 3. Effets Visuels
Particules animées pour les événements importants :

```typescript
import { createParticleEffect } from "@/hooks/useFeedback";

createParticleEffect({
  x: window.innerWidth / 2,
  y: window.innerHeight / 2,
  color: '#00ff88',
  count: 30
});
```

### Types de Feedback Disponibles

| Type | Description | Son | Vibration | Particules |
|------|-------------|-----|-----------|------------|
| `success` | Action réussie | 2 tons montants | Courte | Non |
| `error` | Erreur | Ton grave | 3 pulses | Non |
| `warning` | Avertissement | Ton moyen | 2 pulses | Non |
| `capture` | Capture réussie | Mélodie ascendante | Séquence longue | ✅ Rouge |
| `trap_placed` | Piège déployé | Sons tech | Courte | ✅ Vert |
| `trap_activated` | Piège activé | Sons tech descendants | Moyenne | Non |
| `danger_close` | Danger proche | 2 tons graves | Longue | Non |
| `victory` | Victoire | Mélodie triomphale | Séquence festive | ✅ Or |
| `defeat` | Défaite | Mélodie descendante | Longue | Non |
| `countdown` | Compte à rebours | Tic-tac | Très courte | Non |
| `notification` | Notification | 2 tons doux | Courte | Non |

### Utilisation dans le Code

#### Exemple : Placement de Piège

```typescript
const handlePlaceTrap = async (trapType) => {
  const success = await placeTrap(trapType, lat, lng);
  
  if (success) {
    // Feedback de succès
    feedback.trigger('trap_placed', { 
      volume: 0.6,
      vibrate: true 
    });
    
    // Effet visuel
    createParticleEffect({ 
      x: window.innerWidth / 2, 
      y: window.innerHeight - 150, 
      color: '#00ff88', 
      count: 20 
    });
  } else {
    // Feedback d'erreur
    feedback.trigger('error');
  }
};
```

#### Exemple : Capture

```typescript
const handleCapture = async (targetId) => {
  const success = await capturePrey(targetId);
  
  if (success) {
    feedback.trigger('capture', { volume: 0.8 });
    createParticleEffect({ 
      x: window.innerWidth / 2, 
      y: window.innerHeight / 2, 
      color: '#ff0044', 
      count: 30 
    });
  }
};
```

### Options de Configuration

```typescript
interface FeedbackOptions {
  volume?: number;      // Volume du son (0-1)
  vibrate?: boolean;    // Activer/désactiver la vibration
  duration?: number;    // Durée personnalisée (ms)
}

feedback.trigger('success', {
  volume: 0.7,
  vibrate: true,
  duration: 300
});
```

### Compatibilité
- **Sons** : Tous navigateurs modernes
- **Vibrations** : Mobile principalement (Android, iOS limité)
- **Particules** : Tous navigateurs avec support CSS animations

---

## 📡 Indicateur de Connexion Réseau

### Vue d'ensemble
Affiche en temps réel l'état de la connexion internet du joueur avec des alertes en cas de problème.

### Fonctionnalités
- ✅ Détection automatique en ligne/hors ligne
- ✅ Mesure de la qualité de connexion (4G/3G/2G)
- ✅ Affichage de la latence (RTT en ms)
- ✅ Alertes visuelles pour connexions instables
- ✅ 4 positions disponibles
- ✅ Mode "alertes uniquement"

### Qualité de Connexion

| Qualité | Type | Latence | Couleur | Barres |
|---------|------|---------|---------|--------|
| Excellente | 4G | < 100ms | Vert néon | 3/3 |
| Bonne | 3G | 100-300ms | Jaune | 2/3 |
| Faible | 2G | > 300ms | Orange | 1/3 |
| Hors ligne | - | - | Rouge | 0/3 |

### Utilisation de Base

```tsx
import NetworkIndicator from "@/components/NetworkIndicator";

// Dans votre composant
<NetworkIndicator 
  position="top-right"
  showOnlyWhenPoor={false}
  onConnectionChange={(isOnline) => {
    console.log('Connexion:', isOnline);
  }}
/>
```

### Props

```typescript
interface NetworkIndicatorProps {
  /** Position de l'indicateur */
  position?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  
  /** Afficher uniquement quand la connexion est mauvaise */
  showOnlyWhenPoor?: boolean;
  
  /** Callback quand la connexion change */
  onConnectionChange?: (isOnline: boolean) => void;
}
```

### Positions Disponibles

```tsx
// En haut à gauche
<NetworkIndicator position="top-left" />

// En haut à droite (défaut)
<NetworkIndicator position="top-right" />

// En bas à gauche
<NetworkIndicator position="bottom-left" />

// En bas à droite
<NetworkIndicator position="bottom-right" />
```

### Mode Alertes Uniquement

Utile pour ne pas encombrer l'interface quand la connexion est bonne :

```tsx
<NetworkIndicator 
  position="top-right"
  showOnlyWhenPoor={true}  // Masqué si connexion excellente
/>
```

### Mesure de la Latence

L'indicateur mesure la latence de deux façons :

1. **API Network Information** (préférée) :
```typescript
const connection = navigator.connection;
const rtt = connection.rtt; // Round-trip time
```

2. **Ping manuel** (fallback) :
```typescript
const start = Date.now();
await fetch('/favicon.ico', { method: 'HEAD' });
const latency = Date.now() - start;
```

### Alertes Automatiques

Les alertes s'affichent automatiquement pour :
- Connexion perdue (hors ligne)
- Connexion très lente (> 300ms)
- Changement brutal de qualité

```tsx
{showAlert && (quality === "poor" || quality === "offline") && (
  <Alert variant="destructive">
    <AlertTriangle className="h-4 w-4" />
    <AlertDescription>
      {quality === "offline"
        ? "❌ Connexion perdue - Reconnexion en cours..."
        : "⚠️ Connexion instable - Le jeu peut être affecté"}
    </AlertDescription>
  </Alert>
)}
```

### Intégration avec le Jeu

L'indicateur peut déclencher des actions automatiques :

```tsx
<NetworkIndicator 
  position="top-right"
  onConnectionChange={(isOnline) => {
    if (!isOnline) {
      // Pause automatique du jeu
      pauseGame();
      showNotification("Connexion perdue");
    } else {
      // Reprendre le jeu
      resumeGame();
      showNotification("Connexion rétablie");
    }
  }}
/>
```

### Personnalisation du Style

Les couleurs sont basées sur les classes Tailwind définies dans votre thème :

```typescript
const qualityConfig = {
  excellent: {
    color: "text-neon-green",
    bg: "bg-neon-green/10",
    border: "border-neon-green/30",
  },
  // ... autres configurations
};
```

---

## 💡 Exemples d'Utilisation

### Exemple Complet : Page de Jeu

```tsx
import { useState, useEffect } from "react";
import GameTutorial from "@/components/tutorial/GameTutorial";
import NetworkIndicator from "@/components/NetworkIndicator";
import { useFeedback, createParticleEffect } from "@/hooks/useFeedback";

const GamePage = () => {
  const [showTutorial, setShowTutorial] = useState(() => {
    return !localStorage.getItem('hasSeenTutorial');
  });
  const [isOnline, setIsOnline] = useState(true);
  const feedback = useFeedback();

  // Précharger les sons
  useEffect(() => {
    feedback.preloadSounds([
      '/audio/background.mp3',
      '/audio/effects.mp3',
    ]);
  }, []);

  const handleAction = () => {
    feedback.trigger('success');
    createParticleEffect({ 
      x: window.innerWidth / 2, 
      y: window.innerHeight / 2,
      color: '#00ff88',
      count: 25
    });
  };

  return (
    <div className="game-container">
      {/* Indicateur réseau */}
      <NetworkIndicator 
        position="top-right"
        showOnlyWhenPoor={false}
        onConnectionChange={setIsOnline}
      />

      {/* Tutoriel */}
      {showTutorial && (
        <GameTutorial
          onComplete={() => {
            localStorage.setItem('hasSeenTutorial', 'true');
            setShowTutorial(false);
            feedback.trigger('success');
          }}
          onSkip={() => {
            localStorage.setItem('hasSeenTutorial', 'true');
            setShowTutorial(false);
          }}
        />
      )}

      {/* Contenu du jeu */}
      {isOnline ? (
        <GameContent onAction={handleAction} />
      ) : (
        <OfflineWarning />
      )}
    </div>
  );
};
```

### Exemple : Événements de Jeu avec Feedback

```tsx
const GameEvents = () => {
  const feedback = useFeedback();

  const events = {
    onTrapPlaced: () => {
      feedback.trigger('trap_placed');
      createParticleEffect({ 
        x: 200, 
        y: 300, 
        color: '#00ff88' 
      });
    },
    
    onCapture: () => {
      feedback.trigger('capture', { volume: 0.9 });
      createParticleEffect({ 
        x: window.innerWidth / 2, 
        y: window.innerHeight / 2,
        color: '#ff0044',
        count: 40
      });
    },
    
    onDangerClose: () => {
      feedback.trigger('danger_close');
    },
    
    onVictory: () => {
      feedback.trigger('victory');
      setTimeout(() => {
        createParticleEffect({ 
          x: window.innerWidth / 2, 
          y: window.innerHeight / 2,
          color: '#ffd700',
          count: 60
        });
      }, 200);
    }
  };

  return <YourGameComponent events={events} />;
};
```

### Exemple : Gestion du Tutoriel

```tsx
const TutorialManager = () => {
  const [showTutorial, setShowTutorial] = useState(false);

  const handleShowTutorial = () => {
    setShowTutorial(true);
  };

  const handleCompleteTutorial = () => {
    localStorage.setItem('hasSeenTutorial', 'true');
    localStorage.setItem('tutorialCompletedAt', new Date().toISOString());
    setShowTutorial(false);
  };

  return (
    <>
      <button onClick={handleShowTutorial}>
        🎯 Revoir le tutoriel
      </button>
      
      {showTutorial && (
        <GameTutorial
          onComplete={handleCompleteTutorial}
          onSkip={() => setShowTutorial(false)}
        />
      )}
    </>
  );
};
```

---

## 🔧 Configuration Avancée

### Désactiver les Vibrations Globalement

```tsx
const feedback = useFeedback();

feedback.trigger('success', { vibrate: false });
```

### Ajuster les Volumes par Défaut

Modifiez `useFeedback.ts` :

```typescript
const DEFAULT_VOLUME = 0.5; // Ajustez ici

feedback.trigger('capture', { volume: DEFAULT_VOLUME });
```

### Personnaliser les Sons

Dans `useFeedback.ts`, modifiez les fréquences :

```typescript
case "success":
  playTone(900, 150, "sine", volume);  // Modifié
  setTimeout(() => playTone(1100, 150, "sine", volume), 100);
  break;
```

### Ajouter un Nouveau Type de Feedback

```typescript
// Dans FeedbackType
export type FeedbackType = 
  | "success"
  | "custom_event"; // Nouveau type

// Dans le switch de trigger()
case "custom_event":
  playTone(1500, 200, "square", volume);
  if (shouldVibrate) vibrate([100, 50, 100]);
  break;
```

---

## 📱 Support Mobile

### Vibrations
- ✅ Android : Support complet
- ⚠️ iOS : Support limité (vibration simple uniquement)
- ❌ Desktop : Non supporté

### Network Information API
- ✅ Chrome/Edge : Support complet
- ⚠️ Firefox : Support partiel
- ❌ Safari : Non supporté (utilise fallback)

### Web Audio API
- ✅ Tous les navigateurs modernes

---

## 🐛 Débogage

### Sons ne fonctionnent pas
```typescript
// Vérifier le support
if (window.AudioContext || window.webkitAudioContext) {
  console.log('Web Audio supporté');
}

// Debug
feedback.playTone(440, 1000, 'sine', 1.0);
```

### Vibrations ne fonctionnent pas
```typescript
if ('vibrate' in navigator) {
  console.log('Vibration supportée');
  navigator.vibrate(200); // Test
}
```

### Indicateur réseau incorrect
```typescript
if ('connection' in navigator) {
  const conn = navigator.connection;
  console.log('Type:', conn.effectiveType);
  console.log('RTT:', conn.rtt);
}
```

---

## 📚 Ressources Supplémentaires

- [MDN Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [MDN Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API)
- [MDN Network Information API](https://developer.mozilla.org/en-US/docs/Web/API/Network_Information_API)
- [Framer Motion](https://www.framer.com/motion/)

---

**Documentation mise à jour le 25 janvier 2026**
