-- Table des parties
CREATE TABLE public.games (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  host_id UUID NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'playing', 'finished')),
  duration_minutes INTEGER NOT NULL DEFAULT 120,
  started_at TIMESTAMP WITH TIME ZONE,
  ends_at TIMESTAMP WITH TIME ZONE,
  winner_id UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table des joueurs dans une partie
CREATE TABLE public.game_players (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  player_name VARCHAR(50) NOT NULL,
  session_id UUID NOT NULL,
  role VARCHAR(20) DEFAULT 'waiting' CHECK (role IN ('waiting', 'hunter', 'prey')),
  status VARCHAR(20) NOT NULL DEFAULT 'alive' CHECK (status IN ('alive', 'eliminated', 'winner')),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  last_position_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(game_id, session_id)
);

-- Table des pièges
CREATE TABLE public.traps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.game_players(id) ON DELETE CASCADE,
  trap_type VARCHAR(30) NOT NULL CHECK (trap_type IN ('fake_position', 'radar_jam', 'decoy', 'speed_boost', 'invisibility')),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 50,
  is_active BOOLEAN NOT NULL DEFAULT true,
  triggered_by UUID REFERENCES public.game_players(id),
  triggered_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table des événements de jeu (pour notifications)
CREATE TABLE public.game_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  event_type VARCHAR(50) NOT NULL,
  message TEXT NOT NULL,
  player_id UUID REFERENCES public.game_players(id),
  data JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Activer RLS
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_events ENABLE ROW LEVEL SECURITY;

-- Policies pour games (public read/write pour le jeu anonyme)
CREATE POLICY "Anyone can view games" ON public.games FOR SELECT USING (true);
CREATE POLICY "Anyone can create games" ON public.games FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update games" ON public.games FOR UPDATE USING (true);

-- Policies pour game_players
CREATE POLICY "Anyone can view players" ON public.game_players FOR SELECT USING (true);
CREATE POLICY "Anyone can join games" ON public.game_players FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update players" ON public.game_players FOR UPDATE USING (true);
CREATE POLICY "Anyone can leave games" ON public.game_players FOR DELETE USING (true);

-- Policies pour traps
CREATE POLICY "Anyone can view traps" ON public.traps FOR SELECT USING (true);
CREATE POLICY "Anyone can create traps" ON public.traps FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update traps" ON public.traps FOR UPDATE USING (true);

-- Policies pour events
CREATE POLICY "Anyone can view events" ON public.game_events FOR SELECT USING (true);
CREATE POLICY "Anyone can create events" ON public.game_events FOR INSERT WITH CHECK (true);

-- Activer Realtime pour toutes les tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.games;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.traps;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_events;

-- Fonction pour générer un code de partie
CREATE OR REPLACE FUNCTION generate_game_code()
RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;