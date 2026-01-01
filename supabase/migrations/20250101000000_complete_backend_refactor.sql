-- ============================================
-- MANHUNT GAME - COMPLETE BACKEND REFACTOR
-- ============================================

-- Enable pgcrypto to use gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Drop existing tables if they exist
DROP TABLE IF EXISTS game_events CASCADE;
DROP TABLE IF EXISTS traps CASCADE;
DROP TABLE IF EXISTS game_players CASCADE;
DROP TABLE IF EXISTS games CASCADE;

-- Drop existing functions
DROP FUNCTION IF EXISTS generate_game_code CASCADE;
DROP FUNCTION IF EXISTS check_game_timeout CASCADE;
DROP FUNCTION IF EXISTS update_trap_status CASCADE;
DROP FUNCTION IF EXISTS check_trap_triggers CASCADE;

-- ============================================
-- GAMES TABLE
-- ============================================
CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(6) UNIQUE NOT NULL,
  host_id VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'playing', 'finished')),
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  hunter_vision_radius_meters INTEGER NOT NULL DEFAULT 100,
  started_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  winner_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_games_code ON games(code);
CREATE INDEX idx_games_status ON games(status);
CREATE INDEX idx_games_host_id ON games(host_id);
CREATE INDEX idx_games_ends_at ON games(ends_at) WHERE status = 'playing';

-- ============================================
-- GAME PLAYERS TABLE
-- ============================================
CREATE TABLE game_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  session_id VARCHAR(255) NOT NULL,
  player_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'waiting' CHECK (role IN ('waiting', 'hunter', 'prey')),
  status VARCHAR(20) NOT NULL DEFAULT 'alive' CHECK (status IN ('alive', 'eliminated', 'winner')),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  position_accuracy DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  speed DOUBLE PRECISION,
  last_position_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(game_id, session_id)
);

-- Indexes for geospatial queries and performance
CREATE INDEX idx_players_game_id ON game_players(game_id);
CREATE INDEX idx_players_session_id ON game_players(session_id);
CREATE INDEX idx_players_role ON game_players(role);
CREATE INDEX idx_players_status ON game_players(status);
CREATE INDEX idx_players_position ON game_players(latitude, longitude) WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
CREATE INDEX idx_players_last_position_at ON game_players(last_position_at);

-- ============================================
-- TRAPS TABLE
-- ============================================
CREATE TABLE traps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
  trap_type VARCHAR(50) NOT NULL CHECK (trap_type IN ('fake_position', 'radar_jam', 'decoy', 'speed_boost', 'invisibility')),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT true,
  triggered_by UUID REFERENCES game_players(id) ON DELETE SET NULL,
  triggered_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for trap queries
CREATE INDEX idx_traps_game_id ON traps(game_id);
CREATE INDEX idx_traps_player_id ON traps(player_id);
CREATE INDEX idx_traps_is_active ON traps(is_active) WHERE is_active = true;
CREATE INDEX idx_traps_expires_at ON traps(expires_at) WHERE is_active = true;
CREATE INDEX idx_traps_position ON traps(latitude, longitude) WHERE is_active = true;

-- ============================================
-- GAME EVENTS TABLE
-- ============================================
CREATE TABLE game_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID REFERENCES game_players(id) ON DELETE SET NULL,
  event_type VARCHAR(50) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for event queries
CREATE INDEX idx_events_game_id ON game_events(game_id);
CREATE INDEX idx_events_created_at ON game_events(created_at DESC);
CREATE INDEX idx_events_type ON game_events(event_type);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Generate unique game code
CREATE OR REPLACE FUNCTION generate_game_code()
RETURNS VARCHAR(6) AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result VARCHAR(6) := '';
  i INTEGER;
  random_index INTEGER;
BEGIN
  FOR i IN 1..6 LOOP
    random_index := floor(random() * length(chars))::INTEGER + 1;
    result := result || substring(chars, random_index, 1);
  END LOOP;
  
  -- Ensure uniqueness
  IF EXISTS (SELECT 1 FROM games WHERE code = result) THEN
    RETURN generate_game_code();
  END IF;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Auto-expire traps
CREATE OR REPLACE FUNCTION update_trap_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Deactivate expired traps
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

-- Auto-finish games when time is up
CREATE OR REPLACE FUNCTION check_game_timeout()
RETURNS void AS $$
DECLARE
  game_record RECORD;
  prey_player_id UUID;
