-- ============================================
-- TEST COMPLET DU SYSTÈME DE PIÈGES
-- ============================================
-- Exécuter ce script dans Supabase SQL Editor
-- pour valider que le système fonctionne correctement

-- ============================================
-- PARTIE 1: VÉRIFICATIONS PRÉ-TEST
-- ============================================

-- 1.1 Vérifier que traps est dans supabase_realtime
DO $$
DECLARE
  trap_in_realtime BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND tablename = 'traps'
  ) INTO trap_in_realtime;
  
  IF trap_in_realtime THEN
    RAISE NOTICE '✅ La table traps est dans supabase_realtime';
  ELSE
    RAISE NOTICE '❌ ERREUR: La table traps N''EST PAS dans supabase_realtime';
    RAISE NOTICE 'Exécuter: ALTER PUBLICATION supabase_realtime ADD TABLE traps;';
  END IF;
END $$;

-- 1.2 Vérifier les politiques RLS
DO $$
DECLARE
  policy_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies 
  WHERE tablename = 'traps';
  
  IF policy_count > 0 THEN
    RAISE NOTICE '✅ Trouvé % politique(s) RLS sur traps', policy_count;
  ELSE
    RAISE NOTICE '❌ ERREUR: Aucune politique RLS sur traps';
    RAISE NOTICE 'Exécuter: CREATE POLICY "Allow all operations on traps" ON traps FOR ALL USING (true);';
  END IF;
END $$;

-- 1.3 Vérifier les triggers
SELECT 
  trigger_name,
  event_manipulation,
  CASE 
    WHEN trigger_name = 'trigger_update_trap_status' THEN '✅'
    ELSE '⚠️'
  END as status
FROM information_schema.triggers
WHERE event_object_table = 'traps';

-- ============================================
-- PARTIE 2: TEST DE FONCTIONNALITÉ
-- ============================================

-- 2.1 Créer une partie de test
INSERT INTO games (code, host_id, status)
VALUES ('TEST99', 'test-host-session', 'playing')
RETURNING id, code;

