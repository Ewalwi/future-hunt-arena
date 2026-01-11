/**
 * Trap Effects Service
 * 
 * Manages trap effects and their application on players
 */

import { supabase } from "@/integrations/supabase/client";

export type TrapEffect = 
  | 'fake_position'
  | 'radar_jam'
  | 'decoy'
  | 'speed_boost'
  | 'invisibility';

export interface ActiveTrapEffect {
  trapType: TrapEffect;
  playerId: string;
  expiresAt: Date;
  data?: any; // Additional effect data
}

// Store active effects in memory (per session)
const activeEffects = new Map<string, ActiveTrapEffect[]>();

/**
 * Apply trap effect to a player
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

    // Store effect in player's active effects
    const effects = activeEffects.get(affectedPlayerId) || [];
    const newEffect: ActiveTrapEffect = {
      trapType,
      playerId: affectedPlayerId,
      expiresAt,
    };

    // Apply specific effect logic
    switch (trapType) {
      case 'fake_position':
        // Generate fake position 50-200m away from trap
        const fakePos = generateFakePosition(trapPosition.lat, trapPosition.lng);
        newEffect.data = { fakePosition: fakePos };
        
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

      case 'radar_jam':
        // Mark player as radar jammed
        newEffect.data = { radarJammed: true };
        break;

      case 'invisibility':
        // Mark player as invisible (won't appear on hunter's map)
        newEffect.data = { invisible: true };
        
        // Could set a flag in DB
        await supabase
          .from('game_players')
          .update({ 
            // You might want to add an 'invisible_until' column
          })
          .eq('id', affectedPlayerId);
        break;

      case 'speed_boost':
        // Mark player as having speed boost
        newEffect.data = { speedMultiplier: 2 };
        break;

      case 'decoy':
        // Create decoy position
        const decoyPos = generateFakePosition(trapPosition.lat, trapPosition.lng);
        newEffect.data = { decoyPosition: decoyPos };
        break;
    }

    effects.push(newEffect);
    activeEffects.set(affectedPlayerId, effects);

    // Log event
    await supabase.from('game_events').insert({
      game_id: gameId,
      player_id: affectedPlayerId,
      event_type: `trap_effect_${trapType}`,
      message: getTrapEffectMessage(trapType),
      data: { trapId, expiresAt: expiresAt.toISOString() },
    });

    console.log(`✨ Trap effect applied: ${trapType} on player ${affectedPlayerId.substring(0, 8)}`);
    return true;
  } catch (error) {
    console.error('❌ Error applying trap effect:', error);
    return false;
  }
};

/**
 * Check if player has active effect
 */
export const hasActiveEffect = (
  playerId: string,
  effectType: TrapEffect
): boolean => {
  const effects = activeEffects.get(playerId) || [];
  const now = new Date();
  
  return effects.some(
    (effect) => effect.trapType === effectType && effect.expiresAt > now
  );
};

/**
 * Get all active effects for a player
 */
export const getActiveEffects = (playerId: string): ActiveTrapEffect[] => {
  const effects = activeEffects.get(playerId) || [];
  const now = new Date();
  
  // Filter expired effects
  const activeOnes = effects.filter((effect) => effect.expiresAt > now);
  
  // Update storage
  if (activeOnes.length !== effects.length) {
    activeEffects.set(playerId, activeOnes);
  }
  
  return activeOnes;
};

/**
 * Remove specific effect
 */
export const removeEffect = (
  playerId: string,
  effectType: TrapEffect
): void => {
  const effects = activeEffects.get(playerId) || [];
  const filtered = effects.filter((e) => e.trapType !== effectType);
  activeEffects.set(playerId, filtered);
};

/**
 * Clear all effects for a player
 */
export const clearAllEffects = (playerId: string): void => {
  activeEffects.delete(playerId);
};

/**
 * Clean up expired effects periodically
 */
