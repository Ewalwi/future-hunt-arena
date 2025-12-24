# 🎮 IRL Manhunt - Refonte Backend Complète

## ✅ Modifications effectuées

### 📁 Structure des fichiers

```
irl-manhunt/
├── src/
│   ├── services/                      # NOUVEAU - Services backend
│   │   ├── gameTimerService.ts       # Gestion timer serveur
│   │   ├── gpsService.ts             # Gestion GPS optimisée
│   │   ├── realtimeSyncService.ts    # Synchronisation temps réel
│   │   └── index.ts                  # Export centralisé
│   │
│   ├── hooks/
│   │   ├── useMultiplayer.ts         # REFACTORISÉ - Utilise les nouveaux services
│   │   └── useGeolocation.ts         # REFACTORISÉ - Optimisé batterie
│   │
│   └── integrations/supabase/
│       └── types.ts                   # MODIFIÉ - Types mis à jour
│
├── supabase/
│   └── migrations/
│       └── 20250101000000_complete_backend_refactor.sql  # NOUVEAU
│
├── BACKEND_DOCUMENTATION.md           # NOUVEAU - Doc complète
├── SQL_COMMANDS.md                    # NOUVEAU - Commandes SQL
└── README.md                          # À mettre à jour

```

## 🗄️ Base de données

### Tables créées/modifiées

#### ✅ `games`
- Ajout de `updated_at` avec trigger automatique
- Index optimisés pour les requêtes fréquentes
- Trigger pour auto-complétion des parties

#### ✅ `game_players`  
- Ajout de `position_accuracy`, `heading`, `speed`
- Ajout de `updated_at` avec trigger automatique
- Index géospatiaux pour requêtes de proximité
- Contrainte `UNIQUE(game_id, session_id)`

#### ✅ `traps`
- Ajout de `updated_at` avec trigger automatique
- Trigger pour expiration automatique
- Index sur position et statut actif

#### ✅ `game_events`
- Inchangé mais réindexé pour performance

### Fonctions PostgreSQL créées

1. **`generate_game_code()`**
   - Génère un code unique de 6 caractères
   - Vérifie l'unicité automatiquement

2. **`calculate_distance(lat1, lon1, lat2, lon2)`**
   - Calcule la distance Haversine en mètres
   - Utilisable dans les requêtes SQL

3. **`check_game_timeout()`**
   - Vérifie et termine les parties expirées
   - À exécuter via pg_cron toutes les 10s

4. **`check_trap_triggers()`**
   - Détecte les pièges déclenchés
   - À exécuter via pg_cron toutes les 5s

### Triggers créés

1. **`trigger_update_trap_status`**
   - Désactive automatiquement les pièges expirés

2. **`update_games_updated_at`**
   - Met à jour `updated_at` sur modification

3. **`update_players_updated_at`**
   - Met à jour `updated_at` sur modification

4. **`update_traps_updated_at`**
   - Met à jour `updated_at` sur modification

## 🚀 Nouveaux services

### 1. `gameTimerService.ts`

**Fonctionnalités :**
- ⏰ Timer serveur fiable avec `ends_at` timestamp
- 🔄 Synchronisation automatique avec tous les clients
- ✅ Détection et finalisation auto des parties expirées
- 📊 État du timer en temps réel

**API principale :**
```typescript
startGameTimer(gameId, durationMinutes)
calculateRemainingTime(endsAt)
getTimerState(gameId, endsAt)
subscribeToGameTimer(gameId, onUpdate, onFinish)
formatTimeRemaining(seconds)
```

### 2. `gpsService.ts`

**Fonctionnalités :**
- 📍 Mise à jour GPS avec throttling (3s par défaut)
- 🔋 Options GPS adaptatives selon l'état du jeu
- 🎯 Détection automatique de capture par proximité
- 💣 Détection automatique de déclenchement de pièges
- 📐 Calculs géospatiaux (distance, bearing, direction)

**API principale :**
```typescript
updatePlayerPosition(playerId, position, forceUpdate?)
checkProximityCapture(gameId, hunterId, position, radius?)
checkTrapTriggers(playerId, position)
calculateDistance(lat1, lon1, lat2, lon2)
calculateBearing(lat1, lon1, lat2, lon2)
getGPSOptions(isGameActive, batteryLevel?)
```

### 3. `realtimeSyncService.ts`

