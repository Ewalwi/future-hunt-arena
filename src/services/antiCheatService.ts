/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Anti-Cheat Service - Future Hunt Arena
 *
 * Détecte et sanctionne les comportements frauduleux :
 * 1. Téléportation / vitesse impossible (speed-hack)
 * 2. Inactivité GPS (téléphone éteint pendant le tracking)
 * 3. Position hors zone autorisée au démarrage
 * 4. Distance inter-joueurs > 20 km (partie impossible / fausse position)
 */

import { supabase } from "@/integrations/supabase/client";
import { calculateDistance, Position } from "./gpsService";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTES
// ─────────────────────────────────────────────────────────────────────────────

/** Rayon maximal (mètres) autour du centre de partie où un joueur peut se trouver au démarrage */
const MAX_START_DISTANCE_METERS = 2000;

/** Vitesse humaine maximale raisonnable en m/s (~36 km/h — sprint élite) */
const MAX_HUMAN_SPEED_MS = 10;

/** Délai max sans mise à jour GPS avant inactivité (ms) */
const MAX_GPS_INACTIVITY_MS = 45_000;

/** Intervalle de vérification de l'inactivité GPS (ms) */
const GPS_INACTIVITY_CHECK_INTERVAL_MS = 15_000;

/** Nombre d'avertissements avant élimination automatique */
const MAX_WARNINGS_BEFORE_ELIMINATION = 3;

/**
 * Distance max entre deux joueurs actifs (mètres).
 * Au-delà, la partie est stoppée : configuration impossible ou fausse position.
 */
export const MAX_INTER_PLAYER_DISTANCE_METERS = 20_000; // 20 km

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type AntiCheatViolationType =
  | "teleportation"
  | "speed_hack"
  | "gps_inactive"
  | "out_of_zone"
  | "impossible_distance" // joueurs trop éloignés l'un de l'autre
  | "manual"; // action déclenchée manuellement par le host

export interface AntiCheatViolation {
  type: AntiCheatViolationType;
  /** joueur ciblé (peut être vide pour les aborts généraux) */
  playerId: string | null;
  gameId: string;
  details: string;
  severity: "warning" | "elimination" | "abort"; // abort = fin de partie immédiate
  timestamp: number;
}

export interface AntiCheatResult {
  valid: boolean;
  violation?: AntiCheatViolation;
}

