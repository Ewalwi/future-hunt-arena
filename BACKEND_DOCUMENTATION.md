# Backend Multijoueur - Documentation Complète

## 📋 Vue d'ensemble

Le backend multijoueur du jeu IRL Manhunt a été entièrement refactorisé pour offrir :

- ✅ **Timer serveur fiable** avec synchronisation automatique
- ✅ **GPS optimisé** avec gestion intelligente de la batterie
- ✅ **Synchronisation temps réel** via Supabase Realtime
- ✅ **Détection automatique** des captures et pièges
- ✅ **Performance améliorée** avec throttling et optimistic updates
- ✅ **Gestion d'erreurs robuste** avec rollback

## 🗄️ Architecture de la base de données

### Tables principales

#### `games`
- Stocke les informations de partie
- Index sur `code`, `status`, `ends_at` pour performance
- Triggers pour auto-complétion des parties expirées

#### `game_players`
- Informations des joueurs avec positions GPS
- Index géospatiaux pour requêtes de proximité
- Mise à jour automatique de `updated_at`

#### `traps`
- Pièges placés par la proie
- Expiration automatique via trigger
- Détection de déclenchement basée sur la proximité

#### `game_events`
- Journal d'événements pour notifications
- Index sur `game_id` et `created_at` pour performance

### Fonctions PostgreSQL

#### `generate_game_code()`
Génère un code unique de 6 caractères pour la partie.

#### `calculate_distance(lat1, lon1, lat2, lon2)`
Calcule la distance entre deux coordonnées GPS (formule Haversine).

#### `check_game_timeout()`
Vérifie et termine automatiquement les parties expirées.
**À exécuter via pg_cron toutes les 10 secondes.**

#### `check_trap_triggers()`
Détecte les pièges déclenchés par les joueurs.
**À exécuter via pg_cron toutes les 5 secondes.**

## 📦 Services Backend

### 1. `gameTimerService.ts`

Gestion du timer de jeu côté serveur.

**Fonctions principales :**

```typescript
// Démarrer le timer d'une partie
startGameTimer(gameId: string, durationMinutes: number)

// Obtenir l'état actuel du timer
getTimerState(gameId: string, endsAt: string | null)

// S'abonner aux mises à jour du timer
subscribeToGameTimer(gameId, onTimerUpdate, onGameFinished)

// Formater le temps restant (HH:MM:SS)
formatTimeRemaining(seconds: number)
```

**Exemple d'utilisation :**

```typescript
import { startGameTimer, subscribeToGameTimer } from '@/services/gameTimerService';

// Démarrer le timer
const result = await startGameTimer(gameId, 30); // 30 minutes

// S'abonner aux updates
const unsubscribe = subscribeToGameTimer(
  gameId,
  (state) => {
    console.log('Temps restant:', state.remainingSeconds);
  },
  (winnerId) => {
    console.log('Partie terminée, gagnant:', winnerId);
  }
);

// Nettoyer
unsubscribe();
```

### 2. `gpsService.ts`

Gestion GPS optimisée avec calculs géospatiaux.

**Fonctions principales :**

```typescript
// Calculer la distance entre deux points
calculateDistance(lat1, lon1, lat2, lon2): number

// Calculer la direction (bearing)
calculateBearing(lat1, lon1, lat2, lon2): number

// Mettre à jour la position d'un joueur (avec throttling)
updatePlayerPosition(playerId, position, forceUpdate?)

// Vérifier une capture par proximité
checkProximityCapture(gameId, hunterId, hunterPosition, captureRadius?)

// Vérifier les pièges déclenchés
checkTrapTriggers(playerId, position)

// Obtenir les options GPS optimisées
getGPSOptions(isGameActive, batteryLevel?)
```

**Exemple d'utilisation :**

```typescript
import { updatePlayerPosition, checkProximityCapture } from '@/services/gpsService';

// Mettre à jour la position
const position = {
  latitude: 48.8566,
  longitude: 2.3522,
  accuracy: 10,
  heading: null,
  speed: null,
  timestamp: Date.now()
};

await updatePlayerPosition(playerId, position);

// Vérifier une capture
const result = await checkProximityCapture(gameId, hunterId, position, 5);
if (result.captured) {
  console.log('Proie capturée !', result.preyId);
}
```

### 3. `realtimeSyncService.ts`

Synchronisation temps réel via Supabase.

**Fonctions principales :**

```typescript
// S'abonner à tous les événements d'une partie
subscribeToGame(gameId, callbacks): RealtimeChannel

// Se désabonner
unsubscribeFromGame(channel)

// Récupérer l'état initial
getInitialGameState(gameId)

// Mettre à jour de manière optimiste
optimisticUpdate(localUpdateFn, serverUpdateFn, rollbackFn?)
```

**Exemple d'utilisation :**

```typescript
import { subscribeToGame, getInitialGameState } from '@/services/realtimeSyncService';

// Récupérer l'état initial
const state = await getInitialGameState(gameId);
console.log('Joueurs:', state.players);

// S'abonner aux mises à jour
const channel = subscribeToGame(gameId, {
  onGameUpdate: (game) => console.log('Partie mise à jour:', game),
  onPlayerJoin: (player) => console.log('Joueur rejoint:', player),
  onPlayerUpdate: (player) => console.log('Position mise à jour:', player),
  onTrapPlaced: (trap) => console.log('Piège placé:', trap),
  onEvent: (event) => console.log('Événement:', event),
  onError: (error) => console.error('Erreur realtime:', error)
});

// Nettoyer
await unsubscribeFromGame(channel);
```

## 🎮 Hooks React

### `useMultiplayer()`

Hook principal pour gérer le multijoueur.

**Retourne :**

