/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Trap Effects Service - VERSION FINALE CORRIGÉE
 *
 * Manages trap effects and their application on players
 *
 * ✅ LOGIQUE FINALE:
 * - TOUS les pièges affectent la PERCEPTION du chasseur (sauf speed_boost)
 * - effect_data contient targetPlayerId pour savoir quelle proie est concernée
 * - Fonctions helper pour chasseurs
 */

import { supabase } from "@/integrations/supabase/client";

export type TrapEffect =
  | "fake_position"
  | "radar_jam"
  | "decoy"
  | "speed_boost"
  | "invisibility";

export interface ActiveTrapEffect {
  id: string;
  trapType: TrapEffect;
  playerId: string;
  trapId: string;
  gameId: string;
  expiresAt: Date;
  data?: any;
}

// Type explicite pour les données de la table trap_effects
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
const generateFakePosition = (
  lat: number,
  lng: number,
): { lat: number; lng: number } => {
  const distance = 50 + Math.random() * 150; // 50-200 meters
  const angle = Math.random() * 2 * Math.PI;

  const latOffset = (distance * Math.cos(angle)) / 111111;
  const lngOffset =
    (distance * Math.sin(angle)) / (111111 * Math.cos((lat * Math.PI) / 180));

  return {
    lat: lat + latOffset,
    lng: lng + lngOffset,
  };
};

/**
 * Apply trap effect to a player
 *
 * ✅ LOGIQUE FINALE:
 * - radar_jam/fake_position/decoy/invisibility: affecte CHASSEUR
 * - effect_data contient targetPlayerId (la proie concernée)
 * - speed_boost: affecte PROIE (buff réel)
 */
export const applyTrapEffect = async (
  trapType: TrapEffect,
  affectedPlayerId: string,
  trapId: string,
  gameId: string,
  durationMinutes: number,
  trapPosition: { lat: number; lng: number },
  targetPlayerId?: string, // ✅ NOUVEAU: ID de la proie concernée
): Promise<boolean> => {
  try {
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    let effectData: any = {};

    switch (trapType) {
      case "fake_position": {
        const fakePos = generateFakePosition(
          trapPosition.lat,
          trapPosition.lng,
        );
        effectData = {
          targetPlayerId, // ✅ Quelle proie est leurre
          fakePosition: fakePos,
        };
        console.log(
          `📍 Chasseur ${affectedPlayerId.substring(0, 8)} verra proie ${targetPlayerId?.substring(0, 8)} à position fausse`,
        );
        break;
      }

      case "radar_jam":
        effectData = { radarJammed: true };
        console.log(
          `📡 Radar jam sur chasseur ${affectedPlayerId.substring(0, 8)}`,
        );
        break;

      case "invisibility":
        effectData = {
          targetPlayerId, // ✅ Quelle proie est invisible
        };
        console.log(
          `👻 Chasseur ${affectedPlayerId.substring(0, 8)} ne verra plus proie ${targetPlayerId?.substring(0, 8)}`,
        );
        break;

      case "speed_boost":
        effectData = { speedMultiplier: 2 };
        console.log(
          `⚡ Speed boost x2 pour proie ${affectedPlayerId.substring(0, 8)}`,
        );
        break;

      case "decoy": {
        const decoyPos = generateFakePosition(
          trapPosition.lat,
          trapPosition.lng,
        );
        effectData = {
          targetPlayerId, // ✅ Quelle proie a un clone
          decoyPosition: decoyPos,
        };
        console.log(
          `🎯 Chasseur ${affectedPlayerId.substring(0, 8)} verra clone de proie ${targetPlayerId?.substring(0, 8)}`,
        );
        break;
      }
    }

    // Stocker l'effet dans Supabase
    const { error: insertError } = await supabase.from("trap_effects").insert({
      game_id: gameId,
      player_id: affectedPlayerId,
      trap_id: trapId,
      trap_type: trapType,
      effect_data: effectData,
      expires_at: expiresAt.toISOString(),
    });

    if (insertError) {
      console.error("❌ Error storing trap effect:", insertError);
      return false;
    }

    console.log("✅ Trap effect applied:", {
      trapType,
      affectedPlayer: affectedPlayerId.substring(0, 8),
      targetPlayer: targetPlayerId?.substring(0, 8),
      duration: durationMinutes,
      effectData,
      expiresAt: expiresAt.toISOString(),
    });

    return true;
  } catch (error) {
    console.error("❌ Error applying trap effect:", error);
    return false;
  }
};

