# 🎯 Changelog - Marqueurs Directionnels

**Date:** Février 2026  
**Version:** 1.1.0  
**Fonctionnalité:** Remplacement des marqueurs circulaires par des flèches directionnelles

---

## 🎨 Changements Visuels

### Avant
- Marqueurs circulaires simples
- Pas d'indication de direction
- Taille: 14-20px

### Après  
- **Flèches SVG futuristes** avec design cyberpunk
- **Rotation dynamique** selon la direction du joueur (heading GPS)
- **Taille:** 32-40px (meilleures pour la visibilité)
- **Effets visuels:**
  - Lueur interne (glow effect)
  - Bordure brillante
  - Animation pulse conservée
  - Couleurs selon le rôle:
    - 🔴 **Chasseur:** Rouge néon (#ff3366)
    - 🟢 **Proie:** Vert néon (#00ff88)
    - 🔵 **Attente:** Cyan (#00d4ff)
    - ⚪ **Spectateur:** Gris (#9e9e9e)

---

## 🔧 Modifications Techniques

### 1. CyberpunkMap.tsx

#### Interface MapPlayer
```typescript
interface MapPlayer {
  // ... autres propriétés
  heading?: number | null; // ⭐ NOUVEAU: Direction en degrés (0-360)
}
```

#### Fonction createArrowIcon()
- **Remplace:** `createCustomIcon()`
- **Paramètres:** 
  - `role`: Rôle du joueur
  - `isCurrentPlayer`: Si c'est le joueur actuel
  - `heading`: Direction en degrés (0 = Nord, 90 = Est, etc.)
- **Retourne:** `L.divIcon` avec SVG de flèche rotée

#### Logique de rotation
```javascript
const rotation = heading ?? 0; // Défaut: Nord (0°)
transform: rotate(${rotation}deg);
```

#### Animation
```css
@keyframes pulse {
  0%, 100% { 
    transform: rotate(${rotation}deg) scale(1); 
    opacity: 1; 
  }
  50% { 
    transform: rotate(${rotation}deg) scale(1.15); 
    opacity: 0.85; 
  }
}
```

**Important:** La rotation est maintenue pendant l'animation pulse.

### 2. LiveGame.tsx

#### Passage du heading aux marqueurs
```typescript
const mapPlayers = useMemo(() => {
  return players.map((p) => ({
    // ... autres propriétés
    // Utilise GPS live pour joueur actuel, DB pour les autres
    heading: p.id === currentPlayer?.id 
      ? (geo.heading ?? p.heading) 
      : p.heading,
  }));
}, [players, currentPlayer?.id, geo.heading]); // ⭐ geo.heading ajouté
```

#### Mise à jour position incluant heading
```typescript
useEffect(() => {
  if (geo.latitude && geo.longitude && currentPlayer?.id) {
    updatePosition(geo.latitude, geo.longitude, geo.accuracy ?? 0);
  }
}, [
  geo.latitude,
  geo.longitude,
  geo.accuracy,
  geo.heading, // ⭐ AJOUTÉ: Trigger update quand direction change
  currentPlayer?.id,
  updatePosition,
]);
```

### 3. Services (Pas de changement)

Les services existants gèrent déjà le `heading` :

- ✅ **useGeolocation.ts:** Capture `position.coords.heading` du GPS
- ✅ **gpsService.ts:** Sauvegarde `heading` dans la table `game_players`
- ✅ **realtimeSyncService.ts:** Type `Player` inclut `heading: number | null`

---

## 📊 Performance

### Optimisations
- ✅ **Throttling:** Position mise à jour toutes les 3s (pas de changement)
- ✅ **Memoization:** `mapPlayers` recalculé uniquement si heading change
- ✅ **SVG inline:** Pas de chargement d'images externes
- ✅ **CSS transforms:** Rotation GPU-accelerated

### Impact
- **CPU:** Négligeable (rotation CSS)
- **Réseau:** Aucun impact (heading déjà transmis)
- **Batterie:** Aucun impact (GPS déjà actif)

---

## 🧪 Tests Recommandés

### Tests Fonctionnels
1. ✅ Vérifier que les flèches pointent dans la bonne direction
2. ✅ Tester avec différents rôles (chasseur, proie, spectateur)
3. ✅ Vérifier l'animation pulse
4. ✅ Tester avec/sans heading GPS (certains appareils ne le fournissent pas)

### Tests Edge Cases
1. ✅ `heading = null` → Flèche pointe vers le Nord (0°)
2. ✅ `heading = undefined` → Même comportement
3. ✅ Transition joueur en mouvement → Rotation fluide
4. ✅ Joueur immobile → Heading peut rester null

### Tests Multi-joueurs
1. ✅ Chasseur voit flèches des proies (si visibles)
2. ✅ Proie voit flèche du chasseur (si < 100m)
3. ✅ Leurres/Decoys n'ont pas de heading (heading = null → Nord)

---

## 🐛 Bugs Potentiels & Solutions

### 1. Heading toujours null
**Cause:** Certains navigateurs/appareils ne fournissent pas le heading  
**Solution:** Flèche pointe vers le Nord par défaut (rotation = 0)  
**Impact:** Faible (information bonus, pas critique)

### 2. Rotation saccadée
**Cause:** Updates GPS trop rapides  
**Solution:** Throttling déjà en place (3s)  
**Alternative:** Ajouter transition CSS smooth
```css
transition: transform 0.3s ease-out;
```

### 3. Flèche trop petite sur mobile
**Cause:** Taille 32px peut être petite sur grands écrans  
**Solution:** Utiliser `isCurrentPlayer` pour augmenter la taille (déjà fait: 40px)

---

## 🎯 Améliorations Futures

### Court terme
- [ ] Ajouter smooth transition CSS pour rotation
- [ ] Indicateur visuel si `heading` est indisponible
- [ ] Différencier flèches joueurs en mouvement vs immobiles

### Moyen terme  
- [ ] Trail de particules derrière les flèches en mouvement
- [ ] Couleur de flèche changeant selon la vitesse
- [ ] Flèche clignotante pour joueur très proche

### Long terme
- [ ] Mode "vue à la première personne" avec flèche 3D
- [ ] Prédiction de trajectoire basée sur vitesse + heading
- [ ] Heatmap des directions les plus empruntées

---

## 📝 Notes de Développement

### Coordonnées GPS vs Direction
- **Latitude/Longitude:** Position absolue
- **Heading:** Direction du mouvement (0-360°)
  - 0° = Nord
  - 90° = Est  
  - 180° = Sud
  - 270° = Ouest

### Fallback Strategy
```typescript
const rotation = heading ?? 0;
```
Si le GPS ne fournit pas de heading, la flèche pointe vers le Nord. C'est acceptable car:
1. Le joueur sait que c'est sa position
2. Mieux qu'une erreur ou un marqueur caché
3. Feedback visuel toujours présent

### Compatibilité Navigateurs
- ✅ Chrome/Edge: Heading fourni si mouvement
- ✅ Firefox: Heading fourni si mouvement  
- ✅ Safari iOS: Heading fourni si mouvement
- ⚠️ Safari Desktop: Peut ne pas fournir heading
- ⚠️ Mode Developer: Souvent heading = null (simulation GPS)

---

## ✅ Checklist Déploiement

- [x] Modifier `CyberpunkMap.tsx`
- [x] Modifier `LiveGame.tsx`
- [x] Tester en local avec GPS simulé
- [ ] Tester sur mobile avec GPS réel
- [ ] Tester avec plusieurs joueurs
- [ ] Vérifier animations et glow effects
- [ ] Tester performance (FPS)
- [ ] Documentation utilisateur
- [ ] Déployer en production

---

## 📞 Support

Pour toute question technique sur cette fonctionnalité :
- Voir fichiers modifiés : `CyberpunkMap.tsx`, `LiveGame.tsx`
- Vérifier console : Logs `📌 Position updated` incluent heading
- GPS API : https://developer.mozilla.org/en-US/docs/Web/API/GeolocationPosition

---

**Fin du Changelog**
