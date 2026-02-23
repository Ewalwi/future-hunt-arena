# 🔒 Correctif - Mode Spectateur

**Date:** Février 2026  
**Version:** 1.1.1  
**Fonctionnalité:** Gestion correcte du mode spectateur

---

## 🐛 Problèmes Corrigés

### Problème 1: Les spectateurs étaient visibles sur la carte
**Avant:** Les spectateurs apparaissaient comme des flèches grises sur la carte  
**Après:** Les spectateurs ne sont JAMAIS affichés sur la carte (invisible)

### Problème 2: Les spectateurs ne voyaient pas tous les joueurs
**Avant:** Les spectateurs avaient les mêmes restrictions de vision que les joueurs normaux  
**Après:** Les spectateurs voient TOUS les joueurs et TOUS les pièges (mode admin/observateur)

---

## 🔧 Modifications Techniques

### 1. LiveGame.tsx

#### Filtrage des spectateurs dans mapPlayers
```typescript
const mapPlayers = useMemo(() => {
  const regularPlayers = players
    .filter((p) => p.latitude && p.longitude)
    .filter((p) => {
      // ✅ SPECTATEURS: Ne pas afficher les spectateurs sur la carte
      if (p.role === "spectator") {
        return false;
      }
      
      // ... reste de la logique
    });
  // ...
}, [players, currentPlayer?.id, isHunter, activeEffects, geo.heading]);
```

**Impact:** Les spectateurs n'apparaissent plus sur la carte

#### Activation du mode admin pour les spectateurs
```typescript
<CyberpunkMap
  players={mapPlayers}
  traps={isSpectator ? mapTraps : isPrey ? mapTraps : []}  // ✅ Spectateurs voient tous les pièges
  currentPosition={currentPosition}
  onMapClick={handleMapClick}
  showAllPlayers={isSpectator}  // ✅ Mode admin activé pour spectateurs
  currentPlayerRole={currentPlayer?.role as "hunter" | "prey" | "spectator"}
/>
```

**Impact:** 
- Les spectateurs voient TOUS les pièges (comme les proies)
- `showAllPlayers={true}` pour les spectateurs → pas de filtrage

### 2. CyberpunkMap.tsx

#### Logique d'affichage avec mode spectateur
```typescript
// ✅ MODE SPECTATEUR: Afficher tous les joueurs sans restriction
if (showAllPlayers && currentPlayerRole === "spectator") {
  // Les spectateurs voient TOUT (mode admin)
  // Pas de filtrage, continuer normalement
} else if (!showAllPlayers && currentPlayerRole) {
  // Mode jeu normal (chasseur/proie)
  // Restrictions de vision habituelles
  if (currentPlayerRole === "prey" && !player.isCurrentPlayer) {
    // Proie ne voit chasseur que si < 100m
  }
  if (currentPlayerRole === "hunter" && player.role === "prey") {
    // Chasseur voit proie (sauf si invisible)
  }
}
```

**Impact:** Les spectateurs contournent toutes les restrictions de vision

---

## 📊 Comportements par Rôle

