-- Les policies précédentes provoquaient une récursion infinie car elles
-- faisaient un SELECT sur game_players à l'intérieur d'une policy de
-- game_players (Postgres refuse ce pattern direct).
-- Fix: fonction SECURITY DEFINER qui retourne les game_id du joueur courant,
-- en bypassant la RLS pour cette sous-requête interne.

CREATE OR REPLACE FUNCTION public.get_my_game_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT game_id FROM public.game_players WHERE session_id = public.get_my_session_id();
$$;

-- game_players
DROP POLICY IF EXISTS "game_players_update_same_game" ON public.game_players;
DROP POLICY IF EXISTS "game_players_delete_same_game" ON public.game_players;

CREATE POLICY "game_players_update_same_game" ON public.game_players
FOR UPDATE
USING (game_id IN (SELECT public.get_my_game_ids()))
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

CREATE POLICY "game_players_delete_same_game" ON public.game_players
FOR DELETE
USING (game_id IN (SELECT public.get_my_game_ids()));

-- games
DROP POLICY IF EXISTS "games_update_participants" ON public.games;
CREATE POLICY "games_update_participants" ON public.games
FOR UPDATE
USING (id IN (SELECT public.get_my_game_ids()));

-- traps
DROP POLICY IF EXISTS "traps_insert_participants" ON public.traps;
DROP POLICY IF EXISTS "traps_update_participants" ON public.traps;

CREATE POLICY "traps_insert_participants" ON public.traps
FOR INSERT
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

CREATE POLICY "traps_update_participants" ON public.traps
FOR UPDATE
USING (game_id IN (SELECT public.get_my_game_ids()));

-- game_events
DROP POLICY IF EXISTS "game_events_insert_participants" ON public.game_events;
CREATE POLICY "game_events_insert_participants" ON public.game_events
FOR INSERT
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

-- trap_effects
DROP POLICY IF EXISTS "trap_effects_all_participants" ON public.trap_effects;
CREATE POLICY "trap_effects_all_participants" ON public.trap_effects
FOR ALL
USING (game_id IN (SELECT public.get_my_game_ids()))
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));
