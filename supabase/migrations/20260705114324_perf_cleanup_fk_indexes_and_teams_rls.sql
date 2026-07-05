-- Index manquants sur les FK (lint performance)
CREATE INDEX IF NOT EXISTS idx_game_events_player_id ON public.game_events(player_id);
CREATE INDEX IF NOT EXISTS idx_traps_triggered_by ON public.traps(triggered_by);

-- teams: éviter la ré-évaluation de auth.uid() par ligne
DROP POLICY IF EXISTS "Enable update for team creator" ON public.teams;
CREATE POLICY "Enable update for team creator" ON public.teams
FOR UPDATE
USING (created_by = (select auth.uid()) OR created_by IS NULL);