```typescript
{
  // État
  game: Game | null
  players: Player[]
  currentPlayer: Player | null
  traps: Trap[]
  events: GameEvent[]
  loading: boolean
  error: string | null
  timerState: TimerState | null
  sessionId: string
  isHost: boolean

  // Actions
  createGame(playerName: string): Promise<string | null>
  joinGame(code: string, playerName: string): Promise<boolean>
  startGame(settings: GameSettings): Promise<boolean>
  leaveGame(): Promise<void>
  finishGame(winnerId: string | null): Promise<boolean>
  updatePosition(lat: number, lng: number, accuracy: number): Promise<void>
  placeTrap(trapType, lat, lng, durationMinutes?): Promise<boolean>
  capturePrey(preyId: string): Promise<boolean>
  setPlayerRole(playerId: string, role: PlayerRole): Promise<boolean>
}
```

**Exemple d'utilisation :**

```typescript
import { useMultiplayer } from '@/hooks/useMultiplayer';

function GameComponent() {
  const {
    game,
    players,
    currentPlayer,
    createGame,
    startGame,
    updatePosition
  } = useMultiplayer();

  const handleCreate = async () => {
    const code = await createGame('Mon pseudo');
    if (code) {
      console.log('Code de partie:', code);
    }
  };

  const handleStart = async () => {
    const success = await startGame({
      gameDuration: 30,
      hunterVisionRadius: 100
    });
  };

  // ... reste du composant
}
```

### `useGeolocation()`

Hook pour la géolocalisation GPS.

**Paramètres :**
- `enableHighAccuracy` (boolean): Active la haute précision
- `isGameActive` (boolean): Optimise selon l'état du jeu

**Retourne :**

```typescript
{
  // État
  latitude: number | null
  longitude: number | null
  accuracy: number | null
  heading: number | null
  speed: number | null
  error: string | null
  isTracking: boolean
  permissionState: PermissionState

  // Actions
  startTracking(): void
  stopTracking(): void
  requestPermission(): Promise<PermissionState>
  getCurrentPosition(): Promise<Position | null>
  isGPSAvailable(): boolean
}
```

**Exemple d'utilisation :**

```typescript
import { useGeolocation } from '@/hooks/useGeolocation';

function LiveGame() {
  const geo = useGeolocation(true, true);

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
      {geo.isTracking ? (
        <p>Position: {geo.latitude}, {geo.longitude}</p>
      ) : (
        <button onClick={() => geo.startTracking()}>
          Activer GPS
        </button>
      )}
    </div>
  );
}
```

## ⚙️ Configuration Supabase

### 1. Exécuter la migration SQL

Connectez-vous à votre dashboard Supabase et exécutez le fichier :
`supabase/migrations/20250101000000_complete_backend_refactor.sql`

### 2. Activer pg_cron (optionnel mais recommandé)

Dans le SQL Editor de Supabase :

```sql
-- Activer l'extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Vérifier les parties expirées toutes les 10 secondes
SELECT cron.schedule(
  'check-game-timeouts',
  '*/10 * * * * *',
  'SELECT check_game_timeout();'
);

-- Vérifier les pièges déclenchés toutes les 5 secondes
SELECT cron.schedule(
  'check-trap-triggers',
  '*/5 * * * * *',
  'SELECT check_trap_triggers();'
);

-- Expirer les vieux pièges chaque minute
SELECT cron.schedule(
  'expire-old-traps',
  '0 * * * *',
  'UPDATE traps SET is_active = false WHERE expires_at <= NOW() AND is_active = true;'
);
```

### 3. Activer Realtime

Dans l'onglet "Database" > "Replication", activez la réplication pour :
- ✅ `games`
- ✅ `game_players`
- ✅ `traps`
- ✅ `game_events`

### 4. Configuration RLS (Row Level Security)

Les policies sont déjà définies dans la migration pour permettre toutes les opérations.
Si vous voulez plus de sécurité, vous pouvez affiner les policies.

## 🚀 Optimisations

### Throttling GPS
Les mises à jour de position sont throttlées à 3 secondes par défaut pour économiser la batterie et réduire la charge serveur.

### Optimistic Updates
Les actions utilisateur sont appliquées immédiatement localement, puis synchronisées avec le serveur.

### Indexation
Tous les index nécessaires sont créés pour des requêtes rapides :
- Index sur les codes de partie
- Index géospatiaux pour les positions
- Index sur les timestamps pour l'expiration

### Compression des événements
Seuls les 50 derniers événements sont conservés en mémoire.

## 🐛 Debugging

### Activer les logs

Tous les services utilisent `console.log` avec des emojis :
- 🎮 Game actions
- 📍 GPS updates
- 🔌 Realtime connections
- ⏰ Timer updates
- ✅ Success
- ❌ Errors

### Vérifier l'état de la base de données

```sql
-- Voir toutes les parties actives
SELECT * FROM games WHERE status = 'playing';

-- Voir les joueurs d'une partie
SELECT * FROM game_players WHERE game_id = 'xxx';

-- Voir les pièges actifs
SELECT * FROM traps WHERE is_active = true;

-- Voir les derniers événements
SELECT * FROM game_events ORDER BY created_at DESC LIMIT 10;
```

## 📞 Support

Pour toute question ou problème :
1. Vérifier les logs navigateur (F12)
2. Vérifier les logs Supabase (dashboard > Logs)
3. Vérifier que pg_cron est actif
4. Vérifier que Realtime est activé

## 🎯 Prochaines améliorations

- [ ] Ajouter des statistiques de jeu
- [ ] Implémenter un système de replay
- [ ] Ajouter des modes de jeu alternatifs
- [ ] Optimiser davantage la consommation batterie
- [ ] Ajouter un système de chat
