-- L'auth anonyme Supabase n'est PAS encore activée sur ce projet
-- (auth.uid() = null pour tous les clients tant que ce n'est pas fait,
-- vérifié via POST /auth/v1/signup -> "anonymous_provider_disabled").
-- Tant que ce n'est pas activé, le frontend retombe sur l'ancien UUID local
-- non vérifiable -> on garde des policies fonctionnelles (scope = "la partie
-- existe") plutôt que des policies strictes qui bloqueraient tout le monde.
--
-- À REPASSER en scope "participants" (voir migration
-- enable_real_per_player_rls_via_auth_uid, à ré-appliquer telle quelle) une
-- fois l'auth anonyme activée dans Dashboard > Authentication > Settings >
-- "Allow anonymous sign-ins".

DROP POLICY IF EXISTS "game_players_update_same_game" ON public.game_players;
DROP POLICY IF EXISTS "game_players_delete_same_game" ON public.game_players;

CREATE POLICY "game_players_update_existing_games" ON public.game_players
FOR UPDATE
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_players.game_id))
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_players.game_id));

CREATE POLICY "game_players_delete_existing_games" ON public.game_players
FOR DELETE
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_players.game_id));

DROP POLICY IF EXISTS "games_update_participants" ON public.games;
CREATE POLICY "games_update_open" ON public.games
FOR UPDATE
USING (true);

DROP POLICY IF EXISTS "traps_insert_participants" ON public.traps;
DROP POLICY IF EXISTS "traps_update_participants" ON public.traps;

CREATE POLICY "traps_insert_existing_games" ON public.traps
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = traps.game_id));

CREATE POLICY "traps_update_existing_games" ON public.traps
FOR UPDATE
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = traps.game_id));

DROP POLICY IF EXISTS "game_events_insert_participants" ON public.game_events;
CREATE POLICY "game_events_insert_existing_games" ON public.game_events
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_events.game_id));

DROP POLICY IF EXISTS "trap_effects_all_participants" ON public.trap_effects;
CREATE POLICY "trap_effects_all_existing_games" ON public.trap_effects
FOR ALL
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = trap_effects.game_id))
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = trap_effects.game_id));
