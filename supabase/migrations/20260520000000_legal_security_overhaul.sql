-- ============================================
-- SÉCURISATION RLS & CONFORMITÉ CNIL 2026 (FIXED)
-- ============================================

-- 1. Désactivation des politiques existantes pour repartir sur une base saine
DROP POLICY IF EXISTS "Allow all operations on games" ON games;
DROP POLICY IF EXISTS "Allow all operations on game_players" ON game_players;
DROP POLICY IF EXISTS "Allow all operations on traps" ON traps;
DROP POLICY IF EXISTS "Allow all operations on game_events" ON game_events;
DROP POLICY IF EXISTS "Players can view games by code" ON games;
DROP POLICY IF EXISTS "Only host can update game settings" ON games;
DROP POLICY IF EXISTS "Players can view teammates in same game" ON game_players;
DROP POLICY IF EXISTS "Players can only update their own position" ON game_players;

-- 2. Fonction utilitaire pour récupérer l'ID de session actuel
-- En Supabase, cela récupère l'ID de l'utilisateur authentifié (via auth.uid())
-- ou l'identifiant contenu dans le JWT (claim 'sub').
CREATE OR REPLACE FUNCTION get_my_session_id()
RETURNS TEXT AS $$
BEGIN
    -- On tente de récupérer le 'sub' du JWT Supabase. 
    -- Si vous utilisez auth.signInAnonymously(), cela sera l'ID unique du joueur.
    RETURN COALESCE(
        current_setting('request.jwt.claims', true)::json->>'sub',
        'public' -- fallback pour les requêtes sans JWT
    );
END;
$$ LANGUAGE plpgsql STABLE;

-- 3. Politiques pour la table GAMES
-- Autoriser tout le monde à voir les parties (nécessaire pour rejoindre via le code)
CREATE POLICY "Players can view games by code" ON games
FOR SELECT USING (true);

-- Seul l'hôte peut modifier les paramètres de sa partie
-- On compare host_id (VARCHAR) avec l'ID du JWT
CREATE POLICY "Only host can update game settings" ON games
FOR UPDATE USING (host_id = get_my_session_id());

-- 4. Politiques pour la table GAME_PLAYERS
-- Un joueur ne peut voir que les membres de SA partie
CREATE POLICY "Players can view teammates in same game" ON game_players
FOR SELECT USING (
    game_id IN (
        SELECT g.id FROM games g
        JOIN game_players gp ON gp.game_id = g.id
        WHERE gp.session_id = get_my_session_id()
    )
);

-- Un joueur ne peut modifier que SA propre ligne (position, statut, etc.)
CREATE POLICY "Players can only update their own row" ON game_players
FOR UPDATE USING (session_id = get_my_session_id());

-- 5. Purge automatique (Trigger d'anonymisation)
-- Conformité CNIL 2026 : Effacer les traces GPS dès que le joueur n'est plus "alive"
CREATE OR REPLACE FUNCTION anonymize_on_finish()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status IN ('eliminated', 'winner') THEN
        NEW.latitude := NULL;
        NEW.longitude := NULL;
        NEW.speed := NULL;
        NEW.heading := NULL;
        NEW.position_accuracy := NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_anonymize_on_finish ON game_players;
CREATE TRIGGER trigger_anonymize_on_finish
    BEFORE UPDATE ON game_players
    FOR EACH ROW
    WHEN (OLD.status = 'alive' AND NEW.status IN ('eliminated', 'winner'))
    EXECUTE FUNCTION anonymize_on_finish();

-- 6. Activation de RLS sur toutes les tables
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE traps ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_events ENABLE ROW LEVEL SECURITY;