-- Stocker l'ID de la partie (remplacer dans les requêtes suivantes)
-- GAME_ID = [copier l'id retourné ci-dessus]

-- 2.2 Créer 2 joueurs (1 proie, 1 chasseur)
INSERT INTO game_players (game_id, session_id, player_name, role, status, latitude, longitude)
SELECT 
  (SELECT id FROM games WHERE code = 'TEST99'),
  'session-prey-test',
  'Test Proie',
  'prey',
  'alive',
  48.8566,
  2.3522
UNION ALL
SELECT 
  (SELECT id FROM games WHERE code = 'TEST99'),
  'session-hunter-test',
  'Test Chasseur',
  'hunter',
  'alive',
  48.8570,  -- 50m au nord
  2.3522
RETURNING id, player_name, role, latitude, longitude;

-- 2.3 Placer un piège comme la proie
INSERT INTO traps (
  game_id,
  player_id,
  trap_type,
  latitude,
  longitude,
  radius_meters,
  expires_at
)
SELECT 
  (SELECT id FROM games WHERE code = 'TEST99'),
  (SELECT id FROM game_players WHERE session_id = 'session-prey-test'),
  'radar_jam',
  48.8568,  -- Entre la proie et le chasseur
  2.3522,
  50,
  NOW() + INTERVAL '10 minutes'
RETURNING 
  id,
  trap_type,
  latitude,
  longitude,
  radius_meters,
  is_active,
  expires_at;

-- 2.4 Vérifier que le piège est actif
SELECT 
  'Piège Actif' as test,
  COUNT(*) as count,
  CASE 
    WHEN COUNT(*) > 0 THEN '✅ PASS'
    ELSE '❌ FAIL'
  END as result
FROM traps
WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99')
AND is_active = true;

-- 2.5 Simuler le chasseur qui s'approche du piège
-- Calculer la distance entre le chasseur et le piège
SELECT 
  'Distance Chasseur-Piège' as test,
  ROUND(
    calculate_distance(
      (SELECT latitude FROM game_players WHERE session_id = 'session-hunter-test'),
      (SELECT longitude FROM game_players WHERE session_id = 'session-hunter-test'),
      t.latitude,
      t.longitude
    )
  ) as distance_meters,
  t.radius_meters,
  CASE 
    WHEN calculate_distance(
      (SELECT latitude FROM game_players WHERE session_id = 'session-hunter-test'),
      (SELECT longitude FROM game_players WHERE session_id = 'session-hunter-test'),
      t.latitude,
      t.longitude
    ) <= t.radius_meters THEN '✅ Dans le rayon'
    ELSE '❌ Hors du rayon'
  END as result
FROM traps t
WHERE t.game_id = (SELECT id FROM games WHERE code = 'TEST99')
AND t.is_active = true;

-- 2.6 Déclencher manuellement le piège
UPDATE traps
SET 
  is_active = false,
  triggered_by = (SELECT id FROM game_players WHERE session_id = 'session-hunter-test'),
  triggered_at = NOW()
WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99')
AND is_active = true
RETURNING 
  'Déclenchement Piège' as test,
  trap_type,
  triggered_at,
  '✅ PASS' as result;

-- 2.7 Vérifier que le piège a été désactivé
SELECT 
  'Piège Désactivé' as test,
  COUNT(*) as inactive_count,
  CASE 
    WHEN COUNT(*) > 0 THEN '✅ PASS'
    ELSE '❌ FAIL'
  END as result
FROM traps
WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99')
AND is_active = false
AND triggered_at IS NOT NULL;

-- 2.8 Créer un événement de déclenchement
INSERT INTO game_events (game_id, player_id, event_type, message, data)
SELECT 
  (SELECT id FROM games WHERE code = 'TEST99'),
  (SELECT id FROM game_players WHERE session_id = 'session-hunter-test'),
  'trap_triggered',
  'Piège radar_jam déclenché !',
  jsonb_build_object(
    'trap_id', t.id,
    'trap_type', t.trap_type,
    'distance', 25
  )
FROM traps t
WHERE t.game_id = (SELECT id FROM games WHERE code = 'TEST99')
LIMIT 1
RETURNING event_type, message, '✅ Événement créé' as result;

-- ============================================
-- PARTIE 3: VÉRIFICATIONS POST-TEST
-- ============================================

-- 3.1 Résumé de la partie de test
SELECT 
  g.code as game_code,
  g.status,
  COUNT(DISTINCT p.id) as players,
  COUNT(DISTINCT t.id) as total_traps,
  COUNT(DISTINCT t.id) FILTER (WHERE t.is_active = true) as active_traps,
  COUNT(DISTINCT t.id) FILTER (WHERE t.is_active = false) as triggered_traps,
  COUNT(DISTINCT e.id) as events
FROM games g
LEFT JOIN game_players p ON p.game_id = g.id
LEFT JOIN traps t ON t.game_id = g.id
LEFT JOIN game_events e ON e.game_id = g.id
WHERE g.code = 'TEST99'
GROUP BY g.id, g.code, g.status;

-- 3.2 Détails des pièges de test
SELECT 
  t.trap_type,
  t.is_active,
  t.latitude,
  t.longitude,
  t.radius_meters,
  t.triggered_at,
  CASE 
    WHEN t.is_active THEN '🟢 Actif'
    WHEN t.triggered_at IS NOT NULL THEN '🔴 Déclenché'
    ELSE '⚪ Expiré'
  END as status,
  p.player_name as placed_by,
  tp.player_name as triggered_by
FROM traps t
JOIN game_players p ON t.player_id = p.id
LEFT JOIN game_players tp ON t.triggered_by = tp.id
WHERE t.game_id = (SELECT id FROM games WHERE code = 'TEST99');

-- 3.3 Événements de test
SELECT 
  event_type,
  message,
  p.player_name,
  created_at
FROM game_events e
LEFT JOIN game_players p ON e.player_id = p.id
WHERE e.game_id = (SELECT id FROM games WHERE code = 'TEST99')
ORDER BY created_at DESC;

-- ============================================
-- PARTIE 4: NETTOYAGE
-- ============================================

-- ⚠️ Décommenter ces lignes pour nettoyer les données de test
/*
DELETE FROM game_events WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99');
DELETE FROM traps WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99');
DELETE FROM game_players WHERE game_id = (SELECT id FROM games WHERE code = 'TEST99');
DELETE FROM games WHERE code = 'TEST99';
SELECT 'Données de test nettoyées' as status;
*/

-- ============================================
-- RÉSULTAT ATTENDU
-- ============================================
-- Tous les tests doivent afficher "✅ PASS"
-- Si un test affiche "❌ FAIL", vérifier la configuration

-- ============================================
-- EN CAS D'ÉCHEC
-- ============================================
-- 1. Vérifier que traps est dans supabase_realtime
-- 2. Vérifier les politiques RLS
-- 3. Vérifier que la fonction calculate_distance existe
-- 4. Vérifier que les triggers sont actifs
-- 5. Consulter TRAP_DEBUG.md pour plus de détails
