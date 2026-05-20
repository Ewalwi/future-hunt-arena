# Stratégie d'Oubli Automatique (RGPD/CNIL 2026)

Pour être en conformité avec les directives de la CNIL sur la minimisation des données, les positions GPS et les données de session doivent être purgées dès qu'elles ne sont plus nécessaires au bon fonctionnement du jeu.

## SQL de Purge Automatique (Supabase / PostgreSQL)

Exécutez ce script dans l'éditeur SQL de Supabase pour mettre en place la suppression automatique des données après 24 heures d'inactivité ou de fin de partie.

```sql
-- 1. Création de la fonction de nettoyage
CREATE OR REPLACE FUNCTION purge_completed_game_data()
RETURNS void AS $$
BEGIN
    -- Suppression des parties terminées depuis plus de 24 heures
    -- La clause CASCADE (si définie dans le schéma) supprimera automatiquement
    -- les entrées liées dans game_players, traps et game_events.
    DELETE FROM games
    WHERE status = 'finished'
    AND updated_at < NOW() - INTERVAL '24 hours';

    -- Nettoyage de sécurité pour les joueurs dont la partie aurait été supprimée
    -- mais qui resteraient orphelins (au cas où le CASCADE échouerait)
    DELETE FROM game_players
    WHERE game_id NOT IN (SELECT id FROM games);

    -- Anonymisation ou suppression des positions GPS obsolètes
    -- (Optionnel si CASCADE est actif, mais recommandé pour la sécurité)
    UPDATE game_players
    SET latitude = NULL,
        longitude = NULL,
        heading = NULL,
        speed = NULL
    WHERE status = 'eliminated'
    OR status = 'winner';
END;
$$ LANGUAGE plpgsql;

-- 2. Planification du Job (Nécessite l'extension pg_cron sur Supabase)
-- Note : Activez pg_cron dans "Database" -> "Extensions" sur le dashboard Supabase.

-- Exécution toutes les heures
SELECT cron.schedule(
    'purge-game-data-hourly',
    '0 * * * *',
    'SELECT purge_completed_game_data();'
);

-- 3. Sécurisation supplémentaire : Trigger de fin de partie
-- Supprime les positions précises dès qu'un joueur finit sa partie
CREATE OR REPLACE FUNCTION clean_player_on_finish()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status IN ('eliminated', 'winner') THEN
        NEW.latitude := NULL;
        NEW.longitude := NULL;
        NEW.last_position_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_clean_player_position
    BEFORE UPDATE ON game_players
    FOR EACH ROW
    WHEN (OLD.status = 'alive' AND NEW.status IN ('eliminated', 'winner'))
    EXECUTE FUNCTION clean_player_on_finish();
```

## Note sur la Rétention
En 2026, la CNIL considère que le stockage de coordonnées GPS précises au-delà de la durée de la session de jeu (sauf pour des besoins de preuve limités à l'anti-triche) est excessif. Cette stratégie garantit que les traces de déplacement sont effacées quotidiennement.
