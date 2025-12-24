# 🎮 IRL Manhunt - Backend Refactor

## 📋 Commandes SQL à exécuter dans Supabase

### Étape 1 : Exécuter la migration principale

Copiez et collez le contenu du fichier suivant dans le SQL Editor de Supabase :

**Fichier :** `supabase/migrations/20250101000000_complete_backend_refactor.sql`

Ou exécutez directement le fichier via l'interface Supabase :
1. Allez dans **Database** > **SQL Editor**
2. Cliquez sur **New Query**
3. Collez le contenu du fichier SQL
4. Cliquez sur **Run**

### Étape 2 : Activer pg_cron (Recommandé)

Pour activer les tâches planifiées automatiques, exécutez :

```sql
-- Activer l'extension pg_cron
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

### Étape 3 : Vérifier les tâches cron

Pour voir les tâches cron actives :

```sql
SELECT * FROM cron.job;
```

Pour supprimer une tâche cron (si besoin) :

```sql
SELECT cron.unschedule('check-game-timeouts');
SELECT cron.unschedule('check-trap-triggers');
SELECT cron.unschedule('expire-old-traps');
```

### Étape 4 : Activer Realtime

Dans le dashboard Supabase :

1. Allez dans **Database** > **Replication**
2. Activez la réplication pour les tables suivantes :
   - ✅ `games`
   - ✅ `game_players`
   - ✅ `traps`
   - ✅ `game_events`

### Étape 5 : Vérifier l'installation

Exécutez ces requêtes pour vérifier que tout fonctionne :

```sql
-- Vérifier les tables
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('games', 'game_players', 'traps', 'game_events');

-- Vérifier les fonctions
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('generate_game_code', 'check_game_timeout', 'check_trap_triggers', 'calculate_distance');

-- Vérifier les index
SELECT indexname 
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename IN ('games', 'game_players', 'traps', 'game_events');

-- Tester la génération de code
SELECT generate_game_code();

-- Tester le calcul de distance (Paris -> Lyon, ~392km)
SELECT calculate_distance(48.8566, 2.3522, 45.7640, 4.8357);
```

### Étape 6 : Données de test (Optionnel)

Pour tester rapidement avec des données :

```sql
-- Créer une partie de test
INSERT INTO games (code, host_id, status, duration_minutes)
VALUES ('TEST01', 'test-session-123', 'lobby', 30)
RETURNING *;

