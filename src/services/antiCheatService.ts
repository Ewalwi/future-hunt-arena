/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Anti-Cheat Service - Future Hunt Arena
 *
 * Détecte et sanctionne les comportements frauduleux :
 * 1. Téléportation / position géographique incohérente (ex: joueur en Asie alors que la partie est à Toulouse)
 * 2. Inactivité GPS (téléphone éteint pendant le tracking)
 * 3. Vitesse de déplacement impossible (speed-hack)
 * 4. Positions invalides / hors zone autorisée
 */

import { supabase } from "@/integrations/supabase/client";
import { calculateDistance, Position } from "./gpsService";

// ─────────────────────────────────────────────────────────────────────────────
// CONSTANTES
// ─────────────────────────────────────────────────────────────────────────────

/** Rayon maximal (mètres) autour du centre de partie où un joueur peut se trouver au démarrage */
const MAX_START_DISTANCE_METERS = 2000; // 2 km

/** Vitesse humaine maximale raisonnable en m/s (environ 36 km/h — sprint rapide) */
const MAX_HUMAN_SPEED_MS = 10;

/** Délai max sans mise à jour GPS avant de considérer le joueur comme inactif (ms) */
const MAX_GPS_INACTIVITY_MS = 45_000; // 45 secondes

/** Intervalle de vérification de l'activité GPS (ms) */
const GPS_INACTIVITY_CHECK_INTERVAL_MS = 15_000; // 15 secondes

/** Nombre d'avertissements avant élimination automatique */
const MAX_WARNINGS_BEFORE_ELIMINATION = 3;

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export type AntiCheatViolationType =
  | "teleportation"       // Position incohérente avec la partie
  | "speed_hack"          // Déplacement trop rapide
  | "gps_inactive"        // GPS éteint / pas de mise à jour
  | "out_of_zone";        // Hors de la zone de jeu au démarrage

export interface AntiCheatViolation {
  type: AntiCheatViolationType;
  playerId: string;
  gameId: string;
  details: string;
  severity: "warning" | "elimination";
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

/**
 * Calcule le centre géographique d'une partie en se basant sur les positions
 * des joueurs déjà enregistrées en base, ou sur le premier joueur qui rejoint.
 *
 * Appelé au moment où le host démarre la partie.
 */
export const computeGameZone = async (
  gameId: string
): Promise<GameZone | null> => {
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

    // Centre = moyenne des positions
    const avgLat = data.reduce((s, p) => s + (p.latitude ?? 0), 0) / data.length;
    const avgLon = data.reduce((s, p) => s + (p.longitude ?? 0), 0) / data.length;

    // Rayon = distance max * 1.5 + 500m de marge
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

    // Sauvegarder la zone dans la table games (colonnes optionnelles)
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

/**
 * Vérifie qu'un joueur se trouve dans la zone autorisée au démarrage.
 * Si la partie n'a pas encore de zone, en calcule une et la sauvegarde.
 */
export const validatePlayerStartPosition = async (
  playerId: string,
  gameId: string,
  position: Position
): Promise<AntiCheatResult> => {
  try {
    // Récupérer la zone depuis la DB
    const { data: gameData } = await supabase
      .from("games")
      .select("zone_center_lat, zone_center_lon, zone_radius_meters")
      .eq("id", gameId)
      .single();

    let zone: GameZone | null = null;

    if (
      gameData &&
      (gameData as any).zone_center_lat != null &&
      (gameData as any).zone_center_lon != null
    ) {
      zone = {
        centerLat: (gameData as any).zone_center_lat,
        centerLon: (gameData as any).zone_center_lon,
        radiusMeters: (gameData as any).zone_radius_meters ?? MAX_START_DISTANCE_METERS,
      };
    }

    // Pas de zone définie : créer à partir des positions actuelles
    if (!zone) {
      zone = await computeGameZone(gameId);
    }

    // Si toujours pas de zone (premier joueur), accepter et enregistrer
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
        details: `Joueur à ${Math.round(distanceToCenter / 1000)}km du centre de la partie (zone autorisée: ${Math.round(zone.radiusMeters / 1000)}km)`,
        severity: "elimination",
        timestamp: Date.now(),
      };

      await reportViolation(violation);

      return { valid: false, violation };
    }

    return { valid: true };
  } catch (err) {
    console.error("❌ Erreur validation position de départ:", err);
    return { valid: true }; // fail-open en cas d'erreur réseau
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. VÉRIFICATION DE LA VITESSE (SPEED-HACK / TÉLÉPORTATION)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Compare la nouvelle position avec la précédente.
 * Détecte les déplacements impossibles à pied.
 */
export const validatePositionSpeed = (
  playerId: string,
  newPosition: Position
): AntiCheatResult => {
  const state = getPlayerState(playerId);

  if (!state.lastPosition) {
    // Première position : l'enregistrer
    state.lastPosition = newPosition;
    state.lastUpdateAt = Date.now();
    return { valid: true };
  }

  const timeDeltaMs = newPosition.timestamp - state.lastPosition.timestamp;

  // Ignorer les mises à jour trop proches dans le temps (< 1s)
  if (timeDeltaMs < 1000) {
    return { valid: true };
  }

  const distanceMeters = calculateDistance(
    state.lastPosition.latitude,
    state.lastPosition.longitude,
    newPosition.latitude,
    newPosition.longitude
  );

  const speedMs = distanceMeters / (timeDeltaMs / 1000);

  if (speedMs > MAX_HUMAN_SPEED_MS) {
    // Tolérer si l'intervalle est très long (reconnexion après absence)
    const timeDeltaMinutes = timeDeltaMs / 60_000;
    if (timeDeltaMinutes > 5) {
      // Plus de 5 min d'absence : on réinitialise sans pénalité
      state.lastPosition = newPosition;
      state.lastUpdateAt = Date.now();
      return { valid: true };
    }

    const violation: AntiCheatViolation = {
      type: "speed_hack",
      playerId,
      gameId: "", // sera rempli par l'appelant
      details: `Vitesse impossible: ${speedMs.toFixed(1)} m/s (${(speedMs * 3.6).toFixed(1)} km/h) sur ${distanceMeters.toFixed(0)}m en ${(timeDeltaMs / 1000).toFixed(1)}s`,
      severity: "warning",
      timestamp: Date.now(),
    };

    state.warningCount++;

    if (state.warningCount >= MAX_WARNINGS_BEFORE_ELIMINATION) {
      violation.severity = "elimination";
    }

    // Ne pas mettre à jour la position en cas de violation
    return { valid: false, violation };
  }

  // Position valide : mettre à jour l'état
  state.lastPosition = newPosition;
  state.lastUpdateAt = Date.now();

  return { valid: true };
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. SURVEILLANCE DE L'INACTIVITÉ GPS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Démarre la surveillance d'inactivité GPS pour un joueur.
 * Si le joueur ne met pas à jour sa position pendant MAX_GPS_INACTIVITY_MS,
 * une violation est déclenchée.
 *
 * @param playerId - ID du joueur
 * @param gameId - ID de la partie
 * @param onViolation - Callback appelé en cas d'inactivité détectée
 */
export const startGpsInactivityWatch = (
  playerId: string,
  gameId: string,
  onViolation: (violation: AntiCheatViolation) => void
): void => {
  const state = getPlayerState(playerId);

  // Nettoyer l'ancien timer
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
        details: `GPS inactif depuis ${inactiveSeconds}s (max autorisé: ${MAX_GPS_INACTIVITY_MS / 1000}s). Avertissement ${state.warningCount}/${MAX_WARNINGS_BEFORE_ELIMINATION}`,
        severity: state.warningCount >= MAX_WARNINGS_BEFORE_ELIMINATION ? "elimination" : "warning",
        timestamp: now,
      };

      await reportViolation(violation);
      onViolation(violation);

      // Réinitialiser le compteur de temps pour ne pas spammer
      state.lastUpdateAt = now;
    }
  }, GPS_INACTIVITY_CHECK_INTERVAL_MS);

  state.inactivityTimerId = timerId;

  console.log(`🔍 Surveillance GPS inactivité démarrée pour ${playerId.substring(0, 8)}`);
};

