-- Le jeu était complètement cassé : ces deux policies bloquaient TOUTE
-- mise à jour et suppression sur game_players pour tout le monde.
DROP POLICY IF EXISTS "update_game_players_default_deny" ON public.game_players;
DROP POLICY IF EXISTS "delete_game_players_default_deny" ON public.game_players;

-- Un joueur peut modifier/supprimer une ligne de game_players si et
-- seulement s'il fait lui-même partie de la même partie (game_id).
-- Ça correspond à l'usage réel du code (un chasseur met à jour le
-- statut de la proie lors d'une capture, le host assigne les rôles, etc.)
CREATE POLICY "game_players_update_same_game" ON public.game_players
FOR UPDATE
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

CREATE POLICY "game_players_delete_same_game" ON public.game_players
FOR DELETE
USING (
  game_id IN (
    SELECT gp.game_id FROM public.game_players gp
    WHERE gp.session_id = public.get_my_session_id()
  )
);
