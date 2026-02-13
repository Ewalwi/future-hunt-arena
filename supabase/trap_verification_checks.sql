-- Trap system verification queries and manual test steps
-- Run these on your Supabase/Postgres database to validate traps, triggers, and functions.

-- 1) Check that the 'traps_enabled' column exists on games
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'games' AND column_name = 'traps_enabled';

-- 2) Check the traps table columns (expect id, game_id, player_id, trap_type, latitude, longitude, radius_meters, is_active, expires_at, triggered_by, triggered_at)
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'traps'
ORDER BY ordinal_position;

-- 3) Ensure trap-related functions/triggers exist
SELECT proname, oid::regprocedure
FROM pg_proc
WHERE proname IN (
  'check_traps_enabled_before_insert',
  'update_trap_status',
  'check_trap_triggers',
  'update_trap_status'
);

-- 4) Check RLS policies on traps
SELECT policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'traps';

-- 5) Check publication/realtime includes traps (if using supabase_realtime)
SELECT * FROM pg_publication_tables WHERE tablename = 'traps' OR pubname = 'supabase_realtime';

-- 6) Basic trap counts for a specific game (replace <GAME_CODE> or use game_id directly)
-- Replace 'TEST99' with your game code, or supply a game id
SELECT
  t.trap_type,
  COUNT(*) FILTER (WHERE t.is_active = true) AS active_traps,
  COUNT(*) FILTER (WHERE t.is_active = false) AS triggered_traps
FROM traps t
WHERE t.game_id = (SELECT id FROM games WHERE code = 'TEST99')
GROUP BY t.trap_type;

-- 7) Verify that inserts are rejected when traps are disabled for a game
-- (This assumes the trigger/function raises or prevents insertion)
-- Replace TEST_NO_TRAPS with a game code that has traps_enabled = false
-- Begin a transaction: this test will be rolled back so it doesn't persist
BEGIN;
  -- Insert using an existing player for the game to avoid invalid UUID literals.
  -- Replace 'TEST_NO_TRAPS' with the code of a game that has traps_enabled = false
  INSERT INTO traps (game_id, player_id, trap_type, latitude, longitude, expires_at)
  SELECT g.id, gp.id, 'decoy', 0, 0, NOW() + interval '5 minutes'
  FROM games g
  JOIN game_players gp ON gp.game_id = g.id
  WHERE g.code = 'TEST_NO_TRAPS'
  LIMIT 1;
-- If the insert is blocked by the trigger/function you'll get an error; otherwise ROLLBACK to undo test.
ROLLBACK;

-- 8) Verify update_trap_status behavior: set expires_at in the past and update row to trigger status change
-- Replace <TRAP_ID> with an actual trap id
-- Option A: Replace <TRAP_ID> with a concrete trap id and run the three statements below.
--   UPDATE traps SET expires_at = NOW() - interval '1 minute' WHERE id = '<TRAP_ID>';
--   UPDATE traps SET latitude = latitude WHERE id = '<TRAP_ID>';
--   SELECT id, is_active, expires_at, triggered_at FROM traps WHERE id = '<TRAP_ID>';

-- Option B (safer): Pick a trap for a given game code (replace 'TEST99') and update it.
-- This avoids using raw placeholders that break the SQL parser.
-- Use a single-row subquery to pick one trap for the game (replace 'TEST99')
UPDATE traps
SET expires_at = NOW() - interval '1 minute'
WHERE id = (
  SELECT id FROM traps
  WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99')
  ORDER BY id
  LIMIT 1
);

-- Touch the row to trigger BEFORE UPDATE triggers (if applicable)
UPDATE traps
SET latitude = latitude
WHERE id = (
  SELECT id FROM traps
  WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99')
  ORDER BY id
  LIMIT 1
);

-- Verify result
SELECT id, is_active, expires_at, triggered_at FROM traps WHERE id = (
  SELECT id FROM traps
  WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99')
  ORDER BY id
  LIMIT 1
);

-- 9) Quick diagnostic: list recent trap events from the game_events table (if present)
SELECT * FROM game_events
WHERE event_type LIKE '%trap%'
ORDER BY created_at DESC
LIMIT 50;

-- NOTES:
-- - Replace placeholders like TEST99, TEST_NO_TRAPS, and <TRAP_ID> with real identifiers from your DB.
-- - Some functions may RAISE NOTICE instead of throwing errors; check server logs or the function body if behavior differs.
-- - If you want, I can run these checks locally if you provide a temporary read-only DB connection string (not recommended to share secrets here). Otherwise, run them in Supabase SQL editor.
