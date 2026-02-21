-- ============================================
-- Fix traps / realtime diagnostic
-- ============================================
-- Run this script in Supabase SQL Editor if needed

-- 1. Verify the traps table and its columns
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'traps'
ORDER BY ordinal_position;

-- 2. Verify the realtime publication includes traps
SELECT schemaname, tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime';

-- 3. If traps is not included, add it to publication
ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS traps;
ALTER PUBLICATION supabase_realtime ADD TABLE traps;

-- 4. Check RLS policies
SELECT * FROM pg_policies WHERE tablename = 'traps';

-- 5. If no policy exists, create a permissive one for diagnosis
DROP POLICY IF EXISTS "Allow all operations on traps" ON traps;
CREATE POLICY "Allow all operations on traps" ON traps FOR ALL USING (true);

-- 6. Check indexes
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'traps';

-- 7. Cleanup expired traps (optional)
UPDATE traps
SET is_active = false
WHERE expires_at < NOW() AND is_active = true;

-- 8. Traps statistics
SELECT
  trap_type,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE is_active = true) as active_count,
  COUNT(*) FILTER (WHERE is_active = false) as triggered_count
FROM traps
GROUP BY trap_type;

-- 9. Check triggers
SELECT
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'traps';

-- 10. Manual insert test (replace placeholder values)
/*
INSERT INTO traps (
  game_id,
  player_id,
  trap_type,
  latitude,
  longitude,
  radius_meters,
  expires_at
) VALUES (
  'XXXXX-GAME-ID-XXXXX',
  'XXXXX-PLAYER-ID-XXXXX',
  'radar_jam',
  48.8566,
  2.3522,
  50,
  NOW() + INTERVAL '5 minutes'
);
*/

-- 11. Recent traps details
SELECT
  t.id,
  t.trap_type,
  t.is_active,
  t.latitude,
  t.longitude,
  t.radius_meters,
  t.expires_at,
  t.triggered_at,
  p.player_name as placed_by,
  tp.player_name as triggered_by_player,
  g.code as game_code
FROM traps t
JOIN game_players p ON t.player_id = p.id
LEFT JOIN game_players tp ON t.triggered_by = tp.id
JOIN games g ON t.game_id = g.id
ORDER BY t.created_at DESC
LIMIT 20;

-- 12. Events related to traps
SELECT
  ge.event_type,
  ge.message,
  ge.data,
  ge.created_at,
  p.player_name,
  g.code as game_code
FROM game_events ge
LEFT JOIN game_players p ON ge.player_id = p.id
JOIN games g ON ge.game_id = g.id
WHERE ge.event_type LIKE '%trap%'
ORDER BY ge.created_at DESC
LIMIT 20;

-- ============================================
-- Expected results
-- ============================================
-- 1. traps table should have columns:
--    id, game_id, player_id, trap_type, latitude, longitude,
--    radius_meters, is_active, triggered_by, triggered_at,
--    expires_at, created_at, updated_at

-- 2. traps should appear in supabase_realtime

-- 3. There should be at least one RLS policy allowing operations

-- 4. Active traps must have expires_at > NOW()

-- ============================================
-- If persistent issues occur, recreate the expiration trigger
-- ============================================
/*
DROP TRIGGER IF EXISTS trigger_update_trap_status ON traps;
DROP FUNCTION IF EXISTS update_trap_status();

CREATE OR REPLACE FUNCTION update_trap_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.expires_at <= NOW() AND NEW.is_active = true THEN
    NEW.is_active := false;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_trap_status
  BEFORE UPDATE ON traps
  FOR EACH ROW
  EXECUTE FUNCTION update_trap_status();
*/

-- Performance checks
SELECT * FROM pg_stat_statements
WHERE query LIKE '%traps%'
ORDER BY mean_exec_time DESC
LIMIT 10;

ANALYZE traps;

VACUUM traps;
