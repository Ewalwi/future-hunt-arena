-- Le frontend utilise désormais l'auth anonyme Supabase (auth.uid()) comme
-- session_id (avec repli local si l'auth anonyme n'est pas activée côté
-- dashboard). On peut donc enfin scoper les policies par joueur réel.

CREATE OR REPLACE FUNCTION public.get_my_session_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE((select auth.uid())::text, 'public');
$$;

-- game_players : retour au scope "participant réel de la partie"
DROP POLICY IF EXISTS "game_players_update_existing_games" ON public.game_players;
DROP POLICY IF EXISTS "game_players_delete_existing_games" ON public.game_players;

CREATE POLICY "game_players_update_same_game" ON public.game_players
FOR UPDATE
USING (game_id IN (SELECT public.get_my_game_ids()))
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

CREATE POLICY "game_players_delete_same_game" ON public.game_players
FOR DELETE
USING (game_id IN (SELECT public.get_my_game_ids()));

-- games
DROP POLICY IF EXISTS "games_update_open" ON public.games;
CREATE POLICY "games_update_participants" ON public.games
FOR UPDATE
USING (id IN (SELECT public.get_my_game_ids()));

-- traps
DROP POLICY IF EXISTS "traps_insert_existing_games" ON public.traps;
DROP POLICY IF EXISTS "traps_update_existing_games" ON public.traps;

CREATE POLICY "traps_insert_participants" ON public.traps
FOR INSERT
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

CREATE POLICY "traps_update_participants" ON public.traps
FOR UPDATE
USING (game_id IN (SELECT public.get_my_game_ids()));

-- game_events
DROP POLICY IF EXISTS "game_events_insert_existing_games" ON public.game_events;
CREATE POLICY "game_events_insert_participants" ON public.game_events
FOR INSERT
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

-- trap_effects
DROP POLICY IF EXISTS "trap_effects_all_existing_games" ON public.trap_effects;
CREATE POLICY "trap_effects_all_participants" ON public.trap_effects
FOR ALL
USING (game_id IN (SELECT public.get_my_game_ids()))
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));
