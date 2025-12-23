import { GameSettings } from "@/components/GameSettingsDialog";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";

interface Player {
  id: string;
  game_id: string;
  player_name: string;
  session_id: string;
  role: "waiting" | "hunter" | "prey";
  status: "alive" | "eliminated" | "winner";
  latitude: number | null;
  longitude: number | null;
  last_position_at: string | null;
}

interface Game {
  id: string;
  code: string;
  host_id: string;
  status: "lobby" | "playing" | "finished";
  duration_minutes: number;
  hunter_vision_radius_meters: number;
  started_at: string | null;
  ends_at: string | null;
  winner_id: string | null;
}

interface Trap {
  id: string;
  game_id: string;
  player_id: string;
  trap_type:
    | "fake_position"
    | "radar_jam"
    | "decoy"
    | "speed_boost"
    | "invisibility";
  latitude: number;
  longitude: number;
  radius_meters: number;
  is_active: boolean;
  triggered_by: string | null;
  triggered_at: string | null;
  expires_at: string;
}

interface GameEvent {
  id: string;
  game_id: string;
  event_type: string;
  message: string;
  player_id: string | null;
  data: unknown;
  created_at: string;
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
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionId = getSessionId();

  // Generate unique game code
  const generateCode = (): string => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let result = "";
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  // Create a new game
  const createGame = async (playerName: string): Promise<string | null> => {
    setLoading(true);
    setError(null);

    try {
      const code = generateCode();

      // Create game
      const { data: gameData, error: gameError } = await supabase
        .from("games")
        .insert({
          code,
          host_id: sessionId,
          status: "lobby",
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

      return code;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setLoading(false);
    }
  };

  // Join an existing game
  const joinGame = async (
    code: string,
    playerName: string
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

      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Start the game (host only)
  const startGame = async (settings: GameSettings): Promise<boolean> => {
    if (!game || game.host_id !== sessionId) return false;

    try {
      console.log("🎮 Starting game with settings:", settings);

      // Determine roles while preserving any preselected roles
      const currentPlayers = [...players];

      // If someone already is marked 'prey', prefer that; else pick one randomly
      let preyPlayer = currentPlayers.find((p) => p.role === "prey") || null;
      if (!preyPlayer) {
        preyPlayer =
          currentPlayers[Math.floor(Math.random() * currentPlayers.length)];
      }

      console.log("👥 Assigning roles (respecting preselection if any):", {
        prey: preyPlayer.player_name,
        players: currentPlayers.map((p) => ({
          name: p.player_name,
          role: p.role,
        })),
      });

      // Set prey explicitly
      const { data: updatedPrey, error: preyError } = await supabase
        .from("game_players")
        .update({ role: "prey" })
        .eq("id", preyPlayer.id)
        .select()
        .single();

      if (preyError) throw preyError;
      console.log("🎯 Prey assigned:", updatedPrey);

      // Ensure all other players are hunters (convert waiting to hunter)
      for (const p of currentPlayers) {
        if (p.id === preyPlayer!.id) continue;
        if (p.role === "hunter") continue; // already hunter

        const { data: updatedHunter, error: hunterError } = await supabase
          .from("game_players")
          .update({ role: "hunter" })
          .eq("id", p.id)
          .select()
          .single();

        if (hunterError) throw hunterError;
        console.log("🏹 Hunter assigned or confirmed:", updatedHunter);
      }

      // Start game
      const now = new Date();
      const endsAt = new Date(
        now.getTime() + settings.gameDuration * 60 * 1000
      );

      console.log("⏰ Game timing:", {
        starts: now.toISOString(),
        ends: endsAt.toISOString(),
        duration: settings.gameDuration,
      });

      const { data: updatedGame, error: updateError } = await supabase
        .from("games")
        .update({
          status: "playing",
          started_at: now.toISOString(),
          ends_at: endsAt.toISOString(),
          duration_minutes: settings.gameDuration,
          hunter_vision_radius_meters: settings.hunterVisionRadius,
        })
        .eq("id", game.id)
        .select()
        .single();

      if (updateError) throw updateError;
      console.log("✅ Game started:", updatedGame);

      // Update local state immediately
      setGame(updatedGame as Game);

      // Also fetch players now to reflect role assignments immediately
      try {
        const { data: refreshedPlayers, error: fetchPlayersError } =
          await supabase
            .from("game_players")
            .select()
            .eq("game_id", updatedGame.id);
        if (!fetchPlayersError && refreshedPlayers) {
          setPlayers(refreshedPlayers as Player[]);
          const me = refreshedPlayers.find(
            (p: Player) => p.session_id === sessionId
          );
          if (me) setCurrentPlayer(me as Player);
        }
      } catch (e) {
        // ignore
      }

      // Add event
      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "game_started",
        message: "La chasse commence !",
      });

      return true;
    } catch (err: unknown) {
      console.error("❌ Error starting game:", err);
      setError(err instanceof Error ? err.message : String(err));
      return false;
    }
  };

  // Update player position
  const updatePosition = async (latitude: number, longitude: number) => {
    if (!currentPlayer) return;

    try {
      await supabase
        .from("game_players")
        .update({
          latitude,
          longitude,
          last_position_at: new Date().toISOString(),
        })
        .eq("id", currentPlayer.id);
    } catch (err: unknown) {
      console.error("Error updating position:", err);
    }
  };

  // Place a trap (prey only)
  const placeTrap = async (
    trapType: Trap["trap_type"],
    latitude: number,
    longitude: number,
    durationMinutes: number = 5
  ): Promise<boolean> => {
    if (!game || !currentPlayer || currentPlayer.role !== "prey") return false;

    try {
      const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

      const { error } = await supabase.from("traps").insert({
        game_id: game.id,
        player_id: currentPlayer.id,
        trap_type: trapType,
        latitude,
        longitude,
        radius_meters: 50,
        expires_at: expiresAt.toISOString(),
      });

      if (error) throw error;

      // Add event
      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "trap_placed",
        message: `Piège ${trapType} déployé !`,
        player_id: currentPlayer.id,
      });

      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  // Allow changing a player's role while in the lobby.
  // If `byPlayerId` is provided, it's the player requesting the change (used for permissions).
  const setPlayerRole = async (
    playerId: string,
    role: Player["role"]
  ): Promise<boolean> => {
    if (!game) return false;
    if (game.status !== "lobby") return false; // only in lobby

    try {
      // Basic permission: allow if the requester (this session) is the host or the player themself
      if (sessionId !== game.host_id && currentPlayer?.id !== playerId) {
        // not allowed
        return false;
      }

      const { error } = await supabase
        .from("game_players")
        .update({ role })
        .eq("id", playerId);

      if (error) throw error;

      // Create event for UI feedback
      await supabase.from("game_events").insert({
        game_id: game.id,
        event_type: "role_changed",
        message: `Rôle mis à jour : ${role}`,
        player_id: playerId,
      });

      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  // Capture prey (hunter only)
  const capturePrey = async (preyId: string): Promise<boolean> => {
    if (!game || !currentPlayer || currentPlayer.role !== "hunter")
      return false;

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

      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    }
  };

  // Leave game
  const leaveGame = async () => {
    if (!currentPlayer) return;

    try {
      await supabase.from("game_players").delete().eq("id", currentPlayer.id);

      setGame(null);
      setCurrentPlayer(null);
      setPlayers([]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  // Subscribe to realtime updates
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only depend on game.id and sessionId intentionally
  useEffect(() => {
    if (!game) return;

    console.log("🔌 Setting up realtime subscriptions for game:", game.id);

    // Fetch initial players
    const fetchPlayers = async () => {
      const { data, error } = await supabase
        .from("game_players")
        .select()
        .eq("game_id", game.id);

      if (error) {
        console.error("Error fetching players:", error);
      } else {
        console.log("👥 Initial players:", data);
        setPlayers(data as Player[]);
      }
    };

    // Fetch initial traps
    const fetchTraps = async () => {
      const { data } = await supabase
        .from("traps")
        .select()
        .eq("game_id", game.id)
        .eq("is_active", true);
      if (data) setTraps(data as Trap[]);
    };

    fetchPlayers();
    fetchTraps();

    // Subscribe to game changes
    const gameChannel = supabase
      .channel(`game-${game.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "games",
          filter: `id=eq.${game.id}`,
        },
        (payload) => {
          console.log("🎮 Game update:", payload);
          if (payload.new) setGame(payload.new as unknown as Game);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "game_players",
          filter: `game_id=eq.${game.id}`,
        },
        (payload) => {
          console.log("👤 Player update:", payload);
          if (payload.eventType === "INSERT") {
            setPlayers((prev) => {
              const exists = prev.some(
                (p) => p.id === (payload.new as Player).id
              );
              if (exists) return prev;
              return [...prev, payload.new as Player];
            });
          } else if (payload.eventType === "UPDATE") {
            setPlayers((prev) =>
              prev.map((p) =>
                p.id === (payload.new as Player).id
                  ? (payload.new as Player)
                  : p
              )
            );
            if ((payload.new as Player).session_id === sessionId) {
              console.log("✨ Current player updated:", payload.new);
              setCurrentPlayer(payload.new as Player);
            }
          } else if (payload.eventType === "DELETE") {
            setPlayers((prev) =>
              prev.filter((p) => p.id !== (payload.old as Player).id)
            );
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "traps",
          filter: `game_id=eq.${game.id}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            setTraps((prev) => [...prev, payload.new as Trap]);
          } else if (payload.eventType === "UPDATE") {
            setTraps((prev) =>
              prev.map((t) =>
                t.id === (payload.new as Trap).id ? (payload.new as Trap) : t
              )
            );
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "game_events",
          filter: `game_id=eq.${game.id}`,
        },
        (payload) => {
          const newEvent = payload.new as GameEvent;
          setEvents((prev) => {
            if (prev.some((e) => e.id === newEvent.id)) return prev;
            return [...prev, newEvent];
          });

          // Show notification (deduplicated)
          try {
            if (
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              // prevent spamming the same event multiple times
              if ((window as any).__lastNotifiedEventId !== newEvent.id) {
                (window as any).__lastNotifiedEventId = newEvent.id;
                new Notification("Manhunt", { body: newEvent.message });
              }
            }
          } catch (e) {
            // ignore notification failures
          }
        }
      )
      .subscribe((status) => {
        console.log("📡 Subscription status:", status);
      });

    return () => {
      console.log("🔌 Cleaning up subscriptions");
      supabase.removeChannel(gameChannel);
    };
  }, [game?.id, sessionId]);

  return {
    game,
    players,
    currentPlayer,
    traps,
    events,
    loading,
    error,
    sessionId,
    isHost: game?.host_id === sessionId,
    createGame,
    joinGame,
    startGame,
    updatePosition,
    placeTrap,
    capturePrey,
    leaveGame,
    setPlayerRole,
  };
};
