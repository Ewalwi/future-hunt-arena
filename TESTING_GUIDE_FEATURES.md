# 🧪 Guide de Test - Nouvelles Fonctionnalités

## 🎯 Tests Rapides (5 min)

### Test 1: Responsive Traps Mobile ✅
**Temps**: 1 min

```bash
1. Ouvrir sur mobile (ou DevTools mobile mode)
2. Créer une partie en tant que Proie
3. Démarrer la partie
4. Cliquer sur "DÉPLOYER PIÈGE" (bouton en bas à droite)
```

**✓ Attendu**:
- Bouton visible et cliquable (z-index 30)
- Sheet s'ouvre occupant 75% de l'écran
- Liste des pièges visible et scrollable
- Bouton "Utiliser ma position" avec icône GPS
- Bouton "Annuler" ferme le Sheet

**✗ Échec si**:
- Bouton caché sous la carte
- Sheet trop petit ou trop grand
- Scroll ne fonctionne pas

---

### Test 2: Auto-Rejoin Basique ✅
**Temps**: 2 min

```bash
1. Créer une partie (code: XXXXX)
2. Ouvrir Console DevTools
3. Recharger la page (F5)
```

**✓ Attendu dans Console**:
```
🔄 Attempting auto-rejoin to game: XXXXX
📦 Found saved session: XXXXX (Xs ago)
✅ Auto-rejoined successfully!
💾 Game session saved: XXXXX
```

**✓ Attendu dans UI**:
- Retour direct dans le lobby
- Nom du joueur conservé
- Code partie affiché

**✗ Échec si**:
- Retour au menu principal
- Demande de rejoindre manuellement
- Erreur dans console

---

### Test 3: Auto-Rejoin Partie en Cours ✅
**Temps**: 2 min

```bash
1. Créer partie à 2 joueurs
2. Démarrer la partie
3. Observer le timer qui compte
4. Recharger la page (F5)
```

**✓ Attendu**:
- Auto-rejoin dans la partie EN COURS
- Timer continue où il était
- GPS se réactive automatiquement
- Rôle conservé (Hunter/Prey)

**Console**:
```
🔄 Attempting auto-rejoin to game: XXXXX
✅ Auto-rejoined successfully!
🔌 Setting up realtime for game: ...
⏰ Starting timer subscription
```

**✗ Échec si**:
- Retour au lobby
- Timer reset à 00:00:00
- Rôle perdu

---

## 🛡️ Tests Anti-Cheat (10 min)

### Test 1: Mouvement Normal ✅
**Temps**: 2 min

```bash
1. Démarrer une partie
2. Marcher normalement avec le téléphone
3. Observer console
```

**✓ Attendu**:
```
📍 Position updated: 48.xxxx, 2.xxxx (accuracy: 15m)
```
- Aucun warning
- Aucune élimination
- Position se met à jour normalement

---

### Test 2: Vitesse Impossible (Mode Dev) ✅
**Temps**: 3 min

**Setup**: Modifier temporairement `MAX_SPEED_MPS` à 5 pour tester

```typescript
// Dans antiCheatService.ts
const MAX_SPEED_MPS = 5; // Temporaire pour test
```

```bash
1. Démarrer partie
2. Se déplacer en voiture/vélo rapidement (>20 km/h)
3. Observer console
```

**✓ Attendu**:
```
🚨 Critical cheat detected: Impossible movement speed detected
👋 Player XXX eliminated. Reason: Impossible movement speed detected
```

**UI**:
- Écran de défaite
- Message d'élimination

**Database** (vérifier dans Supabase):
```sql
SELECT * FROM game_events WHERE event_type = 'cheat_detected';
```

**⚠️ NE PAS OUBLIER**: Remettre `MAX_SPEED_MPS = 50` après test

---

### Test 3: Précision GPS Suspecte ✅
**Temps**: 2 min

