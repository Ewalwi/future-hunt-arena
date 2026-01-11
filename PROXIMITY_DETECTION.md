# 🎯 Système de Détection de Proximité - Proie

## 📋 Vue d'ensemble

La proie peut maintenant détecter le chasseur **uniquement s'il est à moins de 20 mètres**. Cela crée un système d'alerte de proximité qui ajoute de la tension au gameplay.

## 🎮 Fonctionnement

### Chasseur (inchangé)
- ✅ Voit toujours la proie (distance illimitée)
- ✅ Boussole précise avec direction et distance
- ✅ Radar avec point rouge indiquant la proie
- ✅ Informations complètes dans le dashboard

### Proie (nouveau système)
**Zone de sécurité (> 20m du chasseur):**
- ✅ Aucune information sur le chasseur
- ✅ Radar vide
- ✅ Pas de boussole
- ✅ Peut se déplacer en toute discrétion

**Zone de danger (≤ 20m du chasseur):**
- ⚠️ **Notification d'alerte** : "⚠️ DANGER PROCHE - Un chasseur est détecté à proximité !"
- 📳 **Vibration** (si supportée) : 3 impulsions (200ms, 100ms, 200ms)
- 📡 **Radar** : Affiche un point rouge (chasseur détecté)
- ⚠️ **Alerte visuelle** : Badge "⚠️ DANGER ~15m" (distance approximative)
- ❌ **PAS de direction précise** : La proie sait qu'un danger est proche mais pas exactement où

## 🔧 Implémentation technique

### 1. Calcul de la cible avec détection de proximité

**Fichier:** `src/components/LiveGame.tsx`

```typescript
const targetPlayer = useMemo(
  () =>
    players.find((p) => {
      // Chasseur : traque la proie (toujours)
      if (currentPlayer?.role === "hunter") {
        return p.role === "prey" && p.status === "alive";
      }
      // Proie : détecte le chasseur UNIQUEMENT s'il est proche (<20m)
      if (currentPlayer?.role === "prey") {
        if (p.role === "hunter" && p.status === "alive" && p.latitude && p.longitude && geo.latitude && geo.longitude) {
          const distance = calculateDistance(
            geo.latitude,
            geo.longitude,
            p.latitude,
            p.longitude
          );
          return distance <= 20; // Seuil de détection
        }
      }
      return false;
    }),
  [players, currentPlayer, geo.latitude, geo.longitude]
);
```

### 2. Notification et vibration

```typescript
const prevTargetPlayerRef = useRef<Player | undefined>();
useEffect(() => {
  if (isPrey && targetPlayer && !prevTargetPlayerRef.current) {
    // Le chasseur vient d'entrer dans la zone de détection
    addNotification(
      "danger",
      "⚠️ DANGER PROCHE",
      "Un chasseur est détecté à proximité !"
    );
    
    // Vibration mobile
    if ('vibrate' in navigator) {
      navigator.vibrate([200, 100, 200]);
    }
  }
  prevTargetPlayerRef.current = targetPlayer;
}, [targetPlayer, isPrey, addNotification]);
```

### 3. Affichage différencié dans GameDashboard

**Pour le chasseur:**
```typescript
{
  name: targetPlayer.player_name,  // Nom de la proie
  distance: targetInfo.distance,   // Distance précise
  direction: targetInfo.bearing    // Direction exacte
}
```

**Pour la proie:**
```typescript
{
  name: "CHASSEUR",                // Générique
  distance: targetInfo?.distance || 0,  // Distance approximative
  direction: 0                     // 0 = pas de direction
}
```

### 4. Interface visuelle (GameDashboard.tsx)

**Chasseur (direction != 0):**
- Boussole avec flèche pointant vers la cible
- Distance exacte + direction cardinale (N, NE, E, etc.)

**Proie (direction == 0):**
- Badge d'alerte rouge pulsant : "⚠️ DANGER"
- Distance approximative : "~15m"
- Pas de flèche directionnelle

## 📊 Comparaison avant/après

### Avant
```
PROIE à 15m du CHASSEUR:
- ❌ Voyait le chasseur
- ❌ Boussole précise
- ❌ Direction exacte
→ Trop facile pour la proie
```

### Après
```
PROIE à 15m du CHASSEUR:
- ⚠️ Alerte "DANGER PROCHE"
- 📳 Vibration
- 📡 Point rouge dans radar (sans direction)
- ⚠️ Badge "~15m" (approximatif)
- ❌ PAS de direction exacte
→ Tension et incertitude !
```

## 🎯 Équilibre Gameplay

### Avantages pour la proie
- ✅ Alerte précoce (20m = temps de réagir)
- ✅ Peut fuir avant d'être trop proche
- ✅ Vibration sur mobile pour alerte tactile

### Désavantages pour la proie
- ❌ Pas de direction précise (ne sait pas où fuir exactement)
- ❌ Détection tardive (20m seulement)
- ❌ Stress et incertitude

### Avantages pour le chasseur
- ✅ La proie ne peut pas le traquer de loin
- ✅ Effet de surprise maintenu
- ✅ Vision complète permanente

## 🔢 Paramètres ajustables

### Seuil de détection
Actuellement: **20 mètres**

Pour modifier:
```typescript
return distance <= 20; // Changer cette valeur
```

**Suggestions:**
- 15m = Plus difficile (alerte très tardive)
- 25m = Plus facile (plus de temps pour réagir)
- 30m = Beaucoup plus facile

### Vibration
Pattern actuel: `[200, 100, 200]` (vibration-pause-vibration)

Pour modifier:
```typescript
navigator.vibrate([200, 100, 200]); // Modifier le pattern
```

## 📱 Support mobile

- ✅ Vibration fonctionne sur Android
- ⚠️ Vibration limitée/désactivée sur iOS (restriction Apple)
- ✅ Notifications visuelles fonctionnent partout

## 🧪 Tests recommandés

1. **Test basique**
   - Chasseur et proie commencent à 50m
   - Chasseur s'approche lentement
   - À 20m: proie reçoit notification + vibration ✅

2. **Test radar**
   - Proie seule: radar vide ✅
   - Chasseur à 25m: radar vide ✅
   - Chasseur à 15m: point rouge dans radar ✅

3. **Test sortie de zone**
   - Chasseur à 15m: alerte active
   - Chasseur s'éloigne à 25m: alerte disparaît ✅
   - Chasseur revient à 18m: nouvelle alerte ✅

4. **Test multi-chasseurs**
   - 2 chasseurs, 1 proie
   - Vérifier que la détection fonctionne pour le chasseur le plus proche

## 💡 Améliorations futures possibles

1. **Intensité graduelle**
   - < 20m: ⚠️ Alerte jaune
   - < 10m: 🚨 Alerte rouge
   - < 5m: 💀 Alerte critique

2. **Son d'alerte**
   - Bip discret à 20m
   - Bip plus fort à 10m
   - Heartbeat à 5m

3. **Cooldown de notification**
   - Éviter spam si chasseur oscille autour de 20m
   - Maximum 1 notification par 10 secondes

4. **Pièges de détection**
   - La proie peut placer des "sonars" qui alertent à 50m
   - Consommable limité

## ✨ Conclusion

Le système de détection de proximité ajoute:
- ✅ Tension et suspense
- ✅ Équilibre chasseur/proie
- ✅ Feedback tactile (vibration)
- ✅ Information sans donner trop d'avantage

**La proie a une chance de détecter le danger, mais doit rester vigilante !**
