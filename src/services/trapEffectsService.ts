/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Trap Effects Service
 * 
 * Manages trap effects and their application on players
 * CORRECTION: Utilise Supabase pour synchronisation temps réel
 */

import { supabase } from "@/integrations/supabase/client";

export type TrapEffect = 
  | 'fake_position'
  | 'radar_jam'
  | 'decoy'
  | 'speed_boost'
  | 'invisibility';

export interface ActiveTrapEffect {
  id: string;
  trapType: TrapEffect;
  playerId: string;
  trapId: string;
  gameId: string;
  expiresAt: Date;
  data?: any;
}

// CORRECTION: Type explicite pour les données de la table trap_effects
interface TrapEffectRow {
  id: string;
  game_id: string;
  player_id: string;
  trap_id: string;
  trap_type: string;
  effect_data: any;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

/**
 * Generate fake position 50-200m away from trap
 */
const generateFakePosition = (lat: number, lng: number): { lat: number; lng: number } => {
  const distance = 50 + Math.random() * 150; // 50-200 meters
  const angle = Math.random() * 2 * Math.PI;
  
  // Convert to lat/lng offset (approximate)
  const latOffset = (distance * Math.cos(angle)) / 111111;
  const lngOffset = (distance * Math.sin(angle)) / (111111 * Math.cos(lat * Math.PI / 180));
  
  return {
    lat: lat + latOffset,
    lng: lng + lngOffset
  };
};

/**
 * Apply trap effect to a player
 * CORRECTION: Stocke l'effet dans Supabase pour synchronisation
 */
export const applyTrapEffect = async (
  trapType: TrapEffect,
  affectedPlayerId: string,
  trapId: string,
  gameId: string,
  durationMinutes: number,
  trapPosition: { lat: number; lng: number }
): Promise<boolean> => {
  try {
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    let effectData: any = {};

    // Apply specific effect logic
    switch (trapType) {
      case 'fake_position': {
        // Generate fake position 50-200m away from trap
        const fakePos = generateFakePosition(trapPosition.lat, trapPosition.lng);
        effectData = { fakePosition: fakePos };
        
        // Update player position in DB with fake position
        await supabase
          .from('game_players')
          .update({
            latitude: fakePos.lat,
            longitude: fakePos.lng,
            position_accuracy: 999, // Mark as fake with high "inaccuracy"
          })
          .eq('id', affectedPlayerId);
        break;
      }
      case 'radar_jam':
        effectData = { radarJammed: true };
        break;

      case 'invisibility':
        effectData = { invisible: true };
        break;

      case 'speed_boost':
        effectData = { speedMultiplier: 2 };
        break;

      case 'decoy': {
        const decoyPos = generateFakePosition(trapPosition.lat, trapPosition.lng);
        effectData = { decoyPosition: decoyPos };
        break;
      }
    }

    // CORRECTION: Stocker l'effet dans Supabase
    const { error: insertError } = await supabase
      .from('trap_effects')
      .insert({
        game_id: gameId,
        player_id: affectedPlayerId,
        trap_id: trapId,
        trap_type: trapType,
        effect_data: effectData,
        expires_at: expiresAt.toISOString(),
      });

    if (insertError) {
      console.error('❌ Error storing trap effect:', insertError);
      return false;
    }

    console.log('✅ Trap effect applied:', {
      trapType,
      playerId: affectedPlayerId.substring(0, 8),
      duration: durationMinutes,
    });

    return true;
  } catch (error) {
    console.error('❌ Error applying trap effect:', error);
    return false;
  }
};

/**
 * Get active effects for a player (from a pre-fetched list, synchronous)
 */
export const getActiveEffects = (playerId: string, allEffects: ActiveTrapEffect[]): ActiveTrapEffect[] => {
    return allEffects.filter(effect => effect.playerId === playerId && effect.expiresAt.getTime() > Date.now());
};

/**
 * Get active effects for a specific player (async from DB)
 */
export const getActiveEffectsForPlayer = async (playerId: string): Promise<ActiveTrapEffect[]> => {
  try {
    // CORRECTION: Cast explicite du type de retour
    const { data, error } = await supabase
      .from('trap_effects')
      .select('*')
      .eq('player_id', playerId)
      .gt('expires_at', new Date().toISOString())
      .returns<TrapEffectRow[]>();

    if (error) throw error;

    return (data || []).map((effect: TrapEffectRow) => ({
      id: effect.id,
      trapType: effect.trap_type as TrapEffect,
      playerId: effect.player_id,
      trapId: effect.trap_id,
      gameId: effect.game_id,
      expiresAt: new Date(effect.expires_at),
      data: effect.effect_data,
    }));
  } catch (error) {
    console.error('❌ Error getting active effects for player:', error);
    return [];
  }
};

/**
 * Get all active effects for a game (async from DB)
 */
export const getActiveEffectsForGame = async (gameId: string): Promise<ActiveTrapEffect[]> => {
    try {
      // CORRECTION: Cast explicite du type de retour
      const { data, error } = await supabase
        .from('trap_effects')
        .select('*')
        .eq('game_id', gameId)
        .gt('expires_at', new Date().toISOString())
        .returns<TrapEffectRow[]>();
  
      if (error) throw error;
  
      return (data || []).map((effect: TrapEffectRow) => ({
        id: effect.id,
        trapType: effect.trap_type as TrapEffect,
        playerId: effect.player_id,
        trapId: effect.trap_id,
        gameId: effect.game_id,
        expiresAt: new Date(effect.expires_at),
        data: effect.effect_data,
      }));
    } catch (error) {
      console.error('❌ Error getting active effects for game:', error);
      return [];
    }
  };

/**
 * Check if player's radar is jammed (from a pre-fetched list, synchronous)
 */
export const isRadarJammed = (playerId: string, allEffects: ActiveTrapEffect[]): boolean => {
    return allEffects.some(
        (effect) => effect.playerId === playerId && effect.trapType === 'radar_jam' && effect.expiresAt.getTime() > Date.now()
    );
};

/**
 * Check if a player should be visible to others (from a pre-fetched list, synchronous)
 */
export const isPlayerVisible = (playerId: string, allEffects: ActiveTrapEffect[], viewerRole: 'hunter' | 'prey'): boolean => {
    // Prey can always see other prey, hunters can always see other hunters
    // This function is for cross-role visibility
    if (viewerRole === 'hunter') {
        const isInvisible = allEffects.some(
            (effect) => effect.playerId === playerId && effect.trapType === 'invisibility' && effect.expiresAt.getTime() > Date.now()
        );
        return !isInvisible;
    }
    // For now, prey can always see hunters if they are close (range check is in LiveGame.tsx)
    return true;
};

/**
 * Gets the decoy position for a player if the effect is active (from a pre-fetched list, synchronous)
 */
export const getDecoyPosition = (playerId: string, allEffects: ActiveTrapEffect[]): { lat: number; lng: number } | null => {
    const playerEffects = allEffects.filter(effect => effect.playerId === playerId && effect.expiresAt.getTime() > Date.now());

    const decoyEffect = playerEffects.find(
        (effect) => effect.trapType === 'decoy' && effect.data?.decoyPosition
    );
    if (decoyEffect) {
        return decoyEffect.data.decoyPosition;
    }

    const fakePositionEffect = playerEffects.find(
        (effect) => effect.trapType === 'fake_position' && effect.data?.fakePosition
    );
    if (fakePositionEffect) {
        return fakePositionEffect.data.fakePosition;
    }

    return null;
};


/**
 * Check if player has specific effect active
 */
export const hasActiveEffect = async (
  playerId: string,
  trapType: TrapEffect
): Promise<boolean> => {
  const effects = await getActiveEffectsForPlayer(playerId);
  return effects.some(effect => effect.trapType === trapType);
};

/**
 * Remove expired effects
 */
export const cleanupExpiredEffects = async (playerId?: string): Promise<void> => {
    if (!playerId) return;
  try {
    await supabase
      .from('trap_effects')
      .delete()
      .eq('player_id', playerId)
      .lt('expires_at', new Date().toISOString());
  } catch (error) {
    console.error('❌ Error cleaning up expired effects:', error);
  }
};

/**
 * Remove all effects for a player
 */
export const clearAllEffects = async (playerId: string): Promise<void> => {
  try {
    await supabase
      .from('trap_effects')
      .delete()
      .eq('player_id', playerId);
      
    console.log('🧹 Cleared all effects for player:', playerId.substring(0, 8));
  } catch (error) {
    console.error('❌ Error clearing effects:', error);
  }
};

/**
 * Subscribe to trap effects changes
 */
export const subscribeTrapEffects = (
  playerId: string,
  callback: (effects: ActiveTrapEffect[]) => void
) => {
  const channel = supabase
    .channel(`trap_effects:${playerId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'trap_effects',
        filter: `player_id=eq.${playerId}`,
      },
      async () => {
        const effects = await getActiveEffectsForPlayer(playerId);
        callback(effects);
      }
    )
    .subscribe();

  return () => {
    channel.unsubscribe();
  };
};
