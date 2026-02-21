-- ============================================
-- GAME MODES & TEAMS SYSTEM
-- Added: 2026-02-19
-- ============================================

-- ============================================
-- ALTER GAMES TABLE - Add game mode support
-- ============================================

ALTER TABLE games ADD COLUMN IF NOT EXISTS game_mode VARCHAR(30) DEFAULT 'classic' 
  CHECK (game_mode IN ('classic', 'teaming', 'battle_royale'));

ALTER TABLE games ADD COLUMN IF NOT EXISTS br_hunter_count INTEGER DEFAULT 1;

-- Create index for game mode queries
CREATE INDEX IF NOT EXISTS idx_games_mode ON games(game_mode);

-- ============================================
-- CREATE TEAMS TABLE - For Teaming & BR modes
-- ============================================

CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  team_name VARCHAR(100) NOT NULL,
  team_type VARCHAR(20) NOT NULL CHECK (team_type IN ('hunters', 'prey', 'dynamic')),
  team_color VARCHAR(7) NOT NULL DEFAULT '#FF0000', -- hex color
  score INTEGER DEFAULT 0,
  description TEXT,
  created_by UUID REFERENCES game_players(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Ensure team names are unique per game
  UNIQUE(game_id, team_name)
);

-- Indexes for team queries
CREATE INDEX IF NOT EXISTS idx_teams_game_id ON teams(game_id);
CREATE INDEX IF NOT EXISTS idx_teams_type ON teams(team_type);
CREATE INDEX IF NOT EXISTS idx_teams_game_type ON teams(game_id, team_type);

-- ============================================
-- ALTER GAME_PLAYERS TABLE - Add team support
-- ============================================

ALTER TABLE game_players ADD COLUMN IF NOT EXISTS team_id UUID REFERENCES teams(id) ON DELETE SET NULL;
ALTER TABLE game_players ADD COLUMN IF NOT EXISTS team_type VARCHAR(20) CHECK (team_type IN ('hunters', 'prey') OR team_type IS NULL);
ALTER TABLE game_players ADD COLUMN IF NOT EXISTS role_in_team VARCHAR(50) DEFAULT 'standard';

-- BR-specific columns
ALTER TABLE game_players ADD COLUMN IF NOT EXISTS captured_at TIMESTAMPTZ;
ALTER TABLE game_players ADD COLUMN IF NOT EXISTS hunter_since TIMESTAMPTZ;
ALTER TABLE game_players ADD COLUMN IF NOT EXISTS br_elimination_order INTEGER;

-- Indexes for team queries
CREATE INDEX IF NOT EXISTS idx_players_team_id ON game_players(team_id);
CREATE INDEX IF NOT EXISTS idx_players_team_type ON game_players(team_type);
CREATE INDEX IF NOT EXISTS idx_players_game_team ON game_players(game_id, team_id);
CREATE INDEX IF NOT EXISTS idx_players_captured_at ON game_players(captured_at) WHERE captured_at IS NOT NULL;

-- ============================================
-- SEED FUN TEAM NAMES (stored as metadata)
-- ============================================
-- These can be used as suggestions for team name generation

