-- ============================================
-- AJOUT DES FONCTIONNALITÉS DE PIÈGES
-- ============================================
-- Migration pour ajouter :
-- 1. Option pour désactiver les pièges dans une partie
-- 2. Limitation : un seul piège par joueur par partie

-- 1. Ajouter la colonne pour activer/désactiver les pièges dans une partie
ALTER TABLE games 
ADD COLUMN IF NOT EXISTS traps_enabled BOOLEAN NOT NULL DEFAULT true;

-- Commentaire pour documentation
COMMENT ON COLUMN games.traps_enabled IS 'Si false, les pièges sont désactivés pour cette partie';

-- 2. Ajouter un index pour les jeux avec pièges activés
CREATE INDEX IF NOT EXISTS idx_games_traps_enabled ON games(traps_enabled) WHERE traps_enabled = true;

-- 3. Ajouter une contrainte pour limiter à un piège par joueur par partie
-- Cette contrainte empêche un joueur de placer plus d'un piège dans une même partie
ALTER TABLE traps 
DROP CONSTRAINT IF EXISTS unique_one_trap_per_player_per_game;

ALTER TABLE traps 
ADD CONSTRAINT unique_one_trap_per_player_per_game 
UNIQUE (game_id, player_id);

-- Commentaire pour documentation
COMMENT ON CONSTRAINT unique_one_trap_per_player_per_game ON traps IS 'Un joueur ne peut placer qu''un seul piège par partie';

-- 4. Fonction pour vérifier si les pièges sont activés avant d'en placer un
CREATE OR REPLACE FUNCTION check_traps_enabled_before_insert()
RETURNS TRIGGER AS $$
DECLARE
  traps_are_enabled BOOLEAN;
BEGIN
  -- Vérifier si les pièges sont activés pour cette partie
  SELECT traps_enabled INTO traps_are_enabled
  FROM games
  WHERE id = NEW.game_id;
  
  IF NOT traps_are_enabled THEN
    RAISE EXCEPTION 'Les pièges sont désactivés pour cette partie';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Créer le trigger qui empêche de placer des pièges si désactivés
DROP TRIGGER IF EXISTS trigger_check_traps_enabled ON traps;

CREATE TRIGGER trigger_check_traps_enabled
  BEFORE INSERT ON traps
  FOR EACH ROW
  EXECUTE FUNCTION check_traps_enabled_before_insert();

-- 6. Vérifier que tout fonctionne
DO $$
DECLARE
  column_exists BOOLEAN;
  constraint_exists BOOLEAN;
  trigger_exists BOOLEAN;
BEGIN
  -- Vérifier la colonne traps_enabled
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'games' AND column_name = 'traps_enabled'
  ) INTO column_exists;
  
  IF column_exists THEN
    RAISE NOTICE '✅ Colonne traps_enabled ajoutée à la table games';
  ELSE
    RAISE NOTICE '❌ ERREUR: Colonne traps_enabled non ajoutée';
  END IF;
  
  -- Vérifier la contrainte
  SELECT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'unique_one_trap_per_player_per_game'
    AND table_name = 'traps'
  ) INTO constraint_exists;
  
  IF constraint_exists THEN
    RAISE NOTICE '✅ Contrainte unique_one_trap_per_player_per_game ajoutée';
  ELSE
    RAISE NOTICE '❌ ERREUR: Contrainte non ajoutée';
  END IF;
  
  -- Vérifier le trigger
  SELECT EXISTS (
    SELECT 1 FROM information_schema.triggers
    WHERE trigger_name = 'trigger_check_traps_enabled'
    AND event_object_table = 'traps'
  ) INTO trigger_exists;
  
  IF trigger_exists THEN
    RAISE NOTICE '✅ Trigger trigger_check_traps_enabled créé';
  ELSE
    RAISE NOTICE '❌ ERREUR: Trigger non créé';
  END IF;
END $$;

-- ============================================
-- TESTS (optionnel - décommenter pour tester)
-- ============================================

/*
-- Test 1: Créer une partie avec pièges désactivés
INSERT INTO games (code, host_id, status, traps_enabled)
VALUES ('TEST01', 'test-host', 'lobby', false);

-- Test 2: Essayer de placer un piège (devrait échouer)
-- Ceci devrait retourner une erreur "Les pièges sont désactivés pour cette partie"
INSERT INTO traps (game_id, player_id, trap_type, latitude, longitude, expires_at)
SELECT 
  id,
  'test-player-id',
  'radar_jam',
  48.8566,
  2.3522,
  NOW() + INTERVAL '10 minutes'
FROM games WHERE code = 'TEST01';

-- Test 3: Créer une partie avec pièges activés
INSERT INTO games (code, host_id, status, traps_enabled)
VALUES ('TEST02', 'test-host-2', 'lobby', true);

-- Test 4: Placer un premier piège (devrait réussir)
INSERT INTO traps (game_id, player_id, trap_type, latitude, longitude, expires_at)
SELECT 
  id,
  'test-player-id-2',
  'radar_jam',
  48.8566,
  2.3522,
  NOW() + INTERVAL '10 minutes'
FROM games WHERE code = 'TEST02';

-- Test 5: Essayer de placer un deuxième piège (devrait échouer)
-- Ceci devrait retourner une erreur de violation de contrainte unique
INSERT INTO traps (game_id, player_id, trap_type, latitude, longitude, expires_at)
SELECT 
  id,
  'test-player-id-2',
  'invisibility',
  48.8570,
  2.3522,
  NOW() + INTERVAL '10 minutes'
FROM games WHERE code = 'TEST02';

-- Nettoyer les données de test
DELETE FROM traps WHERE player_id IN ('test-player-id', 'test-player-id-2');
DELETE FROM games WHERE code IN ('TEST01', 'TEST02');
*/

-- ============================================
-- ROLLBACK (en cas de besoin)
-- ============================================
/*
DROP TRIGGER IF EXISTS trigger_check_traps_enabled ON traps;
DROP FUNCTION IF EXISTS check_traps_enabled_before_insert();
ALTER TABLE traps DROP CONSTRAINT IF EXISTS unique_one_trap_per_player_per_game;
ALTER TABLE games DROP COLUMN IF EXISTS traps_enabled;
*/
