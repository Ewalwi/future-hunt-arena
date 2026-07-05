-- ============================================
-- GAMES : "Anyone can update games" (true) annulait la restriction
-- "Only host can update game settings" ajoutée par legal_security_overhaul
-- (policies permissives combinées en OR). On restreint aux participants
-- de la partie (host inclus, car le host est toujours dans game_players).
-- ============================================
DROP POLICY IF EXISTS "Anyone can update games" ON public.games;
DROP POLICY IF EXISTS "Only host can update game settings" ON public.games;

CREATE POLICY "games_update_participants" ON public.games
FOR UPDATE
USING (
  id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
);

-- Doublon SELECT (perf lint "multiple_permissive_policies") : on ne garde qu'une policy
DROP POLICY IF EXISTS "Anyone can view games" ON public.games;
-- "Players can view games by code" (USING true) reste : nécessaire pour rejoindre via code.

-- ============================================
-- TRAPS : ouvert à absolument tout le monde (pas même scopé par partie).
-- On restreint aux participants de la partie concernée.
-- ============================================
DROP POLICY IF EXISTS "Anyone can create traps" ON public.traps;
DROP POLICY IF EXISTS "Anyone can update traps" ON public.traps;

CREATE POLICY "traps_insert_participants" ON public.traps
FOR INSERT
WITH CHECK (
  game_id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
);

CREATE POLICY "traps_update_participants" ON public.traps
FOR UPDATE
USING (
  game_id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
);

-- ============================================
-- GAME_EVENTS : idem, scoper à la partie du joueur
-- ============================================
DROP POLICY IF EXISTS "Anyone can create events" ON public.game_events;

CREATE POLICY "game_events_insert_participants" ON public.game_events
FOR INSERT
WITH CHECK (
  game_id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
);

-- ============================================
-- TRAP_EFFECTS : "Allow all operations" (true) trop large, scoper à la partie
-- ============================================
DROP POLICY IF EXISTS "Allow all operations on trap_effects" ON public.trap_effects;

CREATE POLICY "trap_effects_all_participants" ON public.trap_effects
FOR ALL
USING (
  game_id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
)
WITH CHECK (
  game_id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
);

-- ============================================
-- TEAM_NAME_TEMPLATES : RLS activée mais aucune policy -> personne ne peut lire.
-- Ce sont de simples templates de noms, lecture publique inoffensive.
-- ============================================
CREATE POLICY "team_name_templates_read" ON public.team_name_templates
FOR SELECT
USING (true);