### 👁️ Spectateur (Mode Observateur)
**Visibilité:**
- ✅ Voit TOUS les chasseurs (avec flèches de direction)
- ✅ Voit TOUTES les proies (avec flèches de direction)
- ✅ Voit TOUS les pièges (avec zones d'effet)
- ✅ Voit tous les joueurs en attente
- ✅ Voit les leurres/decoys

**Restrictions:**
- ❌ N'apparaît PAS sur la carte
- ❌ Ne peut PAS placer de pièges
- ❌ Ne peut PAS interagir avec le jeu
- ❌ Lecture seule complète

**Cas d'Usage:**
- Streamers qui veulent montrer toute la partie
- Administrateurs qui surveillent le jeu
- Joueurs éliminés qui continuent à regarder
- Mode "spectateur caméra libre"

---

### 🎯 Chasseur
**Visibilité:**
- ✅ Voit TOUTES les proies (sauf si invisibles via piège)
- ✅ Voit sa propre position
- ❌ Ne voit PAS les pièges
- ❌ Ne voit PAS les autres chasseurs
- ❌ Vision affectée par les pièges (radar_jam, fake_position, decoy)

---

### 👤 Proie
**Visibilité:**
- ✅ Voit les chasseurs UNIQUEMENT si < 100m
- ✅ Voit sa propre position
- ✅ Voit TOUS les pièges (les siens et ceux des autres proies)
- ❌ Ne voit PAS les autres proies
- ❌ Ne voit PAS les chasseurs distants (> 100m)

---

## ✅ Tests de Validation

### Test 1: Spectateur n'apparaît pas
- [ ] Créer une partie avec 1 chasseur, 1 proie, 1 spectateur
- [ ] Vérifier que le spectateur ne voit AUCUNE flèche pour lui-même
- [ ] Vérifier que ni le chasseur ni la proie ne voient le spectateur

### Test 2: Spectateur voit tout
- [ ] Le spectateur voit la flèche du chasseur
- [ ] Le spectateur voit la flèche de la proie
- [ ] Le spectateur voit tous les pièges posés
- [ ] Le spectateur voit les leurres/decoys

### Test 3: Vision normale non affectée
- [ ] Le chasseur voit toujours la proie
- [ ] La proie voit le chasseur si < 100m
- [ ] Les restrictions de vision normales fonctionnent

### Test 4: Interactions bloquées
- [ ] Le spectateur ne peut PAS placer de pièges
- [ ] Le bouton "DÉPLOYER PIÈGE" n'apparaît pas pour le spectateur
- [ ] Message "Spectateur - Lecture seule" affiché

---

## 🎮 Expérience Utilisateur

### Badge Spectateur
Le spectateur voit un badge permanent :
```
┌────────────────────────────────┐
│  👥 SPECTATEUR                 │
│  Lecture seule — visualisation │
│                                │
│  ┌──────────────────────────┐ │
│  │ SPECTATEUR — Lecture seule│ │
│  └──────────────────────────┘ │
└────────────────────────────────┘
```

### Indicateur visuel
- Couleur grise pour le badge (#9e9e9e)
- Icône Users (👥) au lieu de Crosshair/Eye
- Texte "Lecture seule — visualisation"
- Badge "SPECTATEUR — Lecture seule" en dessous

---

## 🔍 Cas Limites

### Cas 1: Spectateur rejoint en cours de partie
✅ **Comportement:** Voit immédiatement tous les joueurs et pièges

### Cas 2: Joueur devient spectateur (éliminé)
✅ **Comportement:** 
- Si `status = 'eliminated'` → peut devenir spectateur
- Voir tous les joueurs jusqu'à la fin de la partie
- Ne plus apparaître sur la carte

### Cas 3: Partie avec uniquement des spectateurs
✅ **Comportement:** Partie ne peut pas démarrer (besoin 1 chasseur + 1 proie min)

### Cas 4: Position GPS du spectateur
✅ **Comportement:**
- Le spectateur peut partager ou non sa position GPS
- Sa position n'est JAMAIS visible sur la carte
- Utile pour le spectateur de voir la carte centrée sur sa propre position

---

## 📝 Notes de Développement

### Pourquoi ne pas afficher les spectateurs ?
1. **Non-interférence:** Les spectateurs ne doivent pas gêner le jeu
2. **Immersion:** Les joueurs ne savent pas qu'ils sont observés
3. **Performance:** Moins de markers à afficher
4. **UX claire:** Spectateur = invisible = observateur pur

### Alternative considérée (rejetée)
❌ Afficher les spectateurs avec une icône spéciale  
**Raison du rejet:** Trop d'encombrement visuel, pas de valeur ajoutée

### Vision future
- [ ] Mode "caméra libre" pour spectateur (changer position vue)
- [ ] Spectateur peut suivre un joueur spécifique
- [ ] Replay avec contrôles temporels
- [ ] Multi-caméras (vue divisée)

---

## 🚀 Déploiement

### Checklist
- [x] Modifier `LiveGame.tsx` - Filtrer spectateurs
- [x] Modifier `LiveGame.tsx` - Activer showAllPlayers
- [x] Modifier `CyberpunkMap.tsx` - Logique mode spectateur
- [ ] Tester avec 3 joueurs (chasseur + proie + spectateur)
- [ ] Vérifier que spectateur voit tout
- [ ] Vérifier que spectateur est invisible
- [ ] Documenter dans README

### Compatibilité
✅ Aucun changement de base de données requis  
✅ Aucun changement de types requis  
✅ Rétrocompatible avec parties existantes

---

**Fin du Document**