**Via Console Dev** (simuler position parfaite):

```javascript
// Dans DevTools Console
// Simuler position trop précise
navigator.geolocation.getCurrentPosition = (success) => {
  success({
    coords: {
      latitude: 48.8566,
      longitude: 2.3522,
      accuracy: 0.5, // <1m = suspect
      heading: null,
      speed: null
    },
    timestamp: Date.now()
  });
};
```

**✓ Attendu**:
```
🚨 Critical cheat detected: GPS accuracy too perfect (likely spoofed)
```

---

### Test 4: GPS Permission Refusée ✅
**Temps**: 1 min

```bash
1. Dans navigateur: Settings → Site Settings
2. Bloquer la géolocalisation pour le site
3. Recharger et rejoindre partie
4. Démarrer partie
```

**✓ Attendu**:
```
🚨 Critical cheat detected: GPS permission denied
👋 Player eliminated
```

---

### Test 5: Téléportation ✅
**Temps**: 2 min

**Via Extension GPS Spoofer** (Chrome):

```bash
1. Installer "Manual Geolocation" extension
2. Démarrer partie
3. Position A: 48.8566, 2.3522
4. Attendre 1 seconde
5. Position B: 48.8600, 2.3600 (~500m)
```

**✓ Attendu**:
```
🚨 Critical cheat detected: Teleportation detected
Details: { distance: '537.42m', time: '1.00s' }
```

---

## 💾 Tests Persistance Avancés (15 min)

### Test 1: Heartbeat ✅
**Temps**: 3 min

```bash
1. Créer partie
2. Console DevTools → Application → Local Storage
3. Observer "manhunt_game_session"
4. Noter "lastActiveAt" timestamp
5. Attendre 30 secondes
6. Recharger localStorage
```

**✓ Attendu**:
- `lastActiveAt` mis à jour automatiquement
- Intervalle ~30 secondes

---

### Test 2: Expiration Session ✅
**Temps**: 2 min (ou mock du temps)

**Mock l'expiration**:

```javascript
// Dans Console DevTools
const session = JSON.parse(localStorage.getItem('manhunt_game_session'));
session.lastActiveAt = Date.now() - (25 * 60 * 60 * 1000); // 25h ago
localStorage.setItem('manhunt_game_session', JSON.stringify(session));

// Recharger la page
location.reload();
```

**✓ Attendu**:
```
⏰ Game session expired
🗑️ Game session cleared
```
- Pas d'auto-rejoin
- Session supprimée de localStorage

---

### Test 3: Session Cleanup au Leave ✅
**Temps**: 1 min

```bash
1. Rejoindre partie
2. Vérifier localStorage contient session
3. Cliquer "QUITTER"
4. Vérifier localStorage
```

**✓ Attendu**:
- localStorage: `manhunt_game_session` supprimée
- Console: `🗑️ Game session cleared`

---

### Test 4: Update Status/Role ✅
**Temps**: 2 min

```bash
1. Créer partie (status: lobby)
2. Vérifier localStorage: gameStatus = "lobby"
3. Changer rôle en Hunter
4. Vérifier localStorage: role = "hunter"
5. Démarrer partie
6. Vérifier localStorage: gameStatus = "playing"
```

**✓ Attendu**:
- Chaque changement reflété dans localStorage
- Console logs confirmant updates

---

### Test 5: Multi-Tabs ✅
**Temps**: 2 min

```bash
1. Onglet A: Créer partie
2. Onglet B: Ouvrir même URL
```

**✓ Attendu**:
- Onglet B auto-rejoin même partie
- Les deux onglets synchronisés via Supabase Realtime
- Un seul heartbeat actif par onglet

**⚠️ Attention**: Deux heartbeats en parallèle = normal (un par onglet)

---

### Test 6: Fermeture/Réouverture Longue ✅
**Temps**: 3 min