BEGIN
  FOR game_record IN 
    SELECT id, ends_at 
    FROM games 
    WHERE status = 'playing' 
    AND ends_at IS NOT NULL 
    AND ends_at <= NOW()
  LOOP
    -- Find the prey player
    SELECT id INTO prey_player_id
    FROM game_players
    WHERE game_id = game_record.id 
    AND role = 'prey' 
    AND status = 'alive'
    LIMIT 1;
    
    -- If prey survived, they win
    IF prey_player_id IS NOT NULL THEN
      UPDATE game_players
      SET status = 'winner', updated_at = NOW()
      WHERE id = prey_player_id;
      
      UPDATE game_players
      SET status = 'eliminated', updated_at = NOW()
      WHERE game_id = game_record.id 
      AND id != prey_player_id;
      
      UPDATE games
      SET status = 'finished', winner_id = prey_player_id, updated_at = NOW()
      WHERE id = game_record.id;
      
      INSERT INTO game_events (game_id, player_id, event_type, message)
      VALUES (game_record.id, prey_player_id, 'game_finished', 'La proie a survécu et remporte la partie !');
    ELSE
      -- No winner (prey was already captured or all eliminated)
      UPDATE games
      SET status = 'finished', updated_at = NOW()
      WHERE id = game_record.id;
      
      INSERT INTO game_events (game_id, event_type, message)
      VALUES (game_record.id, 'game_finished', 'Partie terminée - Temps écoulé');
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Calculate distance between two GPS coordinates (Haversine formula)
CREATE OR REPLACE FUNCTION calculate_distance(
  lat1 DOUBLE PRECISION,
  lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lon2 DOUBLE PRECISION
)
RETURNS DOUBLE PRECISION AS $$
DECLARE
  earth_radius DOUBLE PRECISION := 6371000; -- Earth radius in meters
  dlat DOUBLE PRECISION;
  dlon DOUBLE PRECISION;
  a DOUBLE PRECISION;
  c DOUBLE PRECISION;
BEGIN
  dlat := radians(lat2 - lat1);
  dlon := radians(lon2 - lon1);
  
  a := sin(dlat/2) * sin(dlat/2) + 
       cos(radians(lat1)) * cos(radians(lat2)) * 
       sin(dlon/2) * sin(dlon/2);
  
  c := 2 * atan2(sqrt(a), sqrt(1-a));
  
  RETURN earth_radius * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Check for trap triggers based on player position
CREATE OR REPLACE FUNCTION check_trap_triggers()
RETURNS void AS $$
DECLARE
  trap_record RECORD;
  player_record RECORD;
  distance DOUBLE PRECISION;
BEGIN
  FOR trap_record IN 
    SELECT * FROM traps 
    WHERE is_active = true 
    AND expires_at > NOW()
  LOOP
    FOR player_record IN
      SELECT * FROM game_players
      WHERE game_id = trap_record.game_id
      AND id != trap_record.player_id
      AND latitude IS NOT NULL
      AND longitude IS NOT NULL
      AND status = 'alive'
    LOOP
      distance := calculate_distance(
        trap_record.latitude,
        trap_record.longitude,
        player_record.latitude,
        player_record.longitude
      );
      
      IF distance <= trap_record.radius_meters THEN
        -- Trigger trap
        UPDATE traps
        SET 
          is_active = false,
          triggered_by = player_record.id,
          triggered_at = NOW(),
          updated_at = NOW()
        WHERE id = trap_record.id;
        
        -- Log event
        INSERT INTO game_events (game_id, player_id, event_type, message, data)
        VALUES (
          trap_record.game_id,
          player_record.id,
          'trap_triggered',
          'Piège ' || trap_record.trap_type || ' déclenché !',
          jsonb_build_object(
            'trap_id', trap_record.id,
            'trap_type', trap_record.trap_type,
            'distance', distance
          )
        );
      END IF;
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Update timestamps automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_games_updated_at
  BEFORE UPDATE ON games
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_players_updated_at
  BEFORE UPDATE ON game_players
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_traps_updated_at
  BEFORE UPDATE ON traps
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE traps ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_events ENABLE ROW LEVEL SECURITY;

-- Allow all operations for authenticated users (you can refine this based on your auth setup)
-- For now, we allow public access since we use session IDs

CREATE POLICY "Allow all operations on games" ON games FOR ALL USING (true);
CREATE POLICY "Allow all operations on game_players" ON game_players FOR ALL USING (true);
CREATE POLICY "Allow all operations on traps" ON traps FOR ALL USING (true);
CREATE POLICY "Allow all operations on game_events" ON game_events FOR ALL USING (true);

-- ============================================
-- REALTIME SUBSCRIPTIONS
-- ============================================

-- Enable realtime for all tables
ALTER PUBLICATION supabase_realtime ADD TABLE games;
ALTER PUBLICATION supabase_realtime ADD TABLE game_players;
ALTER PUBLICATION supabase_realtime ADD TABLE traps;
ALTER PUBLICATION supabase_realtime ADD TABLE game_events;

-- ============================================
-- SCHEDULED JOBS (using pg_cron extension)
-- ============================================

-- Note: You need to enable pg_cron extension in Supabase dashboard first
-- Then run these commands in the SQL editor:

-- Check for game timeouts every 10 seconds
-- SELECT cron.schedule('check-game-timeouts', '*/10 * * * * *', 'SELECT check_game_timeout();');

-- Check for trap triggers every 5 seconds
-- SELECT cron.schedule('check-trap-triggers', '*/5 * * * * *', 'SELECT check_trap_triggers();');

-- Expire old traps every minute
-- SELECT cron.schedule('expire-old-traps', '0 * * * *', 
--   'UPDATE traps SET is_active = false WHERE expires_at <= NOW() AND is_active = true;'
-- );

-- ============================================
-- SAMPLE DATA (OPTIONAL - for testing)
-- ============================================

-- Uncomment to insert sample data
-- INSERT INTO games (code, host_id, status) VALUES ('TEST01', 'session-host', 'lobby');
