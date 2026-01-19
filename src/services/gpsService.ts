/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * GPS and Position Service
 * 
 * Handles GPS tracking, position updates, and geospatial calculations
 * Optimized for battery life and network usage
 */

import { supabase } from "@/integrations/supabase/client";
import { applyTrapEffect } from "./trapEffectsService";

export interface Position {
  latitude: number;
  longitude: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

export interface PositionUpdate {
  playerId: string;
  position: Position;
}

const EARTH_RADIUS_METERS = 6371000;

/**
 * Calculate distance between two GPS coordinates using Haversine formula
 * Returns distance in meters
 */
export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS_METERS * c);
};

/**
 * Calculate bearing (direction) between two GPS coordinates
 * Returns bearing in degrees (0-360)
 */
export const calculateBearing = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;

  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);

  const bearing = (Math.atan2(y, x) * 180) / Math.PI;

  return (bearing + 360) % 360;
};

/**
 * Convert bearing degrees to cardinal direction
 */
export const bearingToDirection = (bearing: number): string => {
  const directions = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
  const index = Math.round(((bearing + 22.5) % 360) / 45);
  return directions[index % 8];
};

/**
 * Check if two positions are within a certain radius
 */
export const isWithinRadius = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  radiusMeters: number
): boolean => {
  const distance = calculateDistance(lat1, lon1, lat2, lon2);
  return distance <= radiusMeters;
};

/**
 * Update player position in database
 * Uses throttling to avoid excessive database writes
 */
const lastPositionUpdate: Record<string, number> = {};
const POSITION_UPDATE_THROTTLE_MS = 3000; // 3 seconds