**Fonctionnalités :**
- 🔌 Gestion centralisée des subscriptions Realtime
- 📡 Callbacks structurés pour tous les événements
- 📦 Récupération de l'état initial
- ⚡ Optimistic updates avec rollback automatique
- 👥 Tracking de présence des joueurs

**API principale :**
```typescript
subscribeToGame(gameId, callbacks)
unsubscribeFromGame(channel)
getInitialGameState(gameId)
optimisticUpdate(localFn, serverFn, rollbackFn?)
trackPlayerPresence(gameId, playerId, playerName)
```

## 🎣 Hooks refactorisés

### `useMultiplayer()`

**Améliorations :**
- ✅ Utilise les nouveaux services backend
- ✅ Timer intégré avec `timerState`
- ✅ Détection auto de capture
- ✅ Meilleure gestion d'erreurs
- ✅ Optimistic updates
- ✅ Cleanup automatique des subscriptions

**Nouvelles propriétés :**
```typescript
{
  timerState: TimerState | null  // État du timer en temps réel
  // ... autres propriétés existantes
}
```

### `useGeolocation()`

**Améliorations :**
- ✅ Options GPS adaptatives selon l'état du jeu
- ✅ Meilleure gestion des permissions
- ✅ Fonction `getCurrentPosition()` pour position unique
- ✅ Fonction `isGPSAvailable()` pour vérifier le support
- ✅ Paramètre `isGameActive` pour optimiser la batterie

**Nouvelles propriétés :**
```typescript
{
  getCurrentPosition(): Promise<Position | null>
  isGPSAvailable(): boolean
  permissionState: PermissionState
}
```

## 📋 Commandes SQL à exécuter

### 1. Migration principale

Exécuter dans Supabase SQL Editor :
```sql
-- Contenu de supabase/migrations/20250101000000_complete_backend_refactor.sql
```

### 2. Activer pg_cron (Recommandé)

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule('check-game-timeouts', '*/10 * * * * *', 'SELECT check_game_timeout();');
SELECT cron.schedule('check-trap-triggers', '*/5 * * * * *', 'SELECT check_trap_triggers();');
SELECT cron.schedule('expire-old-traps', '0 * * * *', 'UPDATE traps SET is_active = false WHERE expires_at <= NOW() AND is_active = true;');
```

### 3. Activer Realtime

Dans le dashboard Supabase > Database > Replication :
- ✅ `games`
- ✅ `game_players`
- ✅ `traps`
- ✅ `game_events`

## 🔧 Utilisation

### Exemple : Créer et démarrer une partie

```typescript
import { useMultiplayer } from '@/hooks/useMultiplayer';

function GameComponent() {
  const { 
    game, 
    players, 
    timerState,
    createGame, 
    startGame 
  } = useMultiplayer();

  const handleCreate = async () => {
    const code = await createGame('Mon pseudo');
    console.log('Code:', code);
  };

  const handleStart = async () => {
    await startGame({
      gameDuration: 30,      // 30 minutes
      hunterVisionRadius: 100 // 100 mètres
    });
  };

  return (
    <div>
      <button onClick={handleCreate}>Créer partie</button>
      <button onClick={handleStart}>Démarrer</button>
      
      {timerState && (
        <div>Temps restant : {timerState.remainingSeconds}s</div>
      )}
    </div>
  );
}
```

### Exemple : Tracking GPS

```typescript
import { useGeolocation } from '@/hooks/useGeolocation';
import { useMultiplayer } from '@/hooks/useMultiplayer';