/**
 * Met à jour l'horodatage de la dernière activité GPS.
 * À appeler à chaque mise à jour de position valide.
 */
export const pingGpsActivity = (playerId: string): void => {
  const state = getPlayerState(playerId);
  state.lastUpdateAt = Date.now();
};

/**
 * Arrête la surveillance d'inactivité GPS pour un joueur.
 */
export const stopGpsInactivityWatch = (playerId: string): void => {
  const state = playerStates.get(playerId);
  if (state?.inactivityTimerId !== null) {
    clearInterval(state.inactivityTimerId!);
    state.inactivityTimerId = null;
    console.log(`🛑 Surveillance GPS arrêtée pour ${playerId.substring(0, 8)}`);
  }
};

/**
 * Nettoie complètement l'état anti-cheat d'un joueur (départ, fin de partie).
 */
export const cleanupPlayerAntiCheat = (playerId: string): void => {
  stopGpsInactivityWatch(playerId);
  playerStates.delete(playerId);
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. RAPPORT DE VIOLATIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Enregistre une violation en base de données et crée un événement de jeu.
 */
export const reportViolation = async (violation: AntiCheatViolation): Promise<void> => {
  try {
    console.warn(`🚨 Anti-cheat violation [${violation.type}] - ${violation.severity}:`, {
      playerId: violation.playerId.substring(0, 8),
      details: violation.details,
    });

    if (!violation.gameId) return;

    // Insérer un événement visible par tous les joueurs
    await supabase.from("game_events").insert({
      game_id: violation.gameId,
      player_id: violation.playerId,
      event_type: "anti_cheat_violation",
      message: violation.severity === "elimination"
        ? `🚨 Un joueur a été détecté en train de tricher et a été éliminé !`
        : `⚠️ Comportement suspect détecté (${violation.type})`,
      data: {
        violation_type: violation.type,
        details: violation.details,
        severity: violation.severity,
        timestamp: violation.timestamp,
      },
    });
  } catch (err) {
    console.error("❌ Erreur lors du rapport de violation:", err);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 5. VÉRIFICATION COMPLÈTE (appelée à chaque updatePosition)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Point d'entrée unique : exécute toutes les vérifications anti-cheat
 * sur une mise à jour de position.
 *
 * @returns `{ valid: true }` si tout est OK,
 *          `{ valid: false, violation }` si une anomalie est détectée.
 */
export const runAntiCheatChecks = async (
  playerId: string,
  gameId: string,
  newPosition: Position,
  isGameStarting: boolean = false
): Promise<AntiCheatResult> => {
  // 1. Vérification de zone (seulement au démarrage ou sur les premières positions)
  if (isGameStarting) {
    const zoneResult = await validatePlayerStartPosition(playerId, gameId, newPosition);
    if (!zoneResult.valid) {
      if (zoneResult.violation) {
        zoneResult.violation.gameId = gameId;
        await reportViolation(zoneResult.violation);
      }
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

  // 3. Mettre à jour l'horodatage d'activité GPS
  pingGpsActivity(playerId);

  return { valid: true };
};