-- Ajouter des joueurs de test (remplacez GAME_ID par l'ID retourné ci-dessus)
INSERT INTO game_players (game_id, session_id, player_name, role, status)
VALUES 
  ('GAME_ID', 'session-1', 'Alice', 'prey', 'alive'),
  ('GAME_ID', 'session-2', 'Bob', 'hunter', 'alive'),
  ('GAME_ID', 'session-3', 'Charlie', 'hunter', 'alive')
RETURNING *;

-- Mettre à jour des positions de test
UPDATE game_players 
SET 
  latitude = 48.8566 + (random() - 0.5) * 0.01,
  longitude = 2.3522 + (random() - 0.5) * 0.01,
  last_position_at = NOW()
WHERE game_id = 'GAME_ID';

-- Voir les parties actives
SELECT * FROM games WHERE status != 'finished' ORDER BY created_at DESC;

-- Voir les joueurs
SELECT gp.player_name, gp.role, gp.status, g.code
FROM game_players gp
JOIN games g ON g.id = gp.game_id
ORDER BY gp.created_at DESC;
```

### Étape 7 : Nettoyage (si besoin)

Pour supprimer toutes les données de test :

```sql
-- Supprimer toutes les données
TRUNCATE TABLE game_events CASCADE;
TRUNCATE TABLE traps CASCADE;
TRUNCATE TABLE game_players CASCADE;
TRUNCATE TABLE games CASCADE;

-- OU supprimer seulement les parties de test
DELETE FROM games WHERE code LIKE 'TEST%';
```

## 🛠️ Maintenance

### Surveiller les performances

```sql
-- Voir les parties en cours
SELECT 
  code,
  status,
  duration_minutes,
  started_at,
  ends_at,
  (SELECT COUNT(*) FROM game_players WHERE game_id = games.id) as player_count
FROM games 
WHERE status = 'playing';

-- Voir les pièges actifs
SELECT 
  t.trap_type,
  COUNT(*) as count,
  AVG(EXTRACT(EPOCH FROM (expires_at - NOW()))) as avg_remaining_seconds
FROM traps t
WHERE is_active = true
GROUP BY t.trap_type;

-- Voir l'activité récente
SELECT 
  event_type,
  COUNT(*) as count,
  MAX(created_at) as last_occurrence
FROM game_events
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY event_type
ORDER BY count DESC;

-- Voir les joueurs avec positions GPS
SELECT 
  gp.player_name,
  gp.role,
  gp.latitude,
  gp.longitude,
  gp.position_accuracy,
  AGE(NOW(), gp.last_position_at) as time_since_update
FROM game_players gp
WHERE gp.latitude IS NOT NULL
ORDER BY gp.last_position_at DESC;
```

### Optimiser les performances

```sql
-- Reanalyzer les statistiques des tables
ANALYZE games;
ANALYZE game_players;
ANALYZE traps;
ANALYZE game_events;

-- Voir la taille des tables
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Voir les index non utilisés
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND idx_scan = 0
  AND indexrelname NOT LIKE '%pkey'
ORDER BY pg_relation_size(indexrelid) DESC;
```

### Nettoyer les anciennes données

```sql
-- Supprimer les parties terminées de plus de 7 jours
DELETE FROM games 
WHERE status = 'finished' 
AND updated_at < NOW() - INTERVAL '7 days';

-- Supprimer les événements de plus de 30 jours
DELETE FROM game_events 
WHERE created_at < NOW() - INTERVAL '30 days';

-- Supprimer les pièges expirés de plus de 1 jour
DELETE FROM traps 
WHERE is_active = false 
AND updated_at < NOW() - INTERVAL '1 day';
```

## 🔒 Sécurité (Optionnel)

Si vous voulez restreindre l'accès, modifiez les policies RLS :

```sql
-- Exemple : Permettre uniquement la lecture des parties publiques
DROP POLICY IF EXISTS "Allow all operations on games" ON games;

CREATE POLICY "Anyone can view games"
  ON games FOR SELECT
  USING (true);

CREATE POLICY "Hosts can manage their games"
  ON games FOR ALL
  USING (host_id = current_setting('request.jwt.claims', true)::json->>'session_id');

-- À adapter selon votre système d'authentification
```

## 📊 Monitoring

### Dashboard SQL pour le monitoring

```sql
-- Vue d'ensemble du système
SELECT 
  (SELECT COUNT(*) FROM games WHERE status = 'playing') as active_games,
  (SELECT COUNT(*) FROM game_players WHERE status = 'alive') as alive_players,
  (SELECT COUNT(*) FROM traps WHERE is_active = true) as active_traps,
  (SELECT COUNT(*) FROM game_events WHERE created_at > NOW() - INTERVAL '5 minutes') as recent_events;

-- Performances des parties
SELECT 
  AVG(EXTRACT(EPOCH FROM (ends_at - started_at))) / 60 as avg_duration_minutes,
  COUNT(*) as total_finished_games,
  COUNT(CASE WHEN winner_id IS NOT NULL THEN 1 END) as games_with_winner
FROM games
WHERE status = 'finished'
AND started_at IS NOT NULL
AND ends_at IS NOT NULL;

-- Statistiques des rôles
SELECT 
  role,
  COUNT(*) as total_players,
  COUNT(CASE WHEN status = 'winner' THEN 1 END) as wins,
  ROUND(COUNT(CASE WHEN status = 'winner' THEN 1 END)::numeric / COUNT(*)::numeric * 100, 2) as win_rate
FROM game_players
WHERE role IN ('hunter', 'prey')
GROUP BY role;
```

## ✅ Checklist de validation

- [ ] Migration SQL exécutée avec succès
- [ ] Extension pg_cron activée et tâches planifiées
- [ ] Tables `games`, `game_players`, `traps`, `game_events` créées
- [ ] Fonctions `generate_game_code`, `check_game_timeout`, `check_trap_triggers`, `calculate_distance` présentes
- [ ] Index créés correctement
- [ ] Realtime activé pour toutes les tables
- [ ] RLS policies configurées
- [ ] Tests de génération de code fonctionnent
- [ ] Tests de calcul de distance fonctionnent
- [ ] Frontend redémarré et fonctionne avec le nouveau backend

## 🆘 Troubleshooting

### Erreur : "extension pg_cron does not exist"

Pg_cron n'est pas disponible sur tous les plans Supabase. Solutions :
1. Passer à un plan supérieur
2. Gérer les timeouts côté client uniquement
3. Utiliser Supabase Edge Functions pour les cron jobs

### Erreur : "permission denied for schema public"

```sql
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres;
```

### Realtime ne fonctionne pas

1. Vérifier que les tables sont bien dans la réplication
2. Redémarrer le projet Supabase
3. Vérifier les logs dans le dashboard

### Performances lentes

```sql
-- Créer les index manquants si nécessaire
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_custom ON table_name(column_name);

-- Vacuum les tables
VACUUM ANALYZE games;
VACUUM ANALYZE game_players;
VACUUM ANALYZE traps;
VACUUM ANALYZE game_events;
```

## 📚 Documentation

Consultez `BACKEND_DOCUMENTATION.md` pour :
- Architecture détaillée
- Guide d'utilisation des services
- Exemples de code
- Best practices

## 🚀 Prochaines étapes

Après l'installation du backend :

1. Redémarrer le serveur de développement : `npm run dev`
2. Tester la création d'une partie
3. Tester le système multijoueur
4. Vérifier les logs en temps réel
5. Monitorer les performances