export interface GameZone {
  centerLat: number;
  centerLon: number;
  radiusMeters: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// ÉTAT INTERNE (par joueur)
// ─────────────────────────────────────────────────────────────────────────────

interface PlayerTrackingState {
  lastPosition: Position | null;
  lastUpdateAt: number;
  warningCount: number;
  inactivityTimerId: ReturnType<typeof setInterval> | null;
}

const playerStates = new Map<string, PlayerTrackingState>();

const getPlayerState = (playerId: string): PlayerTrackingState => {
  if (!playerStates.has(playerId)) {
    playerStates.set(playerId, {
      lastPosition: null,
      lastUpdateAt: Date.now(),
      warningCount: 0,
      inactivityTimerId: null,
    });
  }
  return playerStates.get(playerId)!;
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. VÉRIFICATION DE LA ZONE AU DÉMARRAGE
// ─────────────────────────────────────────────────────────────────────────────

export const computeGameZone = async (gameId: string): Promise<GameZone | null> => {
  try {
    const { data, error } = await supabase
      .from("game_players")
      .select("latitude, longitude")
      .eq("game_id", gameId)
      .not("latitude", "is", null)
      .not("longitude", "is", null);

    if (error || !data || data.length === 0) {
      console.warn("⚠️ Impossible de calculer la zone : pas de positions.");
      return null;
    }

    const avgLat = data.reduce((s, p) => s + (p.latitude ?? 0), 0) / data.length;
    const avgLon = data.reduce((s, p) => s + (p.longitude ?? 0), 0) / data.length;

    let maxDist = 0;
    for (const p of data) {
      const d = calculateDistance(avgLat, avgLon, p.latitude ?? 0, p.longitude ?? 0);
      if (d > maxDist) maxDist = d;
    }

    const radius = Math.max(maxDist * 1.5 + 500, MAX_START_DISTANCE_METERS);
    const zone: GameZone = { centerLat: avgLat, centerLon: avgLon, radiusMeters: radius };

    console.log("🗺️ Zone de jeu calculée:", {
      center: `${avgLat.toFixed(4)}, ${avgLon.toFixed(4)}`,
      radiusKm: (radius / 1000).toFixed(2),
    });

    await supabase
      .from("games")
      .update({
        zone_center_lat: avgLat,
        zone_center_lon: avgLon,
        zone_radius_meters: Math.round(radius),
      } as any)
      .eq("id", gameId);

    return zone;
  } catch (err) {
    console.error("❌ Erreur calcul zone:", err);
    return null;
  }
};

export const validatePlayerStartPosition = async (
  playerId: string,
  gameId: string,
  position: Position
): Promise<AntiCheatResult> => {
  try {
    const { data: gameData } = await supabase
      .from("games")
      .select("zone_center_lat, zone_center_lon, zone_radius_meters")
      .eq("id", gameId)
      .single();

    let zone: GameZone | null = null;

    if (gameData && (gameData as any).zone_center_lat != null && (gameData as any).zone_center_lon != null) {
      zone = {
        centerLat: (gameData as any).zone_center_lat,
        centerLon: (gameData as any).zone_center_lon,
        radiusMeters: (gameData as any).zone_radius_meters ?? MAX_START_DISTANCE_METERS,
      };
    }

    if (!zone) {
      zone = await computeGameZone(gameId);
    }

    if (!zone) {
      console.log("ℹ️ Pas de zone définie, position acceptée comme référence.");
      return { valid: true };
    }

    const distanceToCenter = calculateDistance(
      position.latitude,
      position.longitude,
      zone.centerLat,
      zone.centerLon
    );

    if (distanceToCenter > zone.radiusMeters) {
      const violation: AntiCheatViolation = {
        type: "out_of_zone",
        playerId,
        gameId,
        details: `Joueur à ${Math.round(distanceToCenter / 1000)}km du centre (zone max: ${Math.round(zone.radiusMeters / 1000)}km)`,
        severity: "elimination",
        timestamp: Date.now(),
      };
      return { valid: false, violation };
    }

    return { valid: true };
  } catch (err) {
    console.error("❌ Erreur validation position de départ:", err);
    return { valid: true };
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. VÉRIFICATION DE VITESSE (SPEED-HACK)
// ─────────────────────────────────────────────────────────────────────────────

export const validatePositionSpeed = (
  playerId: string,
  newPosition: Position
): AntiCheatResult => {
  const state = getPlayerState(playerId);

  if (!state.lastPosition) {
    state.lastPosition = newPosition;
    state.lastUpdateAt = Date.now();
    return { valid: true };
  }

  const timeDeltaMs = newPosition.timestamp - state.lastPosition.timestamp;

  if (timeDeltaMs < 1000) return { valid: true };

  const distanceMeters = calculateDistance(
    state.lastPosition.latitude,
    state.lastPosition.longitude,
    newPosition.latitude,
    newPosition.longitude
  );

  const speedMs = distanceMeters / (timeDeltaMs / 1000);

  if (speedMs > MAX_HUMAN_SPEED_MS) {
    const timeDeltaMinutes = timeDeltaMs / 60_000;
    if (timeDeltaMinutes > 5) {
      // Reconnexion longue : réinitialiser sans pénalité
      state.lastPosition = newPosition;
      state.lastUpdateAt = Date.now();
      return { valid: true };
    }

    state.warningCount++;

    const violation: AntiCheatViolation = {
      type: "speed_hack",
      playerId,
      gameId: "",
      details: `Vitesse impossible: ${speedMs.toFixed(1)} m/s (${(speedMs * 3.6).toFixed(1)} km/h) sur ${distanceMeters.toFixed(0)}m en ${(timeDeltaMs / 1000).toFixed(1)}s. Avertissement ${state.warningCount}/${MAX_WARNINGS_BEFORE_ELIMINATION}`,
      severity: state.warningCount >= MAX_WARNINGS_BEFORE_ELIMINATION ? "elimination" : "warning",
      timestamp: Date.now(),
    };

    return { valid: false, violation };
  }

  state.lastPosition = newPosition;
  state.lastUpdateAt = Date.now();
  return { valid: true };
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. VÉRIFICATION DISTANCE INTER-JOUEURS (NOUVEAU)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Vérifie que tous les joueurs actifs sont à moins de MAX_INTER_PLAYER_DISTANCE_METERS
 * les uns des autres. Si ce n'est pas le cas, la partie est abandonnée immédiatement.
 *
 * À appeler après chaque mise à jour de position (throttlé côté appelant).
 */
export const checkInterPlayerDistances = async (
  gameId: string,
  currentPlayerId: string
): Promise<AntiCheatResult> => {
  try {
    const { data: players, error } = await supabase
      .from("game_players")
      .select("id, player_name, latitude, longitude, role, status")
      .eq("game_id", gameId)
      .eq("status", "alive")
      // spectators ne participent pas aux vérifications anti‑cheat
      .neq("role", "spectator")
      .not("latitude", "is", null)
      .not("longitude", "is", null);

    if (error || !players || players.length < 2) return { valid: true };

    // Vérifier toutes les paires
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i];
        const b = players[j];

        if (!a.latitude || !a.longitude || !b.latitude || !b.longitude) continue;

        const dist = calculateDistance(a.latitude, a.longitude, b.latitude, b.longitude);

        if (dist > MAX_INTER_PLAYER_DISTANCE_METERS) {
          const distKm = (dist / 1000).toFixed(1);
          const violation: AntiCheatViolation = {
            type: "impossible_distance",
            playerId: currentPlayerId,
            gameId,
            details: `Distance impossible entre ${a.player_name} et ${b.player_name}: ${distKm} km (max: ${MAX_INTER_PLAYER_DISTANCE_METERS / 1000} km). Partie annulée.`,
            severity: "abort",
            timestamp: Date.now(),
          };

          console.warn("🚨 Distance inter-joueurs impossible:", violation.details);
          return { valid: false, violation };
        }
      }
    }

    return { valid: true };
  } catch (err) {
    console.error("❌ Erreur vérification distance inter-joueurs:", err);
    return { valid: true }; // fail-open
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. SURVEILLANCE GPS INACTIVITÉ
// ─────────────────────────────────────────────────────────────────────────────

export const startGpsInactivityWatch = (
  playerId: string,
  gameId: string,
  onViolation: (violation: AntiCheatViolation) => void
): void => {
  const state = getPlayerState(playerId);

  if (state.inactivityTimerId !== null) {
    clearInterval(state.inactivityTimerId);
  }

  state.lastUpdateAt = Date.now();

  const timerId = setInterval(async () => {
    const now = Date.now();
    const inactiveDuration = now - state.lastUpdateAt;

    if (inactiveDuration >= MAX_GPS_INACTIVITY_MS) {
      const inactiveSeconds = Math.round(inactiveDuration / 1000);
      state.warningCount++;

      const violation: AntiCheatViolation = {
        type: "gps_inactive",
        playerId,
        gameId,
        details: `GPS inactif depuis ${inactiveSeconds}s (max: ${MAX_GPS_INACTIVITY_MS / 1000}s). Avertissement ${state.warningCount}/${MAX_WARNINGS_BEFORE_ELIMINATION}`,
        severity: state.warningCount >= MAX_WARNINGS_BEFORE_ELIMINATION ? "elimination" : "warning",
        timestamp: now,
      };

      await reportViolation(violation);
      onViolation(violation);
      state.lastUpdateAt = now;
    }
  }, GPS_INACTIVITY_CHECK_INTERVAL_MS);

  state.inactivityTimerId = timerId;
  console.log(`🔍 Surveillance GPS inactivité démarrée pour ${playerId.substring(0, 8)}`);
};

export const pingGpsActivity = (playerId: string): void => {
  const state = getPlayerState(playerId);
  state.lastUpdateAt = Date.now();
};

export const stopGpsInactivityWatch = (playerId: string): void => {
  const state = playerStates.get(playerId);
  if (state?.inactivityTimerId !== null) {
    clearInterval(state.inactivityTimerId!);
    state.inactivityTimerId = null;
    console.log(`🛑 Surveillance GPS arrêtée pour ${playerId.substring(0, 8)}`);
  }
};

export const cleanupPlayerAntiCheat = (playerId: string): void => {
  stopGpsInactivityWatch(playerId);
  playerStates.delete(playerId);
};

// ─────────────────────────────────────────────────────────────────────────────
// 5. RAPPORT DE VIOLATIONS + FIN DE PARTIE
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Enregistre une violation en base + crée un event visible par TOUS les joueurs.
 * Pour les violations "abort", stoppe la partie directement via Supabase.
 */
export const reportViolation = async (violation: AntiCheatViolation): Promise<void> => {
  try {
    const shortId = violation.playerId ? violation.playerId.substring(0, 8) : "<none>";
    console.warn(`🚨 [ANTI-CHEAT] ${violation.type} — ${violation.severity}:`, {
      playerId: shortId,
      details: violation.details,
    });

    if (!violation.gameId) return;

    // Messages lisibles selon le type
    const typeLabels: Record<AntiCheatViolationType, string> = {
      teleportation: "Téléportation détectée",
      speed_hack: "Vitesse impossible",
      gps_inactive: "GPS inactif",
      out_of_zone: "Position hors zone",
      impossible_distance: "Distance impossible entre joueurs",
      manual: "Action du host",
    };

    const label = typeLabels[violation.type] ?? violation.type;

    let publicMessage: string;
    let eventType: string;

    if (violation.severity === "abort") {
      publicMessage = `🚨 PARTIE ANNULÉE — ${label}. ${violation.details}`;
      eventType = "anticheat_abort";
    } else if (violation.severity === "elimination") {
      publicMessage = `🔒 ANTI-TRICHE — Joueur éliminé : ${label}.`;
      eventType = "anticheat_elimination";
    } else {
      publicMessage = `⚠️ ANTI-TRICHE — Comportement suspect : ${label}.`;
      eventType = "anticheat_warning";
    }

    // Créer l'event visible par tous les joueurs en temps réel
    await supabase.from("game_events").insert({
      game_id: violation.gameId,
      player_id: violation.playerId || null,
      event_type: eventType,
      message: publicMessage,
      data: {
        violation_type: violation.type,
        details: violation.details,
        severity: violation.severity,
        timestamp: violation.timestamp,
      },
    });

    // Si la sévérité est "elimination" et que l'événement cible un joueur,
    // on met également à jour son statut côté base.
    if (violation.severity === "elimination" && violation.playerId) {
      await supabase
        .from("game_players")
        .update({ status: "eliminated" })
        .eq("id", violation.playerId);
    }

    // Pour les violations "abort" : terminer la partie sans vainqueur directement
    if (violation.severity === "abort") {
      console.warn("🛑 Arrêt de partie par anti-cheat (abort)...");

      await supabase
        .from("games")
        .update({ status: "finished", winner_id: null })
        .eq("id", violation.gameId)
        .eq("status", "playing"); // seulement si encore en cours

      await supabase
        .from("game_players")
        .update({ status: "eliminated" })
        .eq("game_id", violation.gameId);

      console.warn("🛑 Partie arrêtée par anti-cheat.");
    }
  } catch (err) {
    console.error("❌ Erreur lors du rapport de violation:", err);
  }
};

// -----------------------------------------------------------------------------
// 5.1 UTILITÉ HÔTE - ACTIONS MANUELLES
// -----------------------------------------------------------------------------

/**
 * Permet au host d'ordonner une sanction manuelle (avertissement, élimination, abort).
 * Les règles sont les mêmes que pour les violations automatiques, l'événement est
 * simplement flaggé avec un type `manual` et enregistré via reportViolation().
 */
export const hostManualAction = async (
  gameId: string,
  severity: "warning" | "elimination" | "abort",
  playerId: string | null,
  details: string = "Action manuelle du host"
): Promise<void> => {
  const violation: AntiCheatViolation = {
    type: "manual",
    playerId,
    gameId,
    details,
    severity,
    timestamp: Date.now(),
  };
  await reportViolation(violation);
};

// ─────────────────────────────────────────────────────────────────────────────
// 6. VÉRIFICATION COMPLÈTE (point d'entrée principal)
// ─────────────────────────────────────────────────────────────────────────────

// Throttle pour la vérification de distance inter-joueurs (max 1x / 10s)
const lastDistanceCheckAt = new Map<string, number>();

export const runAntiCheatChecks = async (
  playerId: string,
  gameId: string,
  newPosition: Position,
  isGameStarting: boolean = false
): Promise<AntiCheatResult> => {

  // 1. Vérification de zone au démarrage
  if (isGameStarting) {
    const zoneResult = await validatePlayerStartPosition(playerId, gameId, newPosition);
    if (!zoneResult.valid && zoneResult.violation) {
      zoneResult.violation.gameId = gameId;
      await reportViolation(zoneResult.violation);
      return zoneResult;
    }
  }

  // 2. Vérification de vitesse
  const speedResult = validatePositionSpeed(playerId, newPosition);
  if (!speedResult.valid && speedResult.violation) {
    speedResult.violation.gameId = gameId;
    await reportViolation(speedResult.violation);
    return speedResult;
  }

  // 3. Vérification distance inter-joueurs (throttlé : 1 fois par 10 secondes par game)
  const lastCheck = lastDistanceCheckAt.get(gameId) ?? 0;
  const now = Date.now();
  if (now - lastCheck > 10_000) {
    lastDistanceCheckAt.set(gameId, now);
    const distResult = await checkInterPlayerDistances(gameId, playerId);
    if (!distResult.valid && distResult.violation) {
      await reportViolation(distResult.violation);
      return distResult;
    }
  }

  // 4. Mettre à jour l'horodatage d'activité GPS
  pingGpsActivity(playerId);

  return { valid: true };
};
