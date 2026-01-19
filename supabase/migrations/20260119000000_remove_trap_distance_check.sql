-- Remove distance check for trap triggers
CREATE OR REPLACE FUNCTION check_trap_triggers()
RETURNS void AS $$
DECLARE
  trap_record RECORD;
  player_record RECORD;
  distance DOUBLE PRECISION;
BEGIN
  FOR trap_record IN 
    SELECT * FROM traps 
    WHERE is_active = true 
    AND expires_at > NOW()
  LOOP
    FOR player_record IN
      SELECT * FROM game_players
      WHERE game_id = trap_record.game_id
      AND id != trap_record.player_id
      AND latitude IS NOT NULL
      AND longitude IS NOT NULL
      AND status = 'alive'
    LOOP
      -- Original distance calculation (kept for logging, but not for triggering)
      distance := calculate_distance(
        trap_record.latitude,
        trap_record.longitude,
        player_record.latitude,
        player_record.longitude
      );
      
      -- MODIFICATION: The trap is always triggered, regardless of distance.
      -- The original condition was: IF distance <= trap_record.radius_meters THEN
      IF true THEN
        -- Trigger trap
        UPDATE traps
        SET 
          is_active = false,
          triggered_by = player_record.id,
          triggered_at = NOW(),
          updated_at = NOW()
        WHERE id = trap_record.id;
        
        -- Log event
        INSERT INTO game_events (game_id, player_id, event_type, message, data)
        VALUES (
          trap_record.game_id,
          player_record.id,
          'trap_triggered',
          'Piège ' || trap_record.trap_type || ' déclenché (distance ignorée) !',
          jsonb_build_object(
            'trap_id', trap_record.id,
            'trap_type', trap_record.trap_type,
            'original_distance', distance
          )
        );
      END IF;
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql;
