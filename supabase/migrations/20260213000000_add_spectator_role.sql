-- Add 'spectator' to allowed roles for game_players
BEGIN;

-- Drop existing check constraint if present (name may be generated)
ALTER TABLE public.game_players DROP CONSTRAINT IF EXISTS game_players_role_check;

-- Ensure column type
ALTER TABLE public.game_players ALTER COLUMN role TYPE VARCHAR(20) USING role::varchar;

-- Recreate check constraint to include 'spectator'
ALTER TABLE public.game_players ADD CONSTRAINT game_players_role_check CHECK (role IN ('waiting', 'hunter', 'prey', 'spectator'));

COMMIT;