function LiveGame() {
  const { updatePosition } = useMultiplayer();
  const geo = useGeolocation(true, true); // high accuracy, game active

  useEffect(() => {
    if (!geo.isTracking) {
      geo.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (geo.latitude && geo.longitude) {
      updatePosition(geo.latitude, geo.longitude, geo.accuracy || 0);
    }
  }, [geo.latitude, geo.longitude]);

  return (
    <div>
      GPS: {geo.isTracking ? '✅' : '❌'}
      Précision: {geo.accuracy?.toFixed(1)}m
    </div>
  );
}
```

## 🎯 Fonctionnalités clés

### ✅ Timer serveur
- Timestamp `ends_at` côté serveur
- Synchronisation automatique tous les clients
- Finalisation automatique à expiration
- Protection contre la triche

### ✅ GPS optimisé
- Throttling des updates (3s)
- Options adaptatives selon état du jeu
- Détection auto des captures (< 5m)
- Détection auto des pièges

### ✅ Synchronisation temps réel
- Subscriptions Realtime structurées
- État initial récupéré au join
- Callbacks pour tous les événements
- Cleanup automatique

### ✅ Performance
- Index optimisés sur toutes les tables
- Requêtes géospatiales rapides
- Throttling des mises à jour
- Caching intelligent

## 🐛 Debugging

### Logs avec emojis

Tous les services utilisent des emojis pour faciliter le debugging :
- 🎮 Actions de jeu
- 📍 Mises à jour GPS
- 🔌 Connexions Realtime
- ⏰ Mises à jour timer
- ✅ Succès
- ❌ Erreurs

### Vérifier l'état de la base

```sql
-- Parties actives
SELECT * FROM games WHERE status = 'playing';

-- Joueurs en vie
SELECT * FROM game_players WHERE status = 'alive';

-- Pièges actifs
SELECT * FROM traps WHERE is_active = true;

-- Événements récents
SELECT * FROM game_events ORDER BY created_at DESC LIMIT 10;
```

## 📚 Documentation

- **`BACKEND_DOCUMENTATION.md`** : Documentation technique complète
- **`SQL_COMMANDS.md`** : Toutes les commandes SQL avec exemples
- **Code source** : Commentaires détaillés dans tous les fichiers

## ⚡ Optimisations

### Batterie
- GPS adaptatif selon l'état du jeu
- Throttling des updates position
- Options `maximumAge` optimisées

### Réseau
- Throttling des requêtes (3s)
- Optimistic updates
- Requêtes groupées quand possible

### Performance
- Index sur tous les champs fréquents
- Requêtes géospatiales optimisées
- Cleanup automatique des anciennes données

## 🔒 Sécurité

### Row Level Security (RLS)
- Policies définies pour toutes les tables
- Par défaut : accès public (à affiner selon besoins)
- Possibilité de restreindre par session_id

### Validation
- Checks SQL sur les enums
- Contraintes d'unicité
- Foreign keys avec CASCADE

## 🚀 Prochaines étapes

1. **Exécuter les commandes SQL** (voir `SQL_COMMANDS.md`)
2. **Redémarrer le serveur dev** : `npm run dev`
3. **Tester** :
   - Création de partie
   - Join de partie
   - Démarrage de partie
   - Tracking GPS
   - Placement de pièges
   - Capture de proie
4. **Monitorer** les logs dans la console
5. **Vérifier** les données dans Supabase

## ✅ Checklist de validation

- [ ] Migration SQL exécutée
- [ ] pg_cron activé et configuré
- [ ] Realtime activé pour les 4 tables
- [ ] Fonctions PostgreSQL créées
- [ ] Index créés
- [ ] Frontend redémarré
- [ ] Test création de partie OK
- [ ] Test join partie OK
- [ ] Test démarrage partie OK
- [ ] Test GPS tracking OK
- [ ] Test timer OK
- [ ] Test capture OK
- [ ] Test pièges OK

## 🆘 Support

En cas de problème :
1. Vérifier les logs navigateur (F12)
2. Vérifier les logs Supabase (Dashboard > Logs)
3. Vérifier que pg_cron est actif
4. Vérifier que Realtime est activé
5. Consulter `BACKEND_DOCUMENTATION.md`
6. Consulter `SQL_COMMANDS.md` section Troubleshooting

## 🎉 Résultat attendu

Après cette refonte :
- ✅ Timer fiable et synchronisé
- ✅ GPS optimisé et performant
- ✅ Synchronisation temps réel robuste
- ✅ Détections automatiques fonctionnelles
- ✅ Code maintenable et documenté
- ✅ Performance améliorée
- ✅ Meilleure gestion d'erreurs

## 📝 Notes importantes

- **pg_cron** : Nécessite un plan Supabase avec cette extension (pas dispo sur Free tier)
- **Realtime** : Limité à 200 connexions simultanées sur Free tier
- **Storage** : Les anciennes parties doivent être nettoyées régulièrement
- **Testing** : Testez avec au moins 2 devices réels pour le GPS

---

**Version** : 1.0.0  
**Date** : 2025-01-01  
**Auteur** : Backend Refactor Team
