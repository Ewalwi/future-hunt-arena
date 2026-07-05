-- Auth anonyme Supabase confirmée active (testée via POST /auth/v1/signup ->
-- token JWT valide reçu) et validée bout-en-bout via l'API REST (un joueur
-- peut modifier sa propre ligne, un autre joueur non participant ne peut pas).
-- On repasse définitivement en scope "participants réels" (auth.uid()).

DROP POLICY IF EXISTS "game_players_update_existing_games" ON public.game_players;
DROP POLICY IF EXISTS "game_players_delete_existing_games" ON public.game_players;

CREATE POLICY "game_players_update_same_game" ON public.game_players
FOR UPDATE
USING (game_id IN (SELECT public.get_my_game_ids()))
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

CREATE POLICY "game_players_delete_same_game" ON public.game_players
FOR DELETE
USING (game_id IN (SELECT public.get_my_game_ids()));

DROP POLICY IF EXISTS "games_update_open" ON public.games;
CREATE POLICY "games_update_participants" ON public.games
FOR UPDATE
USING (id IN (SELECT public.get_my_game_ids()));

DROP POLICY IF EXISTS "traps_insert_existing_games" ON public.traps;
DROP POLICY IF EXISTS "traps_update_existing_games" ON public.traps;

CREATE POLICY "traps_insert_participants" ON public.traps
FOR INSERT
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

CREATE POLICY "traps_update_participants" ON public.traps
FOR UPDATE
USING (game_id IN (SELECT public.get_my_game_ids()));

DROP POLICY IF EXISTS "game_events_insert_existing_games" ON public.game_events;
CREATE POLICY "game_events_insert_participants" ON public.game_events
FOR INSERT
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));

DROP POLICY IF EXISTS "trap_effects_all_existing_games" ON public.trap_effects;
CREATE POLICY "trap_effects_all_participants" ON public.trap_effects
FOR ALL
USING (game_id IN (SELECT public.get_my_game_ids()))
WITH CHECK (game_id IN (SELECT public.get_my_game_ids()));