CREATE TABLE IF NOT EXISTS team_name_templates (
  id SERIAL PRIMARY KEY,
  category VARCHAR(50),
  name VARCHAR(100),
  emoji VARCHAR(10),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert fun team names
INSERT INTO team_name_templates (category, name, emoji) VALUES
  -- Hunters
  ('hunters', 'Shadow Reapers', '🔪'),
  ('hunters', 'Neon Predators', '🐺'),
  ('hunters', 'Razor Squad', '⚡'),
  ('hunters', 'Void Hunters', '🌑'),
  ('hunters', 'Crimson Legion', '🔴'),
  ('hunters', 'Silent Operators', '👻'),
  ('hunters', 'Apex Predators', '🦅'),
  ('hunters', 'Cyber Enforcers', '🤖'),
  
  -- Prey
  ('prey', 'Echo Runners', '💨'),
  ('prey', 'Ghost Protocol', '👁️'),
  ('prey', 'Nexus Survivors', '🛡️'),
  ('prey', 'Void Escapists', '💫'),
  ('prey', 'Neon Nomads', '🏃'),
  ('prey', 'Ethereal Phantoms', '✨'),
  ('prey', 'cyber Rebels', '🔥'),
  ('prey', 'Digital Ghosts', '👻')
ON CONFLICT DO NOTHING;

-- ============================================
-- FUNCTION: Get available team for joining
-- ============================================

CREATE OR REPLACE FUNCTION get_available_teams(p_game_id UUID, p_team_type VARCHAR)
RETURNS TABLE (
  team_id UUID,
  team_name VARCHAR,
  team_color VARCHAR,
  team_type VARCHAR,
  player_count BIGINT,
  description TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    t.id,
    t.team_name,
    t.team_color,
    t.team_type,
    COUNT(gp.id) as player_count,
    t.description
  FROM teams t
  LEFT JOIN game_players gp ON gp.team_id = t.id
  WHERE t.game_id = p_game_id AND t.team_type = p_team_type
  GROUP BY t.id
  ORDER BY t.created_at ASC;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: Create new team dynamically
-- ============================================

CREATE OR REPLACE FUNCTION create_dynamic_team(
  p_game_id UUID,
  p_team_name VARCHAR,
  p_team_type VARCHAR,
  p_team_color VARCHAR,
  p_created_by UUID
)
RETURNS UUID AS $$
DECLARE
  v_team_id UUID;
BEGIN
  -- Check if team name already exists in this game
  IF EXISTS (SELECT 1 FROM teams WHERE game_id = p_game_id AND team_name = p_team_name) THEN
    RAISE EXCEPTION 'Team name already exists in this game';
  END IF;
  
  -- Create team
  INSERT INTO teams (game_id, team_name, team_type, team_color, created_by)
  VALUES (p_game_id, p_team_name, p_team_type, p_team_color, p_created_by)
  RETURNING id INTO v_team_id;
  
  RETURN v_team_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: Transform prey to hunter (BR mode)
-- ============================================

CREATE OR REPLACE FUNCTION transform_prey_to_hunter(
  p_player_id UUID,
  p_new_team_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_game_id UUID;
BEGIN
  -- Get game_id and mark transformation
  UPDATE game_players
  SET 
    hunter_since = NOW(),
    captured_at = NOW(),
    role = 'hunter',
    team_id = p_new_team_id,
    team_type = 'hunters'
  WHERE id = p_player_id
  RETURNING game_id INTO v_game_id;
  
  -- Set elimination order for BR mode
  UPDATE game_players
  SET br_elimination_order = (
    SELECT COUNT(*) + 1 FROM game_players 
    WHERE game_id = v_game_id AND captured_at IS NOT NULL
  )
  WHERE id = p_player_id;
  
  RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
  RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- REALTIME SUBSCRIPTIONS for teams
-- ============================================

-- Teams changes
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for all users" ON teams FOR SELECT USING (true);
CREATE POLICY "Enable insert for game participants" ON teams FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM games WHERE id = game_id AND status = 'lobby'
  )
);
CREATE POLICY "Enable update for team creator" ON teams FOR UPDATE USING (
  created_by = auth.uid() OR created_by IS NULL
);

-- ============================================
-- FUNCTION: Get team stats (for leaderboard)
-- ============================================

CREATE OR REPLACE FUNCTION get_team_stats(p_team_id UUID)
RETURNS TABLE (
  team_id UUID,
  team_name VARCHAR,
  total_players BIGINT,
  team_score INTEGER,
  captures_total BIGINT,
  members JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    t.id,
    t.team_name,
    COUNT(DISTINCT CASE WHEN gp.role IS NOT NULL THEN gp.id END)::BIGINT,
    t.score,
    COUNT(DISTINCT CASE WHEN te.event_type = 'capture' THEN te.id END)::BIGINT,
    JSONB_AGG(
      JSONB_BUILD_OBJECT(
        'id', gp.id,
        'name', gp.player_name,
        'role', gp.role,
        'status', gp.status
      )
    ) FILTER (WHERE gp.id IS NOT NULL)
  FROM teams t
  LEFT JOIN game_players gp ON gp.team_id = t.id
  LEFT JOIN game_events te ON te.player_id = gp.id AND te.event_type = 'capture'
  WHERE t.id = p_team_id
  GROUP BY t.id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- MIGRATIONS COMPLETED
-- ============================================
-- Run with: supabase migration up
-- Or manually in Supabase SQL editor
