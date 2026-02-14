/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * GPS and Position Service - VERSION FINALE CLEAN
 *
 * Handles GPS tracking, position updates, and geospatial calculations
 * Optimized for battery life and network usage
 *
 * ✅ CORRECTIONS APPLIQUÉES:
 * - checkProximityCapture vérifie le rÃ´le du chasseur
 * - checkTrapTriggers déclenche sans distance (tous les pièges actifs)
 * - Logique claire sur qui déclenche et qui est affecté
 * - Logs détaillés pour debugging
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
  lon2: number,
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
  lon2: number,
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
  radiusMeters: number,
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
  forceUpdate: boolean = false,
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

    console.log("📌 Position updated:", {
      playerId: playerId.substring(0, 8),
      accuracy: position.accuracy.toFixed(1),
      throttled: !forceUpdate,
    });

    return { success: true };
  } catch (error) {
    console.error("❌ Error updating position:", error);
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
  gameId: string,
): Promise<{
  success: boolean;
  positions?: Map<string, Position>;
  error?: string;
}> => {
  try {
    const { data, error } = await supabase
      .from("game_players")
      .select(
        "id, latitude, longitude, position_accuracy, heading, speed, last_position_at",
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
    console.error("❌ Error fetching positions:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

/**
 * Check for proximity captures (hunter catching prey)
 *
 * ✅ SÉCURISÉ: Vérifie que l'appelant est bien un chasseur vivant
 *
 * @param gameId - ID de la partie
 * @param hunterId - ID du joueur qui tente de capturer
 * @param hunterPosition - Position du joueur
 * @param captureRadius - Rayon de capture en mètres (défaut: 5m)
 * @returns Objet avec captured, preyId et distance
 */
export const checkProximityCapture = async (
  gameId: string,
  hunterId: string,
  hunterPosition: Position,
  captureRadius: number = 5,
): Promise<{
  captured: boolean;
  preyId?: string;
  distance?: number;
}> => {
  try {
    // ✅ ÉTAPE 1: Vérifier que le joueur qui appelle est bien un chasseur
    const { data: hunterData, error: hunterError } = await supabase
      .from("game_players")
      .select("role, status")
      .eq("id", hunterId)
      .eq("game_id", gameId)
      .single();

    if (hunterError || !hunterData) {
      console.log("❌ Joueur non trouvé:", hunterId);
      return { captured: false };
    }

    // ✅ SÉCURITÉ: Si ce n'est pas un chasseur, refuser
    if (hunterData.role !== "hunter") {
      console.log("âš ï¸ Tentative de capture par un non-chasseur ignorée:", {
        playerId: hunterId.substring(0, 8),
        role: hunterData.role,
      });
      return { captured: false };
    }

    // ✅ SÉCURITÉ: Si le chasseur n'est pas vivant, refuser
    if (hunterData.status !== "alive") {
      console.log("âš ï¸ Chasseur non vivant tente de capturer:", {
        playerId: hunterId.substring(0, 8),
        status: hunterData.status,
      });
      return { captured: false };
    }

    // ✅ ÉTAPE 2: Chercher la proie vivante la plus proche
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

    // ✅ ÉTAPE 3: Calculer la distance
    const distance = calculateDistance(
      hunterPosition.latitude,
      hunterPosition.longitude,
      prey.latitude,
      prey.longitude,
    );

    // ✅ ÉTAPE 4: Vérifier si dans le rayon de capture
    if (distance <= captureRadius) {
      console.log("🎯 Capture detected!", {
        hunterId: hunterId.substring(0, 8),
        preyId: prey.id.substring(0, 8),
        distance: `${distance}m`,
        captureRadius: `${captureRadius}m`,
      });

      return {
        captured: true,
        preyId: prey.id,
        distance,
      };
    }

    return { captured: false, distance };
  } catch (error) {
    console.error("❌ Error checking proximity capture:", error);
    return { captured: false };
  }
};

/**
 * Check if player triggered any active traps
 *
 * ✅ RÃˆGLES:
 * - Seuls les CHASSEURS peuvent déclencher des pièges
 * - TOUS les pièges actifs sont déclenchés (pas de vérification de distance)
 * - Les pièges sont posés par les PROIES
 * - radar_jam/fake_position/decoy affectent le CHASSEUR
 * - invisibility/speed_boost affectent la PROIE
 *
 * @param playerId - ID du joueur (doit Ãªtre un chasseur)
 * @param gameId - ID de la partie
 * @param position - Position actuelle du joueur (non utilisée pour la distance)
 * @returns Objet avec triggered et trapIds
 */
export const checkTrapTriggers = async (
  playerId: string,
  gameId: string,
  position: Position,
): Promise<{ triggered: boolean; trapIds?: string[] }> => {
  try {
    // ✅ ÉTAPE 1: Vérifier le rôle du joueur
    console.log("🎯 checkTrapTriggers called for player:", {
      playerId: playerId.substring(0, 8),
      gameId: gameId.substring(0, 8),
    });
    const { data: playerData, error: playerError } = await supabase
      .from("game_players")
      .select("role, status")
      .eq("id", playerId)
      .eq("game_id", gameId)
      .single();

    if (playerError || !playerData) {
      console.log("❌ Joueur non trouvé pour checkTrapTriggers:", playerId);
      return { triggered: false };
    }

    console.log("✅ Player found:", {
      role: playerData.role,
      status: playerData.status,
    });

    // ✅ SÉCURITÉ: Seuls les CHASSEURS peuvent déclencher des pièges
    if (playerData.role !== "hunter") {
      console.log("Non-chasseur a tenté de déclencher des pièges:", {
        playerId: playerId.substring(0, 8),
        role: playerData.role,
      });
      return { triggered: false };
    }

    // ✅ SÉCURITÉ: Le chasseur doit être vivant
    if (playerData.status !== "alive") {
      console.log("Chasseur pas vivant:", playerData.status);
      return { triggered: false };
    }

    // ✅ ÉTAPE 2: Récupérer TOUS les pièges actifs de la partie
    console.log("🔍 Fetching active traps for game:", gameId.substring(0, 8));
    const { data: traps, error } = await supabase
      .from("traps")
      .select(
        "id, latitude, longitude, radius_meters, game_id, player_id, trap_type, expires_at",
      )
      .eq("game_id", gameId)
      .eq("is_active", true)
      .gte("expires_at", new Date().toISOString());

    if (error) {
      console.error("Erreur récupération pièges:", error);
      return { triggered: false };
    }

    console.log("Found traps:", { count: traps?.length || 0, traps });

    if (!traps || traps.length === 0) {
      return { triggered: false };
    }

    console.log(
      `🔍 ${traps.length} piège(s) actif(s) trouvé(s) - Déclenchement immédiat`,
    );

    const triggeredTraps: string[] = [];

    // ✅ ÉTAPE 3: Déclencher TOUS les pièges actifs
    for (const trap of traps) {
      console.log(
        `💥 Déclenchement piège ${trap.trap_type} (ID: ${trap.id.substring(0, 8)})`,
      );

      // ✅ ÉTAPE 3A: Désactiver le piège
      const { error: updateError } = await supabase
        .from("traps")
        .update({
          is_active: false,
          triggered_by: playerId,
          triggered_at: new Date().toISOString(),
        })
        .eq("id", trap.id);

      if (updateError) {
        console.error("❌ Erreur désactivation piège:", updateError);
        continue;
      }

      // ✅ ÉTAPE 3B: Calculer la durée restante
      const now = new Date();
      const expiresAt = new Date(trap.expires_at);
      const durationMinutes = Math.max(
        1,
        (expiresAt.getTime() - now.getTime()) / 60000,
      );

      // ✅ ÉTAPE 3C: Déterminer qui est affecté par l'effet
      let affectedPlayerId: string;
      const trapType = trap.trap_type;

      // Pièges affectant le CHASSEUR (celui qui déclenche)
      const hunterAffectedTraps = ["radar_jam", "fake_position", "decoy"];

      // Pièges affectant la PROIE (celle qui a posé le piège)
      const preyAffectedTraps = ["invisibility", "speed_boost"];

      if (hunterAffectedTraps.includes(trapType)) {
        affectedPlayerId = playerId; // Le chasseur
        console.log(`  â†’ Affecte le chasseur ${playerId.substring(0, 8)}`);
      } else if (preyAffectedTraps.includes(trapType)) {
        affectedPlayerId = trap.player_id; // La proie qui a posé le piège
        console.log(`  â†’ Affecte la proie ${trap.player_id.substring(0, 8)}`);
      } else {
        console.warn(`âšï¸ Type de piège inconnu: ${trapType}`);
        continue;
      }

      // ✅ ÉTAPE 3D: Appliquer l'effet du piège
      // Pour les pièges affectant le chasseur, passer la proie comme targetPlayerId
      const targetPlayerId = hunterAffectedTraps.includes(trapType)
        ? trap.player_id
        : undefined;

      const effectApplied = await applyTrapEffect(
        trapType as any,
        affectedPlayerId,
        trap.id,
        trap.game_id,
        durationMinutes,
        { lat: trap.latitude, lng: trap.longitude },
        targetPlayerId, // ✅ Passer l'ID de la proie qui a posé le piège
      );

      if (!effectApplied) {
        console.error(`❌ Échec application effet piège ${trapType}`);
        continue;
      }

      // ✅ ÉTAPE 3E: Créer un événement de jeu
      await supabase.from("game_events").insert({
        game_id: trap.game_id,
        player_id: playerId, // Le chasseur qui déclenche
        event_type: "trap_triggered",
        message: `Un piège ${trap.trap_type} a été déclenché !`,
        data: {
          trap_id: trap.id,
          trap_type: trap.trap_type,
          affected_player: affectedPlayerId,
          triggered_by: playerId,
          duration_minutes: durationMinutes,
        },
      });

      triggeredTraps.push(trap.id);
    }

    // ✅ ÉTAPE 4: Log final
    if (triggeredTraps.length > 0) {
      console.log("✅ Pièges déclenchés avec succès:", {
        hunterId: playerId.substring(0, 8),
        count: triggeredTraps.length,
        trapIds: triggeredTraps.map((id) => id.substring(0, 8)),
      });
    }

    return {
      triggered: triggeredTraps.length > 0,
      trapIds: triggeredTraps.length > 0 ? triggeredTraps : undefined,
    };
  } catch (error) {
    console.error("❌ Error checking trap triggers:", error);
    return { triggered: false };
  }
};

/**
 * Get optimal GPS tracking options based on device and game state
 */
export const getGPSOptions = (
  isGameActive: boolean,
  batteryLevel?: number,
): PositionOptions => {
  if (isGameActive) {
    return {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 2000,
    };
  }

  return {
    enableHighAccuracy: false,
    timeout: 15000,
    maximumAge: 5000,
  };
};

/**
 * Estimate battery impact of GPS tracking
 */
export const estimateBatteryDrain = (
  enableHighAccuracy: boolean,
  trackingDurationMinutes: number,
): number => {
  const drainPerHour = enableHighAccuracy ? 5 : 2;
  return (drainPerHour * trackingDurationMinutes) / 60;
};
