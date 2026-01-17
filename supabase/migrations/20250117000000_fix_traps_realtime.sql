-- ============================================
-- CORRECTION DU SYSTÃˆME DE PIÃˆGES
-- ============================================
-- ExÃ©cuter ce script dans Supabase SQL Editor

-- 1. VÃ©rifier que la table traps existe et a les bonnes colonnes
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'traps'
ORDER BY ordinal_position;

-- 2. VÃ©rifier que la publication realtime inclut la table traps
SELECT schemaname, tablename 
FROM pg_publication_tables 
WHERE pubname = 'supabase_realtime';

-- 3. SI traps N'EST PAS dans la liste ci-dessus, l'ajouter:
ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS traps;
ALTER PUBLICATION supabase_realtime ADD TABLE traps;

-- 4. VÃ©rifier les politiques RLS
SELECT * FROM pg_policies WHERE tablename = 'traps';

-- 5. SI aucune politique n'existe, la crÃ©er:
DROP POLICY IF EXISTS "Allow all operations on traps" ON traps;
CREATE POLICY "Allow all operations on traps" ON traps FOR ALL USING (true);

-- 6. VÃ©rifier les index
SELECT indexname, indexdef 
FROM pg_indexes 
WHERE tablename = 'traps';

-- 7. Nettoyer les piÃ¨ges expirÃ©s (optionnel)
UPDATE traps 
SET is_active = false 
WHERE expires_at < NOW() AND is_active = true;

-- 8. Voir les statistiques des piÃ¨ges
SELECT 
  trap_type,
  COUNT(*) as total,
  COUNT(*) FILTER (WHERE is_active = true) as actifs,
  COUNT(*) FILTER (WHERE is_active = false) as declenchÃ©s
FROM traps
GROUP BY trap_type;

-- 9. VÃ©rifier les dÃ©clencheurs (triggers)
SELECT 
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE event_object_table = 'traps';

-- 10. Test d'insertion manuelle (pour debug)
-- Remplacer les XXXXX par des valeurs rÃ©elles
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

-- 11. Voir les piÃ¨ges rÃ©cents avec dÃ©tails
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

-- 12. VÃ©rifier les Ã©vÃ©nements liÃ©s aux piÃ¨ges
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
-- RÃ‰SULTATS ATTENDUS
-- ============================================
-- 1. La table traps doit avoir ces colonnes:
--    - id, game_id, player_id, trap_type, latitude, longitude,
--      radius_meters, is_active, triggered_by, triggered_at,
--      expires_at, created_at, updated_at

-- 2. La table traps DOIT apparaÃ®tre dans supabase_realtime

-- 3. Il DOIT y avoir au moins une politique RLS permettant les opÃ©rations

-- 4. Les piÃ¨ges actifs doivent avoir expires_at > NOW()

-- ============================================
-- EN CAS DE PROBLÃˆME PERSISTANT
-- ============================================
-- RecrÃ©er complÃ¨tement le trigger d'expiration:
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

-- ============================================
-- TESTS DE PERFORMANCE
-- ============================================
-- VÃ©rifier les requÃªtes lentes sur la table traps
SELECT * FROM pg_stat_statements 
WHERE query LIKE '%traps%' 
ORDER BY mean_exec_time DESC 
LIMIT 10;

-- Analyser la table pour optimiser les requÃªtes
ANALYZE traps;

VACUUM traps;

