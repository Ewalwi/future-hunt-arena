/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Multiplayer Hook - Refactored
 *
 * Manages all multiplayer game logic using the new backend services
 * Optimized for performance and reliability
 */

import { supabase, getOrCreateSessionId as getOrCreateAuthSessionId } from "@/integrations/supabase/client";
import {
  clearGameSession,
  getSavedGameSession,
  saveGameSession,
  startSessionHeartbeat,
  updateSessionRole,
  updateSessionStatus,
} from "@/services/gamePersistenceService";
import {
  startGameTimer,
  subscribeToGameTimer,
  TimerState,
} from "@/services/gameTimerService";
import {
  checkProximityCapture,
  checkTrapTriggers,
  Position,
  updatePlayerPosition as updatePositionService,
} from "@/services/gpsService";
import {
  cleanupPlayerAntiCheat,
  computeGameZone,
  runAntiCheatChecks,
  startGpsInactivityWatch,
  stopGpsInactivityWatch,
  AntiCheatViolation,
  reportViolation,
} from "@/services/antiCheatService";
import {
  Game,
  GameEvent,
  getInitialGameState,
  Player,
  RealtimeCallbacks,
  subscribeToGame,
  Trap,
  unsubscribeFromGame,
} from "@/services/realtimeSyncService";
import {
  ActiveTrapEffect,
  applyTrapEffectToAllHunters,
  getActiveEffectsForGame,
} from "@/services/trapEffectsService";
import { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { v4 as uuidv4 } from "uuid";

export interface GameSettings {
  gameDuration: number;
  hunterVisionRadius: number;
  trapsEnabled: boolean;
}

// Get or create a LOCAL fallback session ID — utilisé uniquement comme
// valeur immédiate au tout premier rendu, avant que l'identifiant
// d'authentification anonyme Supabase (auth.uid()) ne soit disponible.
// Appelé UNE seule fois au niveau module, pas dans le corps du hook
// (évite un accès localStorage à chaque render).
const _getOrCreateSessionId = (): string => {
  let sessionId = localStorage.getItem("manhunt_session_id");
  if (!sessionId) {
    sessionId = uuidv4();
    localStorage.setItem("manhunt_session_id", sessionId);
  }
  return sessionId;
};
const SESSION_ID = _getOrCreateSessionId();

export const useMultiplayer = () => {
  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [traps, setTraps] = useState<Trap[]>([]);
  const [activeEffects, setActiveEffects] = useState<ActiveTrapEffect[]>([]);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timerState, setTimerState] = useState<TimerState | null>(null);

  // sessionId démarre avec le fallback local (affichage/actions immédiats dès
  // le premier rendu), puis est remplacé par l'identifiant d'authentification
  // anonyme Supabase (auth.uid()) dès qu'il est disponible (généralement en
  // quelques dizaines de ms). C'est cet identifiant qui doit être utilisé
  // partout : les policies RLS côté serveur vérifient désormais réellement
  // "qui" fait chaque requête via cette valeur.
  const [sessionId, setSessionId] = useState<string>(SESSION_ID);
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const timerUnsubscribeRef = useRef<(() => void) | null>(null);
  const heartbeatCleanupRef = useRef<(() => void) | null>(null);

  // Upgrade vers un identifiant vérifiable (auth anonyme Supabase) dès que
  // possible. Si l'auth anonyme n'est pas activée côté projet, on reste sur
  // le fallback local (le jeu continue de fonctionner, juste avec une
  // sécurité par joueur dégradée le temps d'activer le paramètre).
  useEffect(() => {
    let cancelled = false;
    getOrCreateAuthSessionId().then((id) => {
      if (!cancelled && id && id !== sessionId) {
        setSessionId(id);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-rejoin on mount if there's a saved session
  useEffect(() => {
    const attemptAutoRejoin = async () => {
      const savedSession = getSavedGameSession();
      if (!savedSession || savedSession.gameStatus === "finished") {
        return;
      }

      if (import.meta.env.DEV) console.log("Attempting auto-rejoin to game:", savedSession.gameCode);
      setLoading(true);

      try {
        // Verify game still exists and is active
        const { data: gameData, error: gameError } = await supabase
          .from("games")
          .select()
          .eq("id", savedSession.gameId)
          .maybeSingle();

        if (gameError) throw gameError;
        if (!gameData) {
          if (import.meta.env.DEV) console.log("Game no longer exists");
          clearGameSession();
          return;
        }

        // Verify player still exists
        const { data: playerData, error: playerError } = await supabase
          .from("game_players")
          .select()
          .eq("id", savedSession.playerId)
          .maybeSingle();

        if (playerError) throw playerError;
        if (!playerData) {
          if (import.meta.env.DEV) console.log("Player no longer exists");
          clearGameSession();
          return;
        }

        // Restore game state
        setGame(gameData as Game);
        setCurrentPlayer(playerData as Player);
        if (import.meta.env.DEV) console.log("Auto-rejoined successfully!");

        // Start heartbeat
        if (heartbeatCleanupRef.current) {
          heartbeatCleanupRef.current();
        }
        heartbeatCleanupRef.current = startSessionHeartbeat();
      } catch (err: any) {
        console.error("Error auto-rejoin failed:", err);
        clearGameSession();
      } finally {
        setLoading(false);
      }
    };

    attemptAutoRejoin();

    // Cleanup heartbeat on unmount
    return () => {
      if (heartbeatCleanupRef.current) {
        heartbeatCleanupRef.current();
        heartbeatCleanupRef.current = null;
      }
    };
  }, []); // Run once on mount

  // ============================================
  // GAME MANAGEMENT
  // ============================================

  /**
   * Create a new game
   */
  const createGame = async (playerName: string): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      // Generate unique code
      const { data: codeData, error: codeError } =
        await supabase.rpc("generate_game_code");
      if (codeError) throw codeError;

      const code = codeData as string;

      // Create game
      const { data: gameData, error: gameError } = await supabase
        .from("games")
        .insert({
          code,
          host_id: sessionId,
          status: "lobby",
          duration_minutes: 30,
          hunter_vision_radius_meters: 100,
        })
        .select()
        .single();

      if (gameError) throw gameError;

      // Join as player
      const { data: playerData, error: playerError } = await supabase
        .from("game_players")
        .insert({
          game_id: gameData.id,
          player_name: playerName,
          session_id: sessionId,
          role: "waiting",
          status: "alive",
        })
        .select()
        .single();

      if (playerError) throw playerError;

      setGame(gameData as Game);
      setCurrentPlayer(playerData as Player);
      setPlayers([playerData as Player]);

      // Save session for auto-rejoin
      saveGameSession({
        gameId: gameData.id,
        gameCode: code,
        playerId: playerData.id,
        playerName,
        sessionId,
        gameStatus: "lobby",
        role: "waiting",
        joinedAt: Date.now(),
      });

      // Start heartbeat
      if (heartbeatCleanupRef.current) {
        heartbeatCleanupRef.current();
      }
      heartbeatCleanupRef.current = startSessionHeartbeat();

      if (import.meta.env.DEV) console.log("Game created:", code);
      return code;
    } catch (err: any) {
      console.error("Error creating game:", err);
      setError(err.message || String(err));
      return null;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Join an existing game
   */
  const joinGame = async (
    code: string,
    playerName: string,
  ): Promise<boolean> => {
    setLoading(true);
    setError(null);

    try {
      // Find game
      const { data: gameData, error: gameError } = await supabase
        .from("games")
        .select()
        .eq("code", code.toUpperCase())
        .eq("status", "lobby")
        .maybeSingle();

      if (gameError) throw gameError;
      if (!gameData) {
        setError("Partie non trouvée ou déjà commencée");
        return false;
      }

      // Check if already in game
      const { data: existingPlayer } = await supabase
        .from("game_players")
        .select()
        .eq("game_id", gameData.id)
        .eq("session_id", sessionId)
        .maybeSingle();

      if (existingPlayer) {
        setGame(gameData as Game);
        setCurrentPlayer(existingPlayer as Player);

        // Update saved session
        saveGameSession({
          gameId: gameData.id,
          gameCode: code.toUpperCase(),
          playerId: existingPlayer.id,
          playerName: existingPlayer.player_name,
          sessionId,
          gameStatus: gameData.status as any,
          role: existingPlayer.role as any,
          joinedAt: Date.now(),
        });

        if (import.meta.env.DEV) console.log("Rejoined game:", code);
        return true;
      }

      // Join as new player
      const { data: playerData, error: playerError } = await supabase
        .from("game_players")
        .insert({
          game_id: gameData.id,
          player_name: playerName,
          session_id: sessionId,
          role: "waiting",
          status: "alive",
        })
        .select()
        .single();

      if (playerError) throw playerError;

      setGame(gameData as Game);
      setCurrentPlayer(playerData as Player);

      // Save session for auto-rejoin
      saveGameSession({
        gameId: gameData.id,
        gameCode: code.toUpperCase(),
        playerId: playerData.id,
        playerName,
        sessionId,
        gameStatus: "lobby",
        role: "waiting",
        joinedAt: Date.now(),
      });

      // Start heartbeat
      if (heartbeatCleanupRef.current) {
        heartbeatCleanupRef.current();
      }
      heartbeatCleanupRef.current = startSessionHeartbeat();

      if (import.meta.env.DEV) console.log("Joined game:", code);
      return true;
    } catch (err: any) {
      console.error("Error joining game:", err);
      setError(err.message || String(err));
      return false;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Start the game (host only)
   */
  const startGame = async (settings: GameSettings): Promise<boolean> => {
    // Calculer et sauvegarder la zone de jeu avant de démarrer
    if (game) {
      await computeGameZone(game.id);
    }
    if (!game || game.host_id !== sessionId) {
      setError("Seul l'hôte peut démarrer la partie");
      return false;
    }

    try {
      if (import.meta.env.DEV) console.log("Starting game with settings:", settings);

      // Get all players
      const { data: allPlayers, error: playersError } = await supabase
        .from("game_players")
        .select()
        .eq("game_id", game.id);

      if (playersError) throw playersError;
      if (!allPlayers || allPlayers.length < 2) {
        setError("Au moins 2 joueurs sont requis");
        return false;
      }

      // Determine prey (preferring already selected, else random among non-spectators)
      let preyPlayer = allPlayers.find((p: any) => p.role === "prey");
      if (!preyPlayer) {
        const eligiblePlayers = allPlayers.filter((p: any) => p.role !== "spectator");
        if (eligiblePlayers.length === 0) {
          setError("Aucun joueur éligible (non-spectateur) pour être la proie");
          return false;
        }
        preyPlayer = eligiblePlayers[Math.floor(Math.random() * eligiblePlayers.length)];
      }

      // Update prey role
      const { error: preyError } = await supabase
        .from("game_players")
        .update({ role: "prey" })
        .eq("id", preyPlayer.id);

      if (preyError) throw preyError;

      // Update all non-prey, non-spectator players to hunters
      // Les spectateurs gardent leur rôle : ils n'ont pas à jouer activement.
      const { error: huntersError } = await supabase
        .from("game_players")
        .update({ role: "hunter" })
        .eq("game_id", game.id)
        .neq("id", preyPlayer.id)
        .neq("role", "spectator"); // ← NE PAS écraser le rôle spectateur

      if (huntersError) throw huntersError;

      // Start timer and update game
      const timerResult = await startGameTimer(game.id, settings.gameDuration);
      if (!timerResult.success) {
        throw new Error(timerResult.error || "Failed to start timer");
      }

      // Update game settings
      const { error: gameUpdateError } = await supabase
        .from("games")
        .update({
          hunter_vision_radius_meters: settings.hunterVisionRadius,
          traps_enabled: settings.trapsEnabled,
        })
        .eq("id", game.id);

      if (gameUpdateError) throw gameUpdateError;

      // Add start event
      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "game_started",
        message: "La chasse commence !",
      });

      // Update session status
      updateSessionStatus("playing");

      if (import.meta.env.DEV) console.log("Game started successfully");
      return true;
    } catch (err: any) {
      console.error("Error starting game:", err);
      setError(err.message || String(err));
      return false;
    }
  };

  /**
   * Leave game
   */
  const leaveGame = async () => {
    if (!currentPlayer) return;
    // Nettoyage anti-cheat
    cleanupPlayerAntiCheat(currentPlayer.id);

    try {
      await supabase.from("game_players").delete().eq("id", currentPlayer.id);

      if (realtimeChannelRef.current) {
        await unsubscribeFromGame(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }

      if (timerUnsubscribeRef.current) {
        timerUnsubscribeRef.current();
        timerUnsubscribeRef.current = null;
      }

      setGame(null);
      setCurrentPlayer(null);
      setPlayers([]);
      setTraps([]);
      setEvents([]);
      setTimerState(null);
      setActiveEffects([]);

      clearGameSession();
      if (import.meta.env.DEV) console.log("Left game");
    } catch (err: any) {
      console.error("Error leaving game:", err);
      setError(err.message || String(err));
    }
  };

  /**
   * Finish game.
   *
   * Si winnerId est fourni : ce joueur gagne, tous les autres sont éliminés.
   * Si winnerId est null : la proie est cherchée parmi les joueurs vivants et
   * déclarée vainqueur (temps écoulé = survie = victoire proie).
   * Si aucune proie vivante n'est trouvée (anti-cheat abort pur) : nul.
   */
  const finishGame = useCallback(
    async (winnerId: string | null): Promise<boolean> => {
      if (!game?.id) return false;

      try {
        // Résoudre le vainqueur réel si non fourni
        let resolvedWinnerId = winnerId;
        let finishMessage = "Partie terminée !";

        if (!resolvedWinnerId) {
          // Chercher la proie vivante (temps écoulé → proie gagne)
          const livePrey = players.find(
            (p) => p.role === "prey" && p.status === "alive",
          );
          if (livePrey) {
            resolvedWinnerId = livePrey.id;
            finishMessage = "⏱️ Temps écoulé ! La proie a survécu et remporte la victoire !";
          } else {
            finishMessage = "Partie annulée.";
          }
        }

        const { error: gameError } = await supabase
          .from("games")
          .update({ status: "finished", winner_id: resolvedWinnerId })
          .eq("id", game.id);

        if (gameError) throw gameError;

        if (resolvedWinnerId) {
          await supabase
            .from("game_players")
            .update({ status: "winner" })
            .eq("id", resolvedWinnerId);

          await supabase
            .from("game_players")
            .update({ status: "eliminated" })
            .neq("id", resolvedWinnerId)
            .eq("game_id", game.id);
        } else {
          // Anti-cheat abort sans survivant
          await supabase
            .from("game_players")
            .update({ status: "eliminated" })
            .eq("game_id", game.id);
        }

        await supabase.from("game_events").insert({
          game_id: game.id,
          player_id: resolvedWinnerId,
          event_type: "game_finished",
          message: finishMessage,
        });

        updateSessionStatus("finished");

        if (import.meta.env.DEV) console.log("Game finished, winner:", resolvedWinnerId?.substring(0, 8) ?? "none");
        return true;
      } catch (err: any) {
        console.error("Error finishing game:", err);
        setError(err.message || String(err));
        return false;
      }
    },
    // players inclus car on résout la proie vivante depuis l'état local
    [game?.id, players],
  );

  // ============================================
  // PLAYER ACTIONS
  // ============================================

  /**
   * Capture prey (hunter only)
   */
  const capturePrey = useCallback(
    async (preyId: string): Promise<boolean> => {
      if (!game || !currentPlayer || currentPlayer.role !== "hunter") {
        return false;
      }

      try {
        // Update prey status
        await supabase
          .from("game_players")
          .update({ status: "eliminated" })
          .eq("id", preyId);

        // Update hunter as winner
        await supabase
          .from("game_players")
          .update({ status: "winner" })
          .eq("id", currentPlayer.id);

        // End game
        await supabase
          .from("games")
          .update({
            status: "finished",
            winner_id: currentPlayer.id,
          })
          .eq("id", game.id);

        // Add event
        await supabase.from("game_events").insert({
          game_id: game.id,
          event_type: "prey_captured",
          message: `${currentPlayer.player_name} a capturé la proie !`,
          player_id: currentPlayer.id,
        });

        if (import.meta.env.DEV) console.log("Prey captured");
        return true;
      } catch (err: any) {
        console.error("Error capturing prey:", err);
        setError(err.message || String(err));
        return false;
      }
    },
    [game, currentPlayer],
  );

  /**
   * Eliminate the current player (e.g., for cheating or technical issues)
   */
  /**
   * Eliminate the current player (e.g., for cheating or technical issues)
   *
   * @param reason Human-readable explanation shown to everyone
   * @param source optional source tag – when set to "anticheat" the
   *        event_type/message are adjusted so the UI can clearly indicate the
   *        action came from the anti‑cheat system.
   */
  const eliminateCurrentPlayer = useCallback(
    async (
      reason: string,
      source: "manual" | "anticheat" = "manual",
    ): Promise<boolean> => {
      if (!game || !currentPlayer || game.status !== "playing") {
        return false;
      }

      try {
        // Update player status to eliminated
        await supabase
          .from("game_players")
          .update({ status: "eliminated" })
          .eq("id", currentPlayer.id);

        // Determine event details depending on source
        const eventType =
          source === "anticheat" ? "anticheat_elimination" : "player_eliminated";
        const eventMessage =
          source === "anticheat"
            ? `[ANTI‑TRICHE] ${currentPlayer.player_name} a été éliminé(e). ${reason}`
            : `${currentPlayer.player_name} a été éliminé(e). Raison: ${reason}`;

        // Add game event for elimination (contains data for auditing)
        await supabase.from("game_events").insert({
          game_id: game.id,
          event_type: eventType,
          message: eventMessage,
          player_id: currentPlayer.id,
          data: {
            source,
            reason,
          },
        });

        if (import.meta.env.DEV) console.log(`👋 Player ${currentPlayer.player_name} eliminated.`, { reason, source });

        // Terminer la partie selon le rôle éliminé
        if (currentPlayer.role === "prey") {
          // La proie triche ou est capturée → le chasseur gagne
          const hunter = players.find(
            (p) => p.role === "hunter" && p.status === "alive",
          );
          await finishGame(hunter?.id ?? null);
        } else if (currentPlayer.role === "hunter") {
          // Le chasseur triche → la proie gagne
          const prey = players.find(
            (p) => p.role === "prey" && p.status === "alive",
          );
          await finishGame(prey?.id ?? null);
        }
        // Spectateur éliminé → pas d'impact sur la partie

        return true;
      } catch (err: any) {
        console.error("Error eliminating player:", err);
        setError(err.message || String(err));
        return false;
      }
    },
    [game, currentPlayer, players, finishGame],
  );

  /**
   * Update player position with anti-cheat
   */
  const updatePosition = useCallback(
    async (latitude: number, longitude: number, accuracy: number = 0) => {
      if (!currentPlayer || !game) return;

      const position: Position = {
        latitude,
        longitude,
        accuracy,
        heading: null,
        speed: null,
        timestamp: Date.now(),
      };

      // Ne pas exécuter l'anti‑cheat pour les spectateurs (ils ne sont pas
      // concernés par les règles de jeu et ne doivent pas déclencher de
      // vérifications de distance/ vitesse, etc.)
      if (currentPlayer.role === "spectator") {
        // Mettre quand même à jour la position en base, mais pas d'anti-cheat
        await updatePositionService(currentPlayer.id, position);
        return;
      }

      // ─── ANTI-CHEAT ──────────────────────────────────────────
      const isFirstPosition = !currentPlayer.latitude && !currentPlayer.longitude;
      const antiCheatResult = await runAntiCheatChecks(
        currentPlayer.id,
        game.id,
        position,
        isFirstPosition // valide la zone uniquement sur la 1ère position
      );

      if (!antiCheatResult.valid && antiCheatResult.violation) {
        const { severity, type, details } = antiCheatResult.violation;

        if (severity === "abort") {
          // La partie a déjà été stoppée en DB par reportViolation.
          // On n'a rien d'autre à faire côté client : le realtime onGameUpdate
          // va passer game.status à "finished" pour tout le monde.
          console.warn("🛑 Partie annulée par anti-cheat (abort):", details);
          return;
        }

        if (severity === "elimination") {
          console.warn("🚨 Élimination anti-cheat:", details);
          await eliminateCurrentPlayer(`Anti-cheat: ${type}`, "anticheat");
          return;
        }

        // severity === "warning" : bloquer la mise à jour de position uniquement
        console.warn("⚠️ Anti-cheat warning:", details);
        return;
      }
      // ─────────────────────────────────────────────────────────

      const result = await updatePositionService(currentPlayer.id, position);

      if (result.success && game?.status === "playing") {
        // Check for captures (if hunter)
        if (currentPlayer.role === "hunter") {
          const captureResult = await checkProximityCapture(
            game.id,
            currentPlayer.id,
            position,
          );

          if (captureResult.captured && captureResult.preyId) {
            await capturePrey(captureResult.preyId);
          }
        }

        // Check for trap triggers
        await checkTrapTriggers(currentPlayer.id, game.id, position);
      }
    },
    [currentPlayer, game, capturePrey, eliminateCurrentPlayer],
  );

  /**
   * Place a trap (prey only)
   */
  const placeTrap = async (
    trapType: Trap["trap_type"],
    latitude: number,
    longitude: number,
    durationMinutes: number = 5,
  ): Promise<boolean> => {
    if (!game || !currentPlayer || currentPlayer.role !== "prey") {
      setError("Seule la proie peut placer des piéges");
      return false;
    }

    try {
      const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

      // 1️⃣ Create the trap
      const { data: trapData, error } = await supabase
        .from("traps")
        .insert({
          game_id: game.id,
          player_id: currentPlayer.id,
          trap_type: trapType,
          latitude,
          longitude,
          radius_meters: 50,
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      // 2️⃣ Apply effect immediately to all hunters
      if (import.meta.env.DEV) {
        console.log(
          `🎯 Immediately applying ${trapType} effect to all hunters...`,
        );
      }
      const effectApplied = await applyTrapEffectToAllHunters(
        trapType,
        currentPlayer.id,
        trapData.id,
        game.id,
        durationMinutes,
        { lat: latitude, lng: longitude },
      );

      if (!effectApplied) {
        console.warn("⚠️ Effect application failed, but trap still created");
      }

      // 3️⃣ Log event
      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "trap_placed",
        message: `Piège ${trapType} déployé !`,
        player_id: currentPlayer.id,
      });

      if (import.meta.env.DEV) console.log("✅ Trap placed:", trapType);
      return true;
    } catch (err: any) {
      console.error("Error placing trap:", err);
      setError(err.message || String(err));
      return false;
    }
  };

  /**
   * Set player role (lobby only)
   */
  const setPlayerRole = async (
    playerId: string,
    role: Player["role"],
  ): Promise<boolean> => {
    if (!game || game.status !== "lobby") {
      setError("Les rôles ne peuvent être changés qu'en lobby");
      return false;
    }

    if (sessionId !== game.host_id && currentPlayer?.id !== playerId) {
      setError("Permission refusée");
      return false;
    }

    try {
      const { error } = await supabase
        .from("game_players")
        .update({ role })
        .eq("id", playerId);

      if (error) throw error;

      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "role_changed",
        message: `Rôle mis à jour : ${role}`,
        player_id: playerId,
      });

      // Update session role if it's the current player
      if (playerId === currentPlayer?.id) {
        updateSessionRole(role);
      }

      if (import.meta.env.DEV) console.log("Role changed:", role);
      return true;
    } catch (err: any) {
      console.error("Error changing role:", err);
      setError(err.message || String(err));
      return false;
    }
  };

  // ============================================
  // REALTIME SUBSCRIPTIONS
  // ============================================

  useEffect(() => {
    if (!game?.id) {
      if (realtimeChannelRef.current) {
        if (import.meta.env.DEV) console.log("🔍 Cleaning up realtime (no game)");
        unsubscribeFromGame(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
      if (timerUnsubscribeRef.current) {
        timerUnsubscribeRef.current();
        timerUnsubscribeRef.current = null;
      }
      return;
    }

    // Don't re-subscribe if already subscribed to this game
    if (realtimeChannelRef.current) {
      if (import.meta.env.DEV) console.log("Already subscribed to game:", game.id);

    if (import.meta.env.DEV) console.log("Setting up realtime for game:", game.id);

    // Fetch initial state
    getInitialGameState(game.id).then((state) => {
      if (state.game) setGame(state.game);
      if (state.players.length > 0) {
        setPlayers(state.players);
        const me = state.players.find((p) => p.session_id === sessionId);
        if (me) setCurrentPlayer(me);
      }
      if (state.traps.length > 0) setTraps(state.traps);
      if (state.recentEvents.length > 0) setEvents(state.recentEvents);

      // Also fetch active effects
      getActiveEffectsForGame(game.id).then((effects) => {
        if (effects.length > 0) setActiveEffects(effects);
      });
    });

    // Setup realtime callbacks
    const callbacks: RealtimeCallbacks = {
      onGameUpdate: (updatedGame) => {
        setGame((prevGame) => {
          if (
            !prevGame ||
            prevGame.status !== updatedGame.status ||
            prevGame.duration_minutes !== updatedGame.duration_minutes ||
            prevGame.hunter_vision_radius_meters !==
              updatedGame.hunter_vision_radius_meters ||
            prevGame.started_at !== updatedGame.started_at ||
            prevGame.ends_at !== updatedGame.ends_at ||
            prevGame.winner_id !== updatedGame.winner_id
          ) {
            return updatedGame;
          }
          return prevGame;
        });
      },
      onPlayerJoin: (player) => {
        setPlayers((prev) => {
          if (prev.some((p) => p.id === player.id)) return prev;
          return [...prev, player];
        });
      },
      onPlayerUpdate: (player) => {
        setPlayers((prev) =>
          prev.map((p) => (p.id === player.id ? player : p)),
        );
        if (player.session_id === sessionId) {
          setCurrentPlayer(player);
        }
      },
      onPlayerLeave: (playerId) => {
        setPlayers((prev) => prev.filter((p) => p.id !== playerId));
      },
      onTrapPlaced: (trap) => {
        setTraps((prev) => [...prev, trap]);
      },
      onTrapTriggered: (trap) => {
        if (import.meta.env.DEV) console.log("🔔 Trap triggered (realtime update):", {
          trapId: trap.id.substring(0, 8),
          trapType: trap.trap_type,
        });
        // Just update local state - effects already applied at trap creation
        setTraps((prev) => prev.map((t) => (t.id === trap.id ? trap : t)));
      },
      onEvent: (event) => {
        setEvents((prev) => {
          if (prev.some((e) => e.id === event.id)) return prev;
          return [event, ...prev].slice(0, 50); // Keep last 50 events
        });

        // Desktop notification with a little context
        if ("Notification" in window && Notification.permission === "granted") {
          try {
            const title = event.event_type.startsWith("anticheat")
              ? "ANTI-TRICHE"
              : "Manhunt";
            new Notification(title, { body: event.message });
          } catch (e) {
            // Ignore notification errors
          }
        }

        // log to console for debugging
        if (event.event_type.startsWith("anticheat")) {
          console.warn("🔒 Anti-cheat event:", event);
        }
      },
      onError: (error) => {
        console.error("Realtime error:", error);
        setError(error.message);
      },
    };

    // Subscribe
    const channel = subscribeToGame(game.id, callbacks);
    realtimeChannelRef.current = channel;

    // Cleanup
    return () => {
      if (import.meta.env.DEV) console.log("Cleaning up realtime");
      if (realtimeChannelRef.current) {
        unsubscribeFromGame(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
    };
    }
  }, [game?.id]); // Only re-subscribe if game ID changes

  // Subscribe to trap effects for the whole game
  useEffect(() => {
    if (!game?.id) return;

    if (import.meta.env.DEV) {
      console.log(
        "📡 Setting up trap effects subscription for game:",
        game.id.substring(0, 8),
      );
    }
    // Fetch initial effects
    getActiveEffectsForGame(game.id).then((effects) => {
      if (import.meta.env.DEV) {
        console.log("📦 Initial trap effects fetched:", {
          count: effects.length,
          effects,
        });
      }
      setActiveEffects(effects);
    });

    const channel = supabase
      .channel(`trap_effects_game:${game.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trap_effects",
          filter: `game_id=eq.${game.id}`,
        },
        async () => {
          const effects = await getActiveEffectsForGame(game.id);
          setActiveEffects(effects);
        },
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [game?.id]);

  // Separate effect for timer subscription based on game status
  useEffect(() => {
    // Cleanup previous timer
    if (timerUnsubscribeRef.current) {
      timerUnsubscribeRef.current();
      timerUnsubscribeRef.current = null;
    }

    // Subscribe to timer if game is playing
    if (game?.status === "playing" && game?.id) {
      if (import.meta.env.DEV) console.log("Starting timer subscription for game:", game.id);
      timerUnsubscribeRef.current = subscribeToGameTimer(
        game.id,
        (state) => setTimerState(state),
        (winnerId) => finishGame(winnerId || null),
      );
    }

    // Cleanup on unmount or status change
    return () => {
      if (timerUnsubscribeRef.current) {
        if (import.meta.env.DEV) console.log("Cleaning up timer subscription");
        timerUnsubscribeRef.current();
        timerUnsubscribeRef.current = null;
      }
    };
  }, [game?.status, game?.id, finishGame]);

  // Add a timer to clean up locally expired effects from activeEffects state
  useEffect(() => {
    const intervalId = setInterval(() => {
      setActiveEffects(prevEffects =>
        prevEffects.filter(effect => effect.expiresAt.getTime() > Date.now())
      );
    }, 1000); // Run every second

    return () => clearInterval(intervalId);
  }, []); // Empty dependency array means this runs once on mount and cleans up on unmount

  // helper to write a generic anti‑cheat notification/event
  const reportAntiCheat = useCallback(
    async (
      message: string,
      playerId?: string,
      data: Record<string, any> = {},
    ) => {
      if (!game) return { success: false };
      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "anticheat_alert",
        message,
        player_id: playerId || null,
        data: { source: "anticheat", ...data },
      });
      return { success: true };
    },
    [game],
  );

  /**
   * Permet au host de déclencher manuellement une action anti‑cheat.
   * Sévérité = warning|elimination|abort ; playerId peut être null pour l'abort.
   */
  const hostAntiCheatAction = useCallback(
    async (
      severity: "warning" | "elimination" | "abort",
      playerId: string | null = null,
      details = ""
    ): Promise<boolean> => {
      if (!game) return false;

      // si élimination manuelle, mettre à jour le statut du joueur et terminer la partie si nécessaire
      if (severity === "elimination" && playerId) {
        try {
          await supabase
            .from("game_players")
            .update({ status: "eliminated" })
            .eq("id", playerId);

          const target = players.find((p) => p.id === playerId);
          if (target) {
            if (target.role === "prey") {
              const hunter = players.find(
                (p) => p.role === "hunter" && p.status === "alive",
              );
              await finishGame(hunter?.id ?? null);
            } else if (target.role === "hunter") {
              const prey = players.find(
                (p) => p.role === "prey" && p.status === "alive",
              );
              await finishGame(prey?.id ?? null);
            }
            // spectator elimination n'a pas d'effet sur la partie
          }
        } catch (err: any) {
          console.error("Error applying manual elimination:", err);
        }
      }

      const violation: AntiCheatViolation = {
        type: "manual",
        playerId,
        gameId: game.id,
        severity,
        details: details || `Action manuelle du host (${severity})`,
        timestamp: Date.now(),
      };
      await reportViolation(violation);
      return true;
    },
    [game, players, finishGame]
  );

  return {
    // State
    game,
    players,
    currentPlayer,
    traps,
    activeEffects,
    events,
    loading,
    error,
    timerState,
    sessionId,
    isHost: game?.host_id === sessionId,

    // Actions
    createGame,
    joinGame,
    startGame,
    leaveGame,
    finishGame,
    updatePosition,
    placeTrap,
    capturePrey,
    setPlayerRole,
    eliminateCurrentPlayer,
    reportAntiCheat,
    // host can manually trigger anti-cheat actions
    hostAntiCheatAction,
  };
};