/**
 * Apply trap effect to ALL hunters immediately (new logic - no zones)
 * When prey places a trap, it affects ALL hunters instantly
 */
export const applyTrapEffectToAllHunters = async (
  trapType: TrapEffect,
  preyId: string,
  trapId: string,
  gameId: string,
  durationMinutes: number,
  trapPosition: { lat: number; lng: number },
): Promise<boolean> => {
  try {
    // Récupérer tous les chasseurs vivants
    const { data: hunters, error: huntersError } = await supabase
      .from("game_players")
      .select("id")
      .eq("game_id", gameId)
      .eq("role", "hunter")
      .eq("status", "alive");

    if (huntersError || !hunters || hunters.length === 0) {
      console.log("ℹ️ No hunters in game, trap placed but no effects applied");
      return true; // Pas d'erreur, juste pas de cibles
    }

    console.log(`🎯 Applying ${trapType} to ${hunters.length} hunters`);

    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    let effectData: any = {};

    // Déterminer les données de l'effet selon le type
    switch (trapType) {
      case "invisibility":
        effectData = { targetPlayerId: preyId };
        console.log(
          `👻 Invisibility trap: prey ${preyId.substring(0, 8)} is now invisible`,
        );
        break;

      case "fake_position": {
        const fakePos = generateFakePosition(
          trapPosition.lat,
          trapPosition.lng,
        );
        effectData = { targetPlayerId: preyId, fakePosition: fakePos };
        console.log(
          `📍 Fake position trap: hunters will see prey at fake location`,
        );
        break;
      }

      case "decoy": {
        const decoyPos = generateFakePosition(
          trapPosition.lat,
          trapPosition.lng,
        );
        effectData = { targetPlayerId: preyId, decoyPosition: decoyPos };
        console.log(`🎯 Decoy trap: hunters will see a clone of the prey`);
        break;
      }

      case "radar_jam":
        effectData = { radarJammed: true };
        console.log(`📡 Radar jam trap: hunters cannot see prey on radar`);
        break;

      case "speed_boost":
        effectData = { speedMultiplier: 2 };
        console.log(`⚡ Speed boost trap: prey gets 2x speed`);
        break;
    }

    // Créer un effet pour chaque chasseur
    const effects = hunters.map((hunter) => ({
      game_id: gameId,
      player_id: hunter.id,
      trap_id: trapId,
      trap_type: trapType,
      effect_data: effectData,
      expires_at: expiresAt.toISOString(),
    }));

    const { error: insertError } = await supabase
      .from("trap_effects")
      .insert(effects);

    if (insertError) {
      console.error("❌ Error inserting trap effects:", insertError);
      return false;
    }

    console.log(`✅ Trap effect applied to all hunters:`, {
      trapType,
      hunters: hunters.length,
      duration: durationMinutes,
    });

    return true;
  } catch (error) {
    console.error("❌ Error applying trap effect to hunters:", error);
    return false;
  }
};

/**
 * Get active effects for a player (from a pre-fetched list, synchronous)
 */
export const getActiveEffects = (
  playerId: string,
  allEffects: ActiveTrapEffect[],
): ActiveTrapEffect[] => {
  return allEffects.filter(
    (effect) =>
      effect.playerId === playerId && effect.expiresAt.getTime() > Date.now(),
  );
};

/**
 * Get active effects for a specific player (async from DB)
 */
export const getActiveEffectsForPlayer = async (
  playerId: string,
): Promise<ActiveTrapEffect[]> => {
  try {
    const { data, error } = await supabase
      .from("trap_effects")
      .select("*")
      .eq("player_id", playerId)
      .gt("expires_at", new Date().toISOString())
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
    console.error("❌ Error getting active effects for player:", error);
    return [];
  }
};

/**
 * Get all active effects for a game (async from DB)
 */
export const getActiveEffectsForGame = async (
  gameId: string,
): Promise<ActiveTrapEffect[]> => {
  try {
    const { data, error } = await supabase
      .from("trap_effects")
      .select("*")
      .eq("game_id", gameId)
      .gt("expires_at", new Date().toISOString())
      .returns<TrapEffectRow[]>();

    if (error) throw error;
    console.log("🔍 Fetched trap effects for game:", {
      gameId: gameId.substring(0, 8),
      count: data?.length || 0,
      data,
    });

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
    console.error("❌ Error getting active effects for game:", error);
    return [];
  }
};

/**
 * Check if hunter's radar is jammed
 */
