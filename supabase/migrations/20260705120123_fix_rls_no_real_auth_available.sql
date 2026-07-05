-- CONSTAT : cette app n'utilise jamais supabase.auth.signInAnonymously().
-- session_id est un simple UUID généré côté client (localStorage), jamais lié
-- à un vrai JWT Supabase. Donc get_my_session_id() (qui lit request.jwt.claims)
-- retombe TOUJOURS sur 'public', qui ne matche jamais aucune ligne réelle.
-- Résultat : toutes les policies scopées par "session_id = get_my_session_id()"
-- ne matchent jamais rien, pour personne (échec silencieux, pas d'erreur).
--
-- Sans vraie authentification, on ne peut pas vérifier "qui" fait la requête.
-- On revient donc à un scope basé uniquement sur l'existence de la partie
-- (comme avant), qui est la seule chose vérifiable ici. La RLS reste activée
-- (conformité) mais les policies redeviennent fonctionnelles.

-- game_players
DROP POLICY IF EXISTS "game_players_update_same_game" ON public.game_players;
DROP POLICY IF EXISTS "game_players_delete_same_game" ON public.game_players;

CREATE POLICY "game_players_update_existing_games" ON public.game_players
FOR UPDATE
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_players.game_id))
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_players.game_id));

CREATE POLICY "game_players_delete_existing_games" ON public.game_players
FOR DELETE
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_players.game_id));

-- games
DROP POLICY IF EXISTS "games_update_participants" ON public.games;
CREATE POLICY "games_update_open" ON public.games
FOR UPDATE
USING (true);

-- traps
DROP POLICY IF EXISTS "traps_insert_participants" ON public.traps;
DROP POLICY IF EXISTS "traps_update_participants" ON public.traps;

CREATE POLICY "traps_insert_existing_games" ON public.traps
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = traps.game_id));

CREATE POLICY "traps_update_existing_games" ON public.traps
FOR UPDATE
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = traps.game_id));

-- game_events
DROP POLICY IF EXISTS "game_events_insert_participants" ON public.game_events;
CREATE POLICY "game_events_insert_existing_games" ON public.game_events
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = game_events.game_id));

-- trap_effects
DROP POLICY IF EXISTS "trap_effects_all_participants" ON public.trap_effects;
CREATE POLICY "trap_effects_all_existing_games" ON public.trap_effects
FOR ALL
USING (EXISTS (SELECT 1 FROM public.games g WHERE g.id = trap_effects.game_id))
WITH CHECK (EXISTS (SELECT 1 FROM public.games g WHERE g.id = trap_effects.game_id));