export const updatePlayerPosition = async (
  playerId: string,
  position: Position,
  forceUpdate: boolean = false
): Promise<{ success: boolean; error?: string }> => {
  try {
    const now = Date.now();
    const lastUpdate = lastPositionUpdate[playerId] || 0;

    // Throttle updates unless forced
    if (!forceUpdate && now - lastUpdate < POSITION_UPDATE_THROTTLE_MS) {
      return { success: true }; // Skip but return success
    }

    const { error } = await supabase
      .from("game_players")
      .update({
        latitude: position.latitude,
        longitude: position.longitude,
        position_accuracy: position.accuracy,
        heading: position.heading,
        speed: position.speed,
        last_position_at: new Date(position.timestamp).toISOString(),
      })
      .eq("id", playerId);

    if (error) throw error;

    lastPositionUpdate[playerId] = now;

    console.log("ðŸ“ Position updated:", {
      playerId: playerId.substring(0, 8),
      accuracy: position.accuracy.toFixed(1),
      throttled: !forceUpdate,
    });

    return { success: true };
  } catch (error) {
    console.error("âŒ Error updating position:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

/**
 * Get positions of all players in a game
 */
export const getGamePositions = async (
  gameId: string
): Promise<{
  success: boolean;
  positions?: Map<string, Position>;
  error?: string;
}> => {
  try {
    const { data, error } = await supabase
      .from("game_players")
      .select(
        "id, latitude, longitude, position_accuracy, heading, speed, last_position_at"
      )
      .eq("game_id", gameId)
      .not("latitude", "is", null)
      .not("longitude", "is", null);

    if (error) throw error;

    const positions = new Map<string, Position>();

    data?.forEach((player) => {
      positions.set(player.id, {
        latitude: player.latitude!,
        longitude: player.longitude!,
        accuracy: player.position_accuracy || 0,
        heading: player.heading,
        speed: player.speed,
        timestamp: player.last_position_at
          ? new Date(player.last_position_at).getTime()
          : Date.now(),
      });
    });

    return { success: true, positions };
  } catch (error) {
    console.error("âŒ Error fetching positions:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

/**
 * Check for proximity captures (hunter catching prey)
 */
export const checkProximityCapture = async (
  gameId: string,
  hunterId: string,
  hunterPosition: Position,
  captureRadius: number = 5 // 5 meters default
): Promise<{
  captured: boolean;
  preyId?: string;
  distance?: number;
}> => {
  try {
    // Get prey position
    const { data: prey, error } = await supabase
      .from("game_players")
      .select("id, latitude, longitude, role, status")
      .eq("game_id", gameId)
      .eq("role", "prey")
      .eq("status", "alive")
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .maybeSingle();

    if (error || !prey || !prey.latitude || !prey.longitude) {
      return { captured: false };
    }

    // Calculate distance
    const distance = calculateDistance(
      hunterPosition.latitude,
      hunterPosition.longitude,
      prey.latitude,
      prey.longitude
    );

    // Check if within capture radius
    if (distance <= captureRadius) {
      console.log("ðŸŽ¯ Capture detected!", {
        hunterId: hunterId.substring(0, 8),
        preyId: prey.id.substring(0, 8),
        distance,
        captureRadius,
      });

      return {
        captured: true,
        preyId: prey.id,
        distance,
      };
    }

    return { captured: false, distance };
  } catch (error) {
    console.error("âŒ Error checking proximity capture:", error);
    return { captured: false };
  }
};

/**
 * Check if player triggered any active traps
 */
export const checkTrapTriggers = async (
  playerId: string,
  gameId: string,
  position: Position
): Promise<{ triggered: boolean; trapIds?: string[] }> => {
  try {
    // Get active traps
    const { data: traps, error } = await supabase
      .from("traps")
      .select("id, latitude, longitude, radius_meters, game_id, player_id, trap_type, expires_at")
      .eq("game_id", gameId)
      .eq("is_active", true)
      .gte("expires_at", new Date().toISOString());

    // DEBUG: Log a game event to trace this function call
    await supabase.from("game_events").insert({
        game_id: gameId,
        event_type: "debug_check_trap_triggers",
        message: `Checking traps for ${playerId.substring(0,4)}. Found ${traps ? traps.length : 'null'} active traps.`,
        player_id: playerId,
    });

    if (error || !traps || traps.length === 0) {
      return { triggered: false };
    }

    const triggeredTraps: string[] = [];

    // Check each trap
    for (const trap of traps) {
      // Skip own traps
      if (trap.player_id === playerId) continue;

      // NOUVELLE LOGIQUE: Le piège se déclenche instantanément sans condition de distance
      triggeredTraps.push(trap.id);

      // Mettre à jour le piège comme étant déclenché
      await supabase
        .from("traps")
        .update({
          is_active: false,
          triggered_by: playerId,
          triggered_at: new Date().toISOString(),
        })
        .eq("id", trap.id);

      // Calculer la durée en minutes
      const now = new Date();
      const expiresAt = new Date(trap.expires_at);
      const durationMinutes = Math.max(1, (expiresAt.getTime() - now.getTime()) / 60000);

      // Déterminer la cible de l'effet
      let affectedPlayerId = playerId;
      const trapType = trap.trap_type as any;
      const effectsThatTargetPrey = ['invisibility', 'decoy', 'speed_boost', 'fake_position'];

      if (effectsThatTargetPrey.includes(trapType)) {
        const { data: preyPlayer, error: preyError } = await supabase
          .from('game_players')
          .select('id')
          .eq('game_id', trap.game_id)
          .eq('role', 'prey')
          .limit(1)
          .single();

        if (preyError) {
          console.error("Could not find prey to apply effect:", preyError);
        } else if (preyPlayer) {
          affectedPlayerId = preyPlayer.id;
          console.log(`Trap effect ${trapType} redirected to prey ${preyPlayer.id}`);
        }
      }

      // Appliquer l'effet du piège
      await applyTrapEffect(
        trapType,
        affectedPlayerId,
        trap.id,
        trap.game_id,
        durationMinutes,
        { lat: trap.latitude, lng: trap.longitude }
      );

      // Créer un événement de jeu
      await supabase.from("game_events").insert({
        game_id: trap.game_id,
        player_id: playerId,
        event_type: "trap_triggered",
        message: `Vous avez déclenché un piège ${trap.trap_type} !`,
        data: { trap_id: trap.id, distance: 0, trap_type: trap.trap_type }, // distance est maintenant 0
      });
    }

    if (triggeredTraps.length > 0) {
      console.log("ðŸ’¥ Traps triggered:", {
        playerId: playerId.substring(0, 8),
        count: triggeredTraps.length,
      });
    }

    return {
      triggered: triggeredTraps.length > 0,
      trapIds: triggeredTraps.length > 0 ? triggeredTraps : undefined,
    };
  } catch (error) {
    console.error("âŒ Error checking trap triggers:", error);
    return { triggered: false };
  }
};

/**
 * Get optimal GPS tracking options based on device and game state
 */
export const getGPSOptions = (
  isGameActive: boolean,
  batteryLevel?: number
): PositionOptions => {
  // More aggressive tracking during active game
  if (isGameActive) {
    return {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 2000, // 2 seconds
    };
  }

  // Conservative tracking when game is not active
  return {
    enableHighAccuracy: false,
    timeout: 15000,
    maximumAge: 5000, // 5 seconds
  };
};

/**
 * Estimate battery impact of GPS tracking
 */
export const estimateBatteryDrain = (
  enableHighAccuracy: boolean,
  trackingDurationMinutes: number
): number => {
  // Rough estimation: high accuracy uses ~5% per hour, low accuracy ~2% per hour
  const drainPerHour = enableHighAccuracy ? 5 : 2;
  return (drainPerHour * trackingDurationMinutes) / 60;
};