```bash
1. Créer partie
2. Noter le code partie
3. Fermer TOUS les onglets du site
4. Attendre 5 minutes
5. Rouvrir le site
```

**✓ Attendu**:
- Auto-rejoin réussit
- Partie toujours active (si <24h)
- Heartbeat redémarre

---

## 🔬 Tests Edge Cases

### Edge 1: Partie Supprimée
```bash
1. Créer partie
2. localStorage conserve session
3. Dans Supabase: Supprimer manuellement la game
4. Recharger page
```

**✓ Attendu**:
```
🚫 Game no longer exists
🗑️ Game session cleared
```

---

### Edge 2: Joueur Kick
```bash
1. Rejoindre partie
2. localStorage conserve session
3. Hôte kick le joueur (supprime player)
4. Recharger page
```

**✓ Attendu**:
```
🚫 Player no longer exists
🗑️ Game session cleared
```

---

### Edge 3: GPS Timeout puis Recovery
```bash
1. Partie en cours
2. Entrer dans un tunnel (GPS perdu)
3. Sortir du tunnel (GPS revient)
```

**✓ Attendu**:
- Warning au lieu d'élimination
- Position reprend quand GPS revient
- Pas de faux positif "téléportation"

---

## 📊 Checklist Finale

| Feature | Test | Status |
|---------|------|--------|
| Traps Mobile UI | Sheet visible et fonctionnel | ☐ |
| Auto-Rejoin Basique | Rechargement page | ☐ |
| Auto-Rejoin Playing | Partie en cours | ☐ |
| Heartbeat | Mise à jour lastActiveAt | ☐ |
| Session Expiry | Cleanup après 24h | ☐ |
| Status Update | lobby → playing → finished | ☐ |
| Role Update | waiting → hunter/prey | ☐ |
| Anti-Cheat: Vitesse | Élimination si >50 m/s | ☐ |
| Anti-Cheat: Téléport | Élimination si >500m/2s | ☐ |
| Anti-Cheat: Précision | Warning si <1m ou >5km | ☐ |
| Anti-Cheat: Permission | Élimination si GPS denied | ☐ |
| Cheat Reporting | Events dans database | ☐ |

**Seuil de validation**: 11/12 tests passent (91%)

---

## 🐛 Si Problèmes

### Auto-Rejoin Ne Fonctionne Pas

**Debug**:
```javascript
// Console
console.log(localStorage.getItem('manhunt_game_session'));
// Doit retourner un objet JSON
```

**Solutions**:
1. Vérifier que `saveGameSession` est appelé
2. Vérifier que `useEffect` auto-rejoin se déclenche
3. Vérifier les logs console pour errors

### Anti-Cheat Trop Strict

**Ajuster seuils**:
```typescript
// antiCheatService.ts
const MAX_SPEED_MPS = 100; // Plus permissif
const MAX_TELEPORT_DISTANCE = 1000; // Plus permissif
const SPEED_SPIKE_MULTIPLIER = 10; // Plus tolérant
```

### Heartbeat Consomme Trop

**Réduire fréquence**:
```typescript
// Dans useMultiplayer.ts
startSessionHeartbeat(60000); // 60s au lieu de 30s
```

---

## ✅ Validation Finale

Une fois tous les tests passés:

```bash
git add .
git commit -m "feat: add persistence, anti-cheat, and mobile trap UI

- Implement auto-rejoin with localStorage persistence
- Add comprehensive anti-cheat system
- Fix mobile trap selector UI (Sheet bottom drawer)
- Add session heartbeat (30s interval)
- Add cheat detection and reporting
- Update session on status/role changes

Features:
- Auto-rejoin after page reload or app close
- Detect GPS spoofing, impossible speeds, teleportation
- Mobile-optimized trap selector with 75vh Sheet
- 24h session expiry with cleanup
- Page Visibility API for accurate heartbeat

Tests: All manual tests passing"
```

🚀 **Prêt pour production!**
