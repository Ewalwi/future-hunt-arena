# 🎯 Exemples d'utilisation - Backend IRL Manhunt

## 📝 Table des matières

1. [Créer et gérer une partie](#créer-et-gérer-une-partie)
2. [Tracking GPS](#tracking-gps)
3. [Pièges](#pièges)
4. [Timer et fin de partie](#timer-et-fin-de-partie)
5. [Événements temps réel](#événements-temps-réel)
6. [Tests et debugging](#tests-et-debugging)

---

## Créer et gérer une partie

### Créer une nouvelle partie

```typescript
import { useMultiplayer } from '@/hooks/useMultiplayer';

function CreateGameButton() {
  const { createGame, game, loading } = useMultiplayer();
  const [playerName, setPlayerName] = useState('');

  const handleCreate = async () => {
    const code = await createGame(playerName);
    
    if (code) {
      console.log('Partie créée ! Code:', code);
      // Afficher le code à l'utilisateur
      alert(`Code de partie : ${code}`);
    }
  };

  return (
    <div>
      <input 
        value={playerName}
        onChange={e => setPlayerName(e.target.value)}
        placeholder="Votre pseudo"
      />
      <button onClick={handleCreate} disabled={loading}>
        Créer une partie
      </button>
    </div>
  );
}
```

### Rejoindre une partie

```typescript
function JoinGameButton() {
  const { joinGame, loading } = useMultiplayer();
  const [code, setCode] = useState('');
  const [playerName, setPlayerName] = useState('');

  const handleJoin = async () => {
    const success = await joinGame(code.toUpperCase(), playerName);
    
    if (success) {
      console.log('Partie rejointe !');
      // Rediriger vers le lobby
    } else {
      alert('Impossible de rejoindre la partie');
    }
  };

  return (
    <div>
      <input 
        value={code}
        onChange={e => setCode(e.target.value)}
        placeholder="Code de partie"
        maxLength={6}
      />
      <input 
        value={playerName}
        onChange={e => setPlayerName(e.target.value)}
        placeholder="Votre pseudo"
      />
      <button onClick={handleJoin} disabled={loading}>
        Rejoindre
      </button>
    </div>
  );
}
```

### Démarrer la partie (hôte uniquement)

```typescript
function StartGameButton() {
  const { game, isHost, startGame, players } = useMultiplayer();
  const [settings, setSettings] = useState({
    gameDuration: 30,      // minutes
    hunterVisionRadius: 100 // mètres
  });

  const handleStart = async () => {
    if (!isHost) {
      alert('Seul l\'hôte peut démarrer la partie');
      return;
    }

    if (players.length < 2) {
      alert('Au moins 2 joueurs sont requis');
      return;
    }

    const success = await startGame(settings);
    
    if (success) {
      console.log('Partie démarrée !');
      // Les joueurs sont automatiquement redirigés via le state
    }
  };

  return (
    <div>
      <div>
        <label>Durée (minutes):</label>
        <input 
          type="number"
          value={settings.gameDuration}
          onChange={e => setSettings({
            ...settings, 
            gameDuration: parseInt(e.target.value)
          })}
          min={5}
          max={120}
        />
      </div>
      
      <div>
        <label>Vision chasseur (mètres):</label>
        <input 
          type="number"
          value={settings.hunterVisionRadius}
          onChange={e => setSettings({
            ...settings, 
            hunterVisionRadius: parseInt(e.target.value)
          })}
          min={50}
          max={500}
        />
      </div>
      
      <button onClick={handleStart} disabled={!isHost || players.length < 2}>
        Démarrer la partie
      </button>
      
      <p>Joueurs: {players.length}</p>
    </div>
  );
}
```

---

## Tracking GPS

### Activer et suivre le GPS

```typescript
import { useGeolocation } from '@/hooks/useGeolocation';
import { useMultiplayer } from '@/hooks/useMultiplayer';

function GPSTracker() {
  const { updatePosition, game } = useMultiplayer();
  const geo = useGeolocation(
    true,                           // high accuracy
    game?.status === 'playing'      // optimize for active game
  );

  // Demander la permission au montage
  useEffect(() => {
    if (!geo.isTracking && !geo.error) {
      geo.requestPermission().then(state => {
        if (state === 'granted') {
          console.log('✅ GPS activé');
        } else {
          console.error('❌ Permission GPS refusée');
        }
      });
    }
  }, []);

  // Mettre à jour la position automatiquement
  useEffect(() => {
    if (geo.latitude && geo.longitude && game?.status === 'playing') {
      updatePosition(
        geo.latitude, 
        geo.longitude, 
        geo.accuracy || 0
      );
    }
  }, [geo.latitude, geo.longitude, game?.status]);

  return (
    <div className="gps-status">
      <div className={geo.isTracking ? 'active' : 'inactive'}>
        GPS: {geo.isTracking ? '✅' : '❌'}
      </div>
      
      {geo.isTracking && (
        <>
          <div>Position: {geo.latitude?.toFixed(6)}, {geo.longitude?.toFixed(6)}</div>
          <div>Précision: ±{geo.accuracy?.toFixed(1)}m</div>
          {geo.speed && <div>Vitesse: {(geo.speed * 3.6).toFixed(1)} km/h</div>}
          {geo.heading && <div>Direction: {geo.heading.toFixed(0)}°</div>}
        </>
      )}
      
      {geo.error && (
        <div className="error">{geo.error}</div>
      )}
      
      {!geo.isTracking && !geo.error && (
        <button onClick={geo.startTracking}>
          Activer le GPS
        </button>
      )}
    </div>
  );
}
```

### Calculer la distance vers un joueur

```typescript
import { calculateDistance, calculateBearing, bearingToDirection } from '@/services/gpsService';

function TargetTracker({ targetPlayer }) {
  const geo = useGeolocation();

  const targetInfo = useMemo(() => {
    if (!geo.latitude || !geo.longitude || 
        !targetPlayer?.latitude || !targetPlayer?.longitude) {
      return null;
    }

    const distance = calculateDistance(
      geo.latitude,
      geo.longitude,
      targetPlayer.latitude,
      targetPlayer.longitude
    );

    const bearing = calculateBearing(
      geo.latitude,
      geo.longitude,
      targetPlayer.latitude,
      targetPlayer.longitude
    );

    const direction = bearingToDirection(bearing);

    return { distance, bearing, direction };
  }, [geo.latitude, geo.longitude, targetPlayer]);

  if (!targetInfo) return <div>Position cible inconnue</div>;

  return (
    <div className="target-tracker">
      <div className="distance">
        {targetInfo.distance}m
      </div>
      <div className="direction">
        {targetInfo.direction} ({targetInfo.bearing.toFixed(0)}°)
      </div>
      <div 
        className="arrow" 
        style={{ transform: `rotate(${targetInfo.bearing}deg)` }}
      >
        ↑
      </div>
    </div>
  );
}
```

---

## Pièges

### Placer un piège

```typescript
function TrapPlacer() {
  const { placeTrap, currentPlayer, game } = useMultiplayer();
  const geo = useGeolocation();
  const [selectedTrap, setSelectedTrap] = useState<string | null>(null);

  const traps = [
    { type: 'fake_position', name: 'Fausse position', duration: 5 },
    { type: 'radar_jam', name: 'Brouillage radar', duration: 10 },
    { type: 'decoy', name: 'Leurre', duration: 15 },
  ];

  const handlePlaceTrap = async (trapType: string, duration: number) => {
    if (!geo.latitude || !geo.longitude) {
      alert('Position GPS requise');
      return;
    }

    if (currentPlayer?.role !== 'prey') {
      alert('Seule la proie peut placer des pièges');
      return;
    }

    const success = await placeTrap(
      trapType as any,
      geo.latitude,
      geo.longitude,
      duration
    );

    if (success) {
      console.log('✅ Piège placé !');
      setSelectedTrap(null);
    } else {
      alert('Impossible de placer le piège');
    }
  };

  if (currentPlayer?.role !== 'prey') {
    return null;
  }

  return (
    <div className="trap-placer">
      <h3>Pièges disponibles</h3>
      
      {traps.map(trap => (
        <button
          key={trap.type}
          onClick={() => handlePlaceTrap(trap.type, trap.duration)}
          disabled={!geo.latitude || !geo.longitude}
        >
          {trap.name}
          <span className="duration">({trap.duration} min)</span>
        </button>
      ))}

      {(!geo.latitude || !geo.longitude) && (
        <p className="warning">Activez le GPS pour placer des pièges</p>
      )}
    </div>
  );
}
```

### Afficher les pièges actifs

```typescript
function ActiveTraps() {
  const { traps, currentPlayer } = useMultiplayer();

  const myTraps = traps.filter(t => 
    t.player_id === currentPlayer?.id && t.is_active
  );

  if (myTraps.length === 0) {
    return <div>Aucun piège actif</div>;
  }

  return (
    <div className="active-traps">
      <h3>Mes pièges actifs ({myTraps.length})</h3>
      
      {myTraps.map(trap => {
        const expiresIn = Math.max(0, 
          (new Date(trap.expires_at).getTime() - Date.now()) / 1000
        );

        return (
          <div key={trap.id} className="trap-item">
            <div className="trap-type">{trap.trap_type}</div>
            <div className="trap-expires">
              Expire dans {Math.floor(expiresIn / 60)}m {Math.floor(expiresIn % 60)}s
            </div>
            {trap.triggered_by && (
              <div className="trap-triggered">⚡ Déclenché !</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
```

---

## Timer et fin de partie

### Afficher le timer

```typescript
function GameTimer() {
  const { timerState, game } = useMultiplayer();

  if (!timerState || !game || game.status !== 'playing') {
    return null;
  }

  const minutes = Math.floor(timerState.remainingSeconds / 60);
  const seconds = timerState.remainingSeconds % 60;
  const isLow = timerState.remainingSeconds < 60;

  return (
    <div className={`game-timer ${isLow ? 'low' : ''}`}>
      <div className="time">
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </div>
      
      <div className="progress-bar">
        <div 
          className="progress" 
          style={{
            width: `${(timerState.remainingSeconds / (game.duration_minutes * 60)) * 100}%`
          }}
        />
      </div>

      {isLow && (
        <div className="warning">⚠️ Temps presque écoulé !</div>
      )}
    </div>
  );
}
```

### Gérer la fin de partie

```typescript
function GameEndHandler() {
  const { game, players, currentPlayer } = useMultiplayer();
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    if (game?.status === 'finished') {
      setShowResults(true);
    }
  }, [game?.status]);

  if (!showResults || !game) return null;

  const winner = players.find(p => p.id === game.winner_id);
  const isWinner = currentPlayer?.id === game.winner_id;

  return (
    <div className="game-end-modal">
      <h2>Partie terminée !</h2>
      
      {winner ? (
        <>
          <div className="winner">
            🏆 {winner.player_name} a gagné !
          </div>
          
          {isWinner && (
            <div className="victory-message">
              {currentPlayer?.role === 'prey' 
                ? '🎉 Vous avez survécu !'
                : '🎯 Vous avez capturé la proie !'
              }
            </div>
          )}
        </>
      ) : (
        <div className="no-winner">
          ⏱️ Temps écoulé - Aucun vainqueur
        </div>
      )}

      <div className="game-stats">
        <h3>Statistiques</h3>
        <div>Durée: {game.duration_minutes} minutes</div>
        <div>Joueurs: {players.length}</div>
        <div>Pièges utilisés: {/* ... */}</div>
      </div>

      <button onClick={() => window.location.reload()}>
        Nouvelle partie
      </button>
    </div>
  );
}
```

---

## Événements temps réel

### Afficher les notifications

```typescript
function GameNotifications() {
  const { events } = useMultiplayer();
  const [visibleEvents, setVisibleEvents] = useState<string[]>([]);

  useEffect(() => {
    // Afficher seulement les 5 derniers événements
    const recent = events.slice(0, 5).map(e => e.id);
    setVisibleEvents(recent);
  }, [events]);

  const recentEvents = events.filter(e => visibleEvents.includes(e.id));

  return (
    <div className="game-notifications">
      {recentEvents.map(event => (
        <div 
          key={event.id} 
          className={`notification ${event.event_type}`}
        >
          <div className="icon">
            {getEventIcon(event.event_type)}
          </div>
          <div className="message">
            {event.message}
          </div>
          <div className="time">
            {formatTimeAgo(event.created_at)}
          </div>
        </div>
      ))}
    </div>
  );
}

function getEventIcon(eventType: string): string {
  const icons: Record<string, string> = {
    game_started: '🎮',
    player_joined: '👋',
    trap_placed: '💣',
    trap_triggered: '⚡',
    prey_captured: '🎯',
    game_finished: '🏁',
  };
  return icons[eventType] || '📢';
}

function formatTimeAgo(timestamp: string): string {
  const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}min`;
  return `${Math.floor(seconds / 3600)}h`;
}
```

### Feed d'activité en direct

```typescript
function ActivityFeed() {
  const { events, players } = useMultiplayer();

  const getPlayerName = (playerId: string | null) => {
    if (!playerId) return 'Système';
    const player = players.find(p => p.id === playerId);
    return player?.player_name || 'Joueur inconnu';
  };

  return (
    <div className="activity-feed">
      <h3>📡 Activité en direct</h3>
      
      <div className="events-list">
        {events.map(event => (
          <div key={event.id} className="event-item">
            <div className="event-time">
              {new Date(event.created_at).toLocaleTimeString()}
            </div>
            <div className="event-player">
              {getPlayerName(event.player_id)}
            </div>
            <div className="event-message">
              {event.message}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## Tests et debugging

### Tester le backend depuis la console

Ouvrez la console développeur (F12) et utilisez :

```javascript
// Tests disponibles globalement
window.__backendTests.runAllTests();

// Tests individuels
await window.__backendTests.testDatabaseConnection();
await window.__backendTests.testCodeGeneration();
await window.__backendTests.testDistanceCalculation();
window.__backendTests.testGPSCalculations();
window.__backendTests.testTimerFunctions();

// Créer une partie de test
const testGame = await window.__backendTests.createTestGame('Test Player');
console.log('Game ID:', testGame.gameId);
console.log('Code:', testGame.code);

// Vérifier la santé du backend
const health = await window.__backendTests.getBackendHealth();
console.log('Backend Health:', health);

// Nettoyer les parties de test
await window.__backendTests.deleteTestGames();
```

### Component de debug

```typescript
function DebugPanel() {
  const { 
    game, 
    players, 
    currentPlayer, 
    traps, 
    timerState 
  } = useMultiplayer();
  const geo = useGeolocation();

  return (
    <div className="debug-panel">
      <h3>🐛 Debug Info</h3>
      
      <div className="section">
        <h4>Game</h4>
        <pre>{JSON.stringify(game, null, 2)}</pre>
      </div>

      <div className="section">
        <h4>Current Player</h4>
        <pre>{JSON.stringify(currentPlayer, null, 2)}</pre>
      </div>

      <div className="section">
        <h4>GPS</h4>
        <pre>{JSON.stringify({
          latitude: geo.latitude,
          longitude: geo.longitude,
          accuracy: geo.accuracy,
          isTracking: geo.isTracking,
          error: geo.error
        }, null, 2)}</pre>
      </div>

      <div className="section">
        <h4>Timer</h4>
        <pre>{JSON.stringify(timerState, null, 2)}</pre>
      </div>

      <div className="section">
        <h4>Players ({players.length})</h4>
        <pre>{JSON.stringify(players, null, 2)}</pre>
      </div>

      <div className="section">
        <h4>Traps ({traps.length})</h4>
        <pre>{JSON.stringify(traps, null, 2)}</pre>
      </div>
    </div>
  );
}
```

---

## 🎯 Points clés

- **GPS** : Toujours demander la permission avant de tracker
- **Timer** : Utiliser `timerState` pour l'affichage, il est synchronisé automatiquement
- **Pièges** : Vérifier que le joueur est une proie avant de placer
- **Événements** : S'abonner automatiquement via `useMultiplayer`
- **Performance** : Les mises à jour GPS sont throttlées à 3 secondes
- **Erreurs** : Toujours vérifier `loading` et `error` dans `useMultiplayer`

## 📚 Ressources

- [BACKEND_DOCUMENTATION.md](./BACKEND_DOCUMENTATION.md) : Doc complète
- [SQL_COMMANDS.md](./SQL_COMMANDS.md) : Commandes SQL
- [REFACTOR_SUMMARY.md](./REFACTOR_SUMMARY.md) : Vue d'ensemble