export const isRadarJammed = (
  hunterId: string,
  allEffects: ActiveTrapEffect[],
): boolean => {
  return allEffects.some(
    (effect) =>
      effect.playerId === hunterId &&
      effect.trapType === "radar_jam" &&
      effect.expiresAt.getTime() > Date.now(),
  );
};

/**
 * ✅ NOUVEAU: Get displayed position for a hunter viewing a prey
 * Returns fake position if hunter has fake_position effect for this prey
 */
export const getDisplayedPositionForHunter = (
  hunterId: string,
  preyId: string,
  allEffects: ActiveTrapEffect[],
  realPosition: { lat: number; lng: number },
): { lat: number; lng: number } => {
  const fakeEffect = allEffects.find(
    (effect) =>
      effect.playerId === hunterId && // Effet sur le chasseur
      effect.trapType === "fake_position" &&
      effect.data?.targetPlayerId === preyId && // Pour cette proie
      effect.expiresAt.getTime() > Date.now(),
  );

  if (fakeEffect) {
    console.log(
      `🎭 Chasseur voit position fausse pour proie ${preyId.substring(0, 8)}`,
    );
    return fakeEffect.data.fakePosition;
  }

  return realPosition;
};

/**
 * ✅ NOUVEAU: Get decoy position if hunter has decoy effect for this prey
 */
export const getDecoyPositionForHunter = (
  hunterId: string,
  preyId: string,
  allEffects: ActiveTrapEffect[],
): { lat: number; lng: number } | null => {
  const decoyEffect = allEffects.find(
    (effect) =>
      effect.playerId === hunterId &&
      effect.trapType === "decoy" &&
      effect.data?.targetPlayerId === preyId &&
      effect.expiresAt.getTime() > Date.now(),
  );

  if (decoyEffect) {
    console.log(`🎯 Chasseur voit clone pour proie ${preyId.substring(0, 8)}`);
    return decoyEffect.data.decoyPosition;
  }

  return null;
};

/**
 * ✅ NOUVEAU: Check if prey is invisible for this hunter
 */
export const isPreyInvisibleForHunter = (
  hunterId: string,
  preyId: string,
  allEffects: ActiveTrapEffect[],
): boolean => {
  return allEffects.some(
    (effect) =>
      effect.playerId === hunterId &&
      effect.trapType === "invisibility" &&
      effect.data?.targetPlayerId === preyId &&
      effect.expiresAt.getTime() > Date.now(),
  );
};

/**
 * Get speed multiplier for a player (for speed_boost)
 */
export const getSpeedMultiplier = (
  playerId: string,
  allEffects: ActiveTrapEffect[],
): number => {
  const speedBoostEffect = allEffects.find(
    (effect) =>
      effect.playerId === playerId &&
      effect.trapType === "speed_boost" &&
      effect.expiresAt.getTime() > Date.now(),
  );

  if (speedBoostEffect) {
    return speedBoostEffect.data?.speedMultiplier || 2;
  }

  return 1;
};

/**
 * Check if player has specific effect active
 */
export const hasActiveEffect = async (
  playerId: string,
  trapType: TrapEffect,
): Promise<boolean> => {
  const effects = await getActiveEffectsForPlayer(playerId);
  return effects.some((effect) => effect.trapType === trapType);
};

/**
 * Remove expired effects
 */
export const cleanupExpiredEffects = async (
  playerId?: string,
): Promise<void> => {
  if (!playerId) return;
  try {
    await supabase
      .from("trap_effects")
      .delete()
      .eq("player_id", playerId)
      .lt("expires_at", new Date().toISOString());
  } catch (error) {
    console.error("❌ Error cleaning up expired effects:", error);
  }
};

/**
 * Remove all effects for a player
 */
export const clearAllEffects = async (playerId: string): Promise<void> => {
  try {
    await supabase.from("trap_effects").delete().eq("player_id", playerId);

    console.log("🧹 Cleared all effects for player:", playerId.substring(0, 8));
  } catch (error) {
    console.error("❌ Error clearing effects:", error);
  }
};

/**
 * Subscribe to trap effects changes
 */
export const subscribeTrapEffects = (
  playerId: string,
  callback: (effects: ActiveTrapEffect[]) => void,
) => {
  const channel = supabase
    .channel(`trap_effects:${playerId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "trap_effects",
        filter: `player_id=eq.${playerId}`,
      },
      async () => {
        const effects = await getActiveEffectsForPlayer(playerId);
        callback(effects);
      },
    )
    .subscribe();

  return () => {
    channel.unsubscribe();
  };
};
