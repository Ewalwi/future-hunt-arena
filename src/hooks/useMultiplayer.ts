/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Multiplayer Hook - Refactored
 *
 * Manages all multiplayer game logic using the new backend services
 * Optimized for performance and reliability
 */

import { supabase } from "@/integrations/supabase/client";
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

// Get or create session ID
const getSessionId = (): string => {
  let sessionId = localStorage.getItem("manhunt_session_id");
  if (!sessionId) {
    sessionId = uuidv4();
    localStorage.setItem("manhunt_session_id", sessionId);
  }
  return sessionId;
};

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

  const sessionId = getSessionId();
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const timerUnsubscribeRef = useRef<(() => void) | null>(null);
  const heartbeatCleanupRef = useRef<(() => void) | null>(null);

  // Auto-rejoin on mount if there's a saved session
  useEffect(() => {
    const attemptAutoRejoin = async () => {
      const savedSession = getSavedGameSession();
      if (!savedSession || savedSession.gameStatus === "finished") {
        return;
      }

      console.log("Attempting auto-rejoin to game:", savedSession.gameCode);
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
          console.log("Game no longer exists");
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
          console.log("Player no longer exists");
          clearGameSession();
          return;
        }

        // Restore game state
        setGame(gameData as Game);
        setCurrentPlayer(playerData as Player);
        console.log("Auto-rejoined successfully!");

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
  const createGame = async (
    playerName: string,
    mode: string | null = null,
  ): Promise<string | null> => {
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
          game_mode: mode || "classic",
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

      console.log("Game created:", code);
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
   * Join an existing game — returns the game data so callers can read the mode
   * without relying on React state being synchronously updated.
   */
  const joinGame = async (
    code: string,
    playerName: string,
  ): Promise<{ success: boolean; gameMode?: string }> => {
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
        return { success: false };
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

        console.log("Rejoined game:", code);
        return { success: true, gameMode: (gameData as any).game_mode };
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

      console.log("Joined game:", code);
      return { success: true, gameMode: (gameData as any).game_mode };
    } catch (err: any) {
      console.error("Error joining game:", err);
      setError(err.message || String(err));
      return { success: false };
    } finally {
      setLoading(false);
    }
  };

  /**
   * Start the game (host only)
   * Handles three modes:
   *  - classic      : une proie (déjà choisie ou aléatoire), tous les autres chasseurs
   *  - teaming      : rôles déjà assignés lors du TeamLobby, on les conserve
   *  - battle_royale: un chasseur aléatoire, tous les autres proies (mode infection)
   */
  const startGame = async (settings: GameSettings): Promise<boolean> => {
    if (!game || game.host_id !== sessionId) {
      setError("Seul l'hôte peut démarrer la partie");
      return false;
    }

    try {
      console.log("Starting game with settings:", settings, "mode:", (game as any).game_mode);

      // Get all players
      const { data: allPlayers, error: playersError } = await supabase
        .from("game_players")
        .select()
        .eq("game_id", game.id);

      const gameMode = (game as any).game_mode ?? "classic";
      const minimumPlayersByMode: Record<string, number> = {
        classic: 2,
        teaming: 4,
        battle_royale: 3,
      };
      const minPlayersRequired = minimumPlayersByMode[gameMode] ?? 2;

      if (playersError) throw playersError;
      if (!allPlayers || allPlayers.length < minPlayersRequired) {
        setError(`Au moins ${minPlayersRequired} joueurs sont requis pour ce mode`);
        return false;
      }

      if (gameMode === "teaming") {
        // Les rôles ont déjà été définis lors du TeamLobby — on les respecte.
        const hasHunter = allPlayers.some((p: any) => p.role === "hunter");
        const hasPrey = allPlayers.some((p: any) => p.role === "prey");
        if (!hasHunter || !hasPrey) {
          setError("Il faut au moins un chasseur et une proie pour démarrer");
          return false;
        }
        console.log("Teaming mode: rôles pré-assignés conservés");
      } else if (gameMode === "battle_royale") {
        // Mode infection : un chasseur aléatoire, tout le monde commence proie.
        const randomIndex = Math.floor(Math.random() * allPlayers.length);
        const firstHunter = allPlayers[randomIndex];

        // 1. Tout le monde → prey
        const { error: preyErr } = await supabase
          .from("game_players")
          .update({ role: "prey" })
          .eq("game_id", game.id);
        if (preyErr) throw preyErr;

        // 2. Le chasseur initial → hunter
        const { error: hunterErr } = await supabase
          .from("game_players")
          .update({
            role: "hunter",
            hunter_since: new Date().toISOString(),
          } as any)
          .eq("id", firstHunter.id);
        if (hunterErr) throw hunterErr;

        console.log(`BR: ${firstHunter.player_name} est le premier chasseur (infection)`);

        await supabase.from("game_events").insert({
          game_id: game.id,
          event_type: "role_changed",
          message: `☣️ ${firstHunter.player_name} est le premier chasseur ! L'infection commence…`,
          player_id: firstHunter.id,
        });
      } else {
        // Mode Classic : une proie, tous les autres chasseurs.
        let preyPlayer = allPlayers.find((p: any) => p.role === "prey");
        if (!preyPlayer) {
          preyPlayer = allPlayers[Math.floor(Math.random() * allPlayers.length)];
        }

        const { error: preyError } = await supabase
          .from("game_players")
          .update({ role: "prey" })
          .eq("id", preyPlayer.id);
        if (preyError) throw preyError;

        const { error: huntersError } = await supabase
          .from("game_players")
          .update({ role: "hunter" })
          .eq("game_id", game.id)
          .neq("id", preyPlayer.id);
        if (huntersError) throw huntersError;
      }

      // Start timer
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

      updateSessionStatus("playing");
      console.log("Game started successfully");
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
      console.log("Left game");
    } catch (err: any) {
      console.error("Error leaving game:", err);
      setError(err.message || String(err));
    }
  };

  /**
   * Finish game
   * En mode teaming : marque toute l'équipe gagnante.
   * En mode classic / BR : gagnant individuel.
   */
  const finishGame = useCallback(
    async (winnerId: string | null): Promise<boolean> => {
      if (!game?.id) return false;

      try {
        const { error: gameError } = await supabase
          .from("games")
          .update({ status: "finished", winner_id: winnerId })
          .eq("id", game.id);

        if (gameError) throw gameError;

        if (winnerId) {
          const gameMode = (game as any).game_mode ?? "classic";

          if (gameMode === "teaming") {
            // Chercher l'équipe du gagnant
            const { data: winnerPlayerData } = await supabase
              .from("game_players")
              .select("team_id")
              .eq("id", winnerId)
              .single();

            const winnerTeamId = (winnerPlayerData as any)?.team_id;
            if (winnerTeamId) {
              await supabase
                .from("game_players")
                .update({ status: "winner" })
                .eq("team_id", winnerTeamId)
                .eq("game_id", game.id);

              await supabase
                .from("game_players")
                .update({ status: "eliminated" })
                .or(`team_id.is.null,team_id.neq.${winnerTeamId}`)
                .eq("game_id", game.id);
            } else {
              // Pas d'équipe → gagnant individuel
              await supabase
                .from("game_players")
                .update({ status: "winner" })
                .eq("id", winnerId);
              await supabase
                .from("game_players")
                .update({ status: "eliminated" })
                .neq("id", winnerId)
                .eq("game_id", game.id);
            }
          } else {
            // Classic ou BR : gagnant individuel
            await supabase
              .from("game_players")
              .update({ status: "winner" })
              .eq("id", winnerId);
            await supabase
              .from("game_players")
              .update({ status: "eliminated" })
              .neq("id", winnerId)
              .eq("game_id", game.id);
          }
        } else {
          await supabase
            .from("game_players")
            .update({ status: "eliminated" })
            .eq("game_id", game.id);
        }

        await supabase.from("game_events").insert({
          game_id: game.id,
          player_id: winnerId,
          event_type: "game_finished",
          message: winnerId ? "Partie terminée !" : "Temps écoulé",
        });

        updateSessionStatus("finished");
        console.log("Game finished");
        return true;
      } catch (err: any) {
        console.error("Error finishing game:", err);
        setError(err.message || String(err));
        return false;
      }
    },
    [game?.id, (game as any)?.game_mode],
  );

  // ============================================
  // PLAYER ACTIONS
  // ============================================

  /**
   * Capture prey (hunter only)
   *
   * - Classic   : la partie se termine, le chasseur gagne.
   * - Teaming   : si toutes les proies sont éliminées → fin de partie.
   * - Battle Royale (infection) : la proie devient chasseur.
   *   Si c'est la dernière proie → la partie se termine.
   */
  const capturePrey = useCallback(
    async (preyId: string): Promise<boolean> => {
      if (!game || !currentPlayer || currentPlayer.role !== "hunter") {
        return false;
      }

      const gameMode = (game as any).game_mode ?? "classic";

      try {
        if (gameMode === "battle_royale") {
          // --- MODE INFECTION ---
          // Récupérer l'état actuel de tous les joueurs
          const { data: allPlayers, error: fetchErr } = await supabase
            .from("game_players")
            .select()
            .eq("game_id", game.id);

          if (fetchErr) throw fetchErr;

          const livePrey = (allPlayers ?? []).filter(
            (p: any) => p.role === "prey" && p.status === "alive" && p.id !== preyId,
          );

          const capturedPlayer = (allPlayers ?? []).find(
            (p: any) => p.id === preyId,
          );
          const capturedName = capturedPlayer?.player_name ?? "Un joueur";

          if (livePrey.length === 0) {
            // Dernière proie capturée → fin de partie, les chasseurs gagnent.
            // Le gagnant "symbolique" est le premier chasseur (hunter_since le plus ancien).
            const hunters = (allPlayers ?? []).filter(
              (p: any) => p.role === "hunter" && p.status === "alive",
            );
            const firstHunter = hunters.sort(
              (a: any, b: any) =>
                new Date(a.hunter_since ?? 0).getTime() -
                new Date(b.hunter_since ?? 0).getTime(),
            )[0];

            // Transformer d'abord la dernière proie en chasseur (pour cohérence DB)
            await supabase
              .from("game_players")
              .update({
                role: "hunter",
                hunter_since: new Date().toISOString(),
                captured_at: new Date().toISOString(),
                br_elimination_order: hunters.length + 1,
              } as any)
              .eq("id", preyId);

            await supabase.from("game_events").insert({
              game_id: game.id,
              event_type: "prey_captured",
              message: `☣️ ${capturedName} a été infecté(e) ! Plus aucune proie — les chasseurs gagnent !`,
              player_id: currentPlayer.id,
            });

            await finishGame(firstHunter?.id ?? currentPlayer.id);
          } else {
            // Il reste des proies → transformer la proie capturée en chasseur
            const eliminationOrder = (allPlayers ?? []).filter(
              (p: any) => p.role === "hunter" && p.status === "alive",
            ).length + 1;

            await supabase
              .from("game_players")
              .update({
                role: "hunter",
                hunter_since: new Date().toISOString(),
                captured_at: new Date().toISOString(),
                br_elimination_order: eliminationOrder,
              } as any)
              .eq("id", preyId);

            await supabase.from("game_events").insert({
              game_id: game.id,
              event_type: "prey_captured",
              message: `☣️ ${capturedName} a été infecté(e) et devient chasseur ! ${livePrey.length} proie(s) restante(s).`,
              player_id: currentPlayer.id,
            });
          }
        } else if (gameMode === "teaming") {
          // --- MODE TEAMING ---
          // Éliminer la proie capturée
          await supabase
            .from("game_players")
            .update({ status: "eliminated" })
            .eq("id", preyId);

          await supabase.from("game_events").insert({
            game_id: game.id,
            event_type: "prey_captured",
            message: `${currentPlayer.player_name} a capturé une proie !`,
            player_id: currentPlayer.id,
          });

          // Vérifier s'il reste des proies vivantes
          const { data: remainingPrey } = await supabase
            .from("game_players")
            .select("id")
            .eq("game_id", game.id)
            .eq("role", "prey")
            .eq("status", "alive")
            .neq("id", preyId);

          if (!remainingPrey || remainingPrey.length === 0) {
            // Toutes les proies éliminées → les chasseurs gagnent
            await finishGame(currentPlayer.id);
          }
        } else {
          // --- MODE CLASSIC ---
          await supabase
            .from("game_players")
            .update({ status: "eliminated" })
            .eq("id", preyId);

          await supabase.from("game_events").insert({
            game_id: game.id,
            event_type: "prey_captured",
            message: `${currentPlayer.player_name} a capturé la proie !`,
            player_id: currentPlayer.id,
          });

          await finishGame(currentPlayer.id);
        }

        console.log(`Prey captured (mode: ${gameMode})`);
        return true;
      } catch (err: any) {
        console.error("Error capturing prey:", err);
        setError(err.message || String(err));
        return false;
      }
    },
    [game, currentPlayer, finishGame],
  );

  /**
   * Eliminate the current player (GPS errors, cheating, etc.)
   */
  const eliminateCurrentPlayer = useCallback(
    async (reason: string): Promise<boolean> => {
      if (!game || !currentPlayer || game.status !== "playing") {
        return false;
      }

      const gameMode = (game as any).game_mode ?? "classic";

      try {
        await supabase
          .from("game_players")
          .update({ status: "eliminated" })
          .eq("id", currentPlayer.id);

        await supabase.from("game_events").insert({
          game_id: game.id,
          event_type: "player_eliminated",
          message: `${currentPlayer.player_name} a été éliminé(e). Raison: ${reason}`,
          player_id: currentPlayer.id,
        });

        console.log(`👋 Player ${currentPlayer.player_name} eliminated. Reason: ${reason}`);

        if (currentPlayer.role === "prey") {
          if (gameMode === "battle_royale") {
            // En BR, une proie éliminée hors-capture → vérifier s'il en reste
            const { data: remainingPrey } = await supabase
              .from("game_players")
              .select("id")
              .eq("game_id", game.id)
              .eq("role", "prey")
              .eq("status", "alive")
              .neq("id", currentPlayer.id);

            if (!remainingPrey || remainingPrey.length === 0) {
              const hunter = players.find(
                (p) => p.role === "hunter" && p.status === "alive",
              );
              await finishGame(hunter?.id ?? null);
            }
          } else if (gameMode === "teaming") {
            const { data: remainingPrey } = await supabase
              .from("game_players")
              .select("id")
              .eq("game_id", game.id)
              .eq("role", "prey")
              .eq("status", "alive")
              .neq("id", currentPlayer.id);

            if (!remainingPrey || remainingPrey.length === 0) {
              const hunter = players.find(
                (p) => p.role === "hunter" && p.status === "alive",
              );
              await finishGame(hunter?.id ?? null);
            }
          } else {
            // Classic
            const hunter = players.find(
              (p) => p.role === "hunter" && p.status === "alive",
            );
            await finishGame(hunter?.id ?? null);
          }
        }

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
    [currentPlayer, game, capturePrey],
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
      setError("Seule la proie peut placer des pièges");
      return false;
    }

    try {
      const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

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

      console.log(`🎯 Immediately applying ${trapType} effect to all hunters...`);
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

      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "trap_placed",
        message: `Piège ${trapType} déployé !`,
        player_id: currentPlayer.id,
      });

      console.log("✅ Trap placed and effect applied:", trapType);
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

      if (playerId === currentPlayer?.id) {
        updateSessionRole(role);
      }

      setPlayers((prev) =>
        prev.map((p) => (p.id === playerId ? { ...p, role } : p)),
      );
      setCurrentPlayer((prev) =>
        prev && prev.id === playerId ? { ...prev, role } : prev,
      );

      console.log("Role changed:", role);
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
        console.log("🔍 Cleaning up realtime (no game)");
        unsubscribeFromGame(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
      if (timerUnsubscribeRef.current) {
        timerUnsubscribeRef.current();
        timerUnsubscribeRef.current = null;
      }
      return;
    }

    if (realtimeChannelRef.current) {
      console.log("Already subscribed to game:", game.id);
      return;
    }

    console.log("Setting up realtime for game:", game.id);

    getInitialGameState(game.id).then((state) => {
      if (state.game) setGame(state.game);
      if (state.players.length > 0) {
        setPlayers(state.players);
        const me = state.players.find((p) => p.session_id === sessionId);
        if (me) setCurrentPlayer(me);
      }
      if (state.traps.length > 0) setTraps(state.traps);
      if (state.recentEvents.length > 0) setEvents(state.recentEvents);

      getActiveEffectsForGame(game.id).then((effects) => {
        if (effects.length > 0) setActiveEffects(effects);
      });
    });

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
        setTraps((prev) => prev.map((t) => (t.id === trap.id ? trap : t)));
      },
      onEvent: (event) => {
        setEvents((prev) => {
          if (prev.some((e) => e.id === event.id)) return prev;
          return [event, ...prev].slice(0, 50);
        });

        if ("Notification" in window && Notification.permission === "granted") {
          try {
            new Notification("Manhunt", { body: event.message });
          } catch (e) {
            // Ignore notification errors
          }
        }
      },
      onError: (error) => {
        console.error("Realtime error:", error);
        setError(error.message);
      },
    };

    const channel = subscribeToGame(game.id, callbacks);
    realtimeChannelRef.current = channel;

    return () => {
      console.log("Cleaning up realtime");
      if (realtimeChannelRef.current) {
        unsubscribeFromGame(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
    };
  }, [game?.id]);

  // Subscribe to trap effects for the whole game
  useEffect(() => {
    if (!game?.id) return;

    console.log("📡 Setting up trap effects subscription for game:", game.id.substring(0, 8));

    getActiveEffectsForGame(game.id).then((effects) => {
      console.log("📦 Initial trap effects fetched:", { count: effects.length });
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

  // Timer subscription
  useEffect(() => {
    if (timerUnsubscribeRef.current) {
      timerUnsubscribeRef.current();
      timerUnsubscribeRef.current = null;
    }

    if (game?.status === "playing" && game?.id) {
      console.log("Starting timer subscription for game:", game.id);
      timerUnsubscribeRef.current = subscribeToGameTimer(
        game.id,
        (state) => setTimerState(state),
        () => {
          // Winner/game status will be synced by realtime game updates.
          // Avoid calling finishGame again here (already handled by timer service).
        },
      );
    }

    return () => {
      if (timerUnsubscribeRef.current) {
        timerUnsubscribeRef.current();
        timerUnsubscribeRef.current = null;
      }
    };
  }, [game?.status, game?.id]);

  // Clean up locally expired effects every second
  useEffect(() => {
    const intervalId = setInterval(() => {
      setActiveEffects((prevEffects) =>
        prevEffects.filter((effect) => effect.expiresAt.getTime() > Date.now()),
      );
    }, 1000);

    return () => clearInterval(intervalId);
  }, []);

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
  };
};