export const cleanupExpiredEffects = (): void => {
  const now = new Date();
  
  activeEffects.forEach((effects, playerId) => {
    const active = effects.filter((effect) => effect.expiresAt > now);
    
    if (active.length === 0) {
      activeEffects.delete(playerId);
    } else if (active.length !== effects.length) {
      activeEffects.set(playerId, active);
    }
  });
};

/**
 * Generate fake position 50-200m away from original
 */
const generateFakePosition = (
  lat: number,
  lng: number
): { lat: number; lng: number } => {
  // Random distance 50-200 meters
  const distance = 50 + Math.random() * 150;
  
  // Random direction
  const bearing = Math.random() * 360;
  
  // Convert to lat/lng offset
  const R = 6371000; // Earth radius in meters
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const bearingRad = (bearing * Math.PI) / 180;
  
  const newLatRad = Math.asin(
    Math.sin(latRad) * Math.cos(distance / R) +
    Math.cos(latRad) * Math.sin(distance / R) * Math.cos(bearingRad)
  );
  
  const newLngRad = lngRad + Math.atan2(
    Math.sin(bearingRad) * Math.sin(distance / R) * Math.cos(latRad),
    Math.cos(distance / R) - Math.sin(latRad) * Math.sin(newLatRad)
  );
  
  return {
    lat: (newLatRad * 180) / Math.PI,
    lng: (newLngRad * 180) / Math.PI,
  };
};

/**
 * Get user-friendly message for trap effect
 */
const getTrapEffectMessage = (trapType: TrapEffect): string => {
  switch (trapType) {
    case 'fake_position':
      return '📍 Position GPS falsifiée !';
    case 'radar_jam':
      return '📡 Radar brouillé !';
    case 'decoy':
      return '👻 Hologramme créé !';
    case 'speed_boost':
      return '⚡ Vitesse augmentée !';
    case 'invisibility':
      return '👁️ Vous êtes invisible !';
    default:
      return '✨ Effet de piège activé !';
  }
};

/**
 * Should this player be visible on the map?
 */
export const isPlayerVisible = (
  playerId: string,
  viewerRole: 'hunter' | 'prey'
): boolean => {
  // Prey can see everyone
  if (viewerRole === 'prey') return true;
  
  // Hunter cannot see invisible prey
  if (viewerRole === 'hunter' && hasActiveEffect(playerId, 'invisibility')) {
    return false;
  }
  
  return true;
};

/**
 * Get modified position for a player (for fake_position effect)
 */
export const getModifiedPosition = (
  playerId: string,
  realPosition: { lat: number; lng: number }
): { lat: number; lng: number } => {
  const effects = getActiveEffects(playerId);
  
  // Check for fake position effect
  const fakePositionEffect = effects.find((e) => e.trapType === 'fake_position');
  
  if (fakePositionEffect?.data?.fakePosition) {
    return fakePositionEffect.data.fakePosition;
  }
  
  return realPosition;
};

/**
 * Is radar jammed for this player?
 */
export const isRadarJammed = (playerId: string): boolean => {
  return hasActiveEffect(playerId, 'radar_jam');
};

/**
 * Get speed multiplier for player
 */
export const getSpeedMultiplier = (playerId: string): number => {
  const effects = getActiveEffects(playerId);
  const speedBoost = effects.find((e) => e.trapType === 'speed_boost');
  
  if (speedBoost?.data?.speedMultiplier) {
    return speedBoost.data.speedMultiplier;
  }
  
  return 1; // Normal speed
};

/**
 * Get decoy position if active
 */
export const getDecoyPosition = (playerId: string): { lat: number; lng: number } | null => {
  const effects = getActiveEffects(playerId);
  const decoy = effects.find((e) => e.trapType === 'decoy');
  
  return decoy?.data?.decoyPosition || null;
};

// Auto cleanup every 30 seconds
if (typeof window !== 'undefined') {
  setInterval(cleanupExpiredEffects, 30000);
}
