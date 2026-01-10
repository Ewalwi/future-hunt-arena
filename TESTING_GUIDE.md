# 🧪 Guide de Test Rapide - Corrections Mobile

## ✅ Tests Critiques (5 min)

### 1. Test GPS Mobile (2 min)
```bash
# Ouvrir sur mobile Chrome/Safari
# Ouvrir Console DevTools
```

**Ce qu'on cherche**:
- ✅ **1 seul** log "📍 Starting GPS tracking"
- ❌ **Pas de** "GPS tracking stopped" en boucle
- ✅ Position se met à jour toutes les 5-10 secondes

**Si ça échoue**: Le hook GPS a encore un problème

---

### 2. Test Timer Mobile (2 min)
```bash
# Mobile: Créer une partie → Démarrer
# Observer le timer compter: 29:59, 29:58, 29:57...
# Éteindre l'écran 30 secondes
# Rallumer l'écran
```

**Ce qu'on cherche**:
- ✅ Timer affiche ~29:30 (pas 30:00)
- ✅ Continue de compter après réveil
- ✅ Log "⏰ Starting timer subscription" dans console

**Si ça échoue**: La subscription timer ou visibility API ne fonctionne pas

---

### 3. Test Subscriptions (1 min)
```bash
# Console DevTools ouverte
# Créer une partie
```

**Ce qu'on cherche**:
- ✅ **1 seul** "🔌 Setting up realtime"
- ✅ **1 seul** "⏰ Starting timer subscription" (après démarrage)
- ❌ **Pas de** cleanup/setup en boucle

**Si ça échoue**: useMultiplayer a encore des dépendances instables

---

## 🔍 Logs à Surveiller

### Logs OK ✅
```
📍 Starting GPS tracking with options: {...}     ← 1 fois
🔌 Setting up realtime for game: xyz             ← 1 fois  
⏰ Starting timer subscription for game: xyz     ← 1 fois après start
👤 Player update: UPDATE                         ← Normal
📦 Fetched initial game state                    ← Normal
```

### Logs PROBLÉMATIQUES ❌
```
📍 Starting GPS tracking                         ← Répété 2+ fois
📍 GPS tracking stopped                          ← En boucle
🔌 Cleaning up realtime                          ← En boucle
🔌 Setting up realtime                           ← En boucle (juste après cleanup)
```

---

## 🐛 Debugging Si Problème Persiste

### GPS Recharge Encore
```bash
# Vérifier dans useGeolocation.ts:
grep -n "useState.*watchId" src/hooks/useGeolocation.ts
# Doit retourner: const watchIdRef = useRef<number | null>(null);
# PAS: const [watchId, setWatchId] = useState<number | null>(null);
```

### Timer Ne Compte Pas
```bash
# Vérifier console logs:
# Doit voir: "⏰ Starting timer subscription"
# Si absent: game.status n'est pas "playing"
```

### Subscriptions en Boucle
```bash
# Vérifier useMultiplayer.ts ligne ~720:
# Doit avoir: }, [game?.id]);
# PAS: }, [game?.id, sessionId, finishGame]);
```

---

## 📱 Test Complet Mobile (10 min)

### Scénario 1: Proie
1. Mobile: Créer partie
2. PC: Rejoindre partie
3. Mobile joueur = Proie
4. Démarrer la partie
5. Mobile: Placer un piège (ouvrir Sheet en bas)
6. Éteindre écran mobile 1 min
7. Rallumer: vérifier timer correct
8. PC attrape la proie

**Résultat**: Pas de crash, timer OK, piège fonctionne

---

### Scénario 2: Chasseur
1. Mobile: Créer partie  
2. PC: Rejoindre partie
3. Mobile joueur = Chasseur
4. Démarrer la partie
5. Observer radar/distance
6. Basculer entre apps sur mobile
7. Revenir: GPS toujours actif

**Résultat**: GPS ne se relance pas, position à jour

---

## 🎯 Critères de Succès

| Test | Temps | Critère |
|------|-------|---------|
| GPS stable | 2 min | Aucun rechargement visible |
| Timer compte | 2 min | Compte après écran éteint |
| Subscriptions | 1 min | Aucune boucle dans logs |
| Partie complète | 5 min | Du début à la fin sans crash |

**Seuil de validation**: 4/4 tests passent

---

## 🚨 Si Tout Échoue

### Vérifier les imports
```tsx
// LiveGame.tsx doit avoir:
import React from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useGeolocation } from "@/hooks/useGeolocation";
```

### Vérifier les refs
```tsx
// useMultiplayer.ts
const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
const timerUnsubscribeRef = useRef<(() => void) | null>(null);

// useGeolocation.ts  
const watchIdRef = useRef<number | null>(null);
const timeoutRetryCount = useRef(0);
```

### Vérifier Page Visibility
```tsx
// gameTimerService.ts doit avoir:
document.addEventListener('visibilitychange', handleVisibilityChange);
```

---

## ✅ Validation Finale

Une fois tous les tests passés:

```bash
# Commit et push
git add .
git commit -m "fix: stabilize GPS and timer on mobile

- Fix isMobile initialization to prevent re-renders
- Use refs for GPS watchId to avoid cleanup loops  
- Separate timer subscription effect
- Add Page Visibility API for mobile timer drift
- Remove unnecessary dashboard effect

Fixes #GPS_LOOP #TIMER_MOBILE"
git push
```

**Ready to ship!** 🚀
