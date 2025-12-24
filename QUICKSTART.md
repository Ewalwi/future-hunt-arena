# ⚡ Quick Start - Backend IRL Manhunt

## 🚀 Installation en 5 minutes

### 1️⃣ Exécuter la migration SQL

```bash
# Copier le fichier SQL
cat supabase/migrations/20250101000000_complete_backend_refactor.sql

# Aller sur Supabase Dashboard > SQL Editor
# Coller le contenu et cliquer "Run"
```

### 2️⃣ Activer pg_cron (optionnel)

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule('check-game-timeouts', '*/10 * * * * *', 'SELECT check_game_timeout();');
SELECT cron.schedule('check-trap-triggers', '*/5 * * * * *', 'SELECT check_trap_triggers();');
```

### 3️⃣ Activer Realtime

Dashboard > Database > Replication :
- ✅ games
- ✅ game_players  
- ✅ traps
- ✅ game_events

### 4️⃣ Redémarrer le projet

```bash
npm run dev
```

## ✅ Vérification rapide

### Console SQL

```sql
-- Vérifier les tables
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('games', 'game_players', 'traps', 'game_events');

-- Tester les fonctions
SELECT generate_game_code();
SELECT calculate_distance(48.8566, 2.3522, 45.764, 4.8357); -- ~392km
```

### Console navigateur (F12)

```javascript
// Tester le backend
window.__backendTests.runAllTests();

// Vérifier la santé
await window.__backendTests.getBackendHealth();
```

## 🎮 Utilisation basique

```typescript
import { useMultiplayer } from '@/hooks/useMultiplayer';
import { useGeolocation } from '@/hooks/useGeolocation';

function Game() {
  const { 
    game, 
    players, 
    currentPlayer,
    timerState,
    createGame, 
    joinGame, 
    startGame,
    updatePosition 
  } = useMultiplayer();

  const geo = useGeolocation(true, game?.status === 'playing');

  // Créer
  const code = await createGame('Mon pseudo');

  // Rejoindre
  await joinGame('ABC123', 'Mon pseudo');

  // Démarrer
  await startGame({ gameDuration: 30, hunterVisionRadius: 100 });

  // GPS
  useEffect(() => {
    if (geo.latitude && geo.longitude) {
      updatePosition(geo.latitude, geo.longitude, geo.accuracy || 0);
    }
  }, [geo.latitude, geo.longitude]);

  // Timer
  console.log('Temps restant:', timerState?.remainingSeconds);
}
```

## 🔧 Commandes SQL utiles

### Voir l'activité

```sql
-- Parties actives
SELECT * FROM games WHERE status = 'playing';

-- Joueurs connectés
SELECT * FROM game_players WHERE status = 'alive';

-- Pièges actifs
SELECT * FROM traps WHERE is_active = true;

-- Événements récents
SELECT * FROM game_events ORDER BY created_at DESC LIMIT 10;
```

### Nettoyer

```sql
-- Supprimer les vieilles parties
DELETE FROM games WHERE status = 'finished' AND updated_at < NOW() - INTERVAL '7 days';

-- Supprimer les tests
DELETE FROM games WHERE code LIKE 'TEST%';

-- Tout supprimer
TRUNCATE TABLE game_events, traps, game_players, games CASCADE;
```

### Statistiques

```sql
-- Statistiques globales
SELECT 
  COUNT(CASE WHEN status = 'playing' THEN 1 END) as active_games,
  COUNT(CASE WHEN status = 'finished' THEN 1 END) as finished_games,
  AVG(duration_minutes) as avg_duration
FROM games;

-- Taux de victoire par rôle
SELECT 
  role,
  COUNT(*) as total,
  COUNT(CASE WHEN status = 'winner' THEN 1 END) as wins,
  ROUND(COUNT(CASE WHEN status = 'winner' THEN 1 END)::numeric / COUNT(*)::numeric * 100, 2) as win_rate
FROM game_players
WHERE role IN ('hunter', 'prey')
GROUP BY role;
```

## 🐛 Debugging

### Logs navigateur

```
🎮 = Actions de jeu
📍 = GPS updates
🔌 = Realtime
⏰ = Timer
✅ = Succès
❌ = Erreur
```

### Problèmes courants

**GPS ne fonctionne pas**
```javascript
// Vérifier la permission
navigator.permissions.query({name: 'geolocation'}).then(console.log);

// Forcer la demande
geo.requestPermission();
```

**Timer ne se met pas à jour**
```sql
-- Vérifier pg_cron
SELECT * FROM cron.job;

-- Vérifier ends_at
SELECT id, code, status, ends_at FROM games WHERE status = 'playing';
```

**Realtime ne fonctionne pas**
```javascript
// Vérifier la connexion
const channel = supabase.channel('test');
channel.subscribe(status => console.log('Status:', status));
```

## 📚 Documentation

- **BACKEND_DOCUMENTATION.md** : Doc technique complète
- **SQL_COMMANDS.md** : Toutes les commandes SQL
- **EXAMPLES.md** : Exemples d'utilisation
- **REFACTOR_SUMMARY.md** : Vue d'ensemble

## 🆘 Support

1. Vérifier les logs (F12)
2. Vérifier Supabase Dashboard > Logs
3. Consulter la documentation
4. Tester avec `window.__backendTests`

## ✨ Fonctionnalités clés

✅ Timer serveur fiable avec synchronisation auto  
✅ GPS optimisé avec throttling (3s)  
✅ Détection auto capture (< 5m)  
✅ Détection auto pièges  
✅ Synchronisation temps réel robuste  
✅ État initial récupéré au join  
✅ Cleanup auto des subscriptions  
✅ Gestion erreurs avec rollback  

---

**Prêt à jouer ! 🎮**
