/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Real-time Sync Service
 *
 * Manages Supabase realtime subscriptions for game state synchronization
 * Handles players, traps, events, and game updates
 */

import { supabase } from "@/integrations/supabase/client";
import { GameMode } from "@/types/gameModes";
import { RealtimeChannel } from "@supabase/supabase-js";

export type GameStatus = "lobby" | "playing" | "finished";
export type PlayerRole = "waiting" | "hunter" | "prey" | "spectator";
export type PlayerStatus = "alive" | "eliminated" | "winner";

export interface Game {
  id: string;
  code: string;
  host_id: string;
  status: GameStatus;
  game_mode?: GameMode | null;
  duration_minutes: number;
  traps_enabled?: boolean;
  hunter_vision_radius_meters: number;
  started_at: string | null;
  ends_at: string | null;
  winner_id: string | null;
}

export interface Player {
  id: string;
  game_id: string;
  session_id: string;
  player_name: string;
  role: PlayerRole;
  status: PlayerStatus;
  latitude: number | null;
  longitude: number | null;
  position_accuracy: number | null;
  heading: number | null;
  speed: number | null;
  last_position_at: string | null;
}

export interface Trap {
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

export interface GameEvent {
  id: string;
  game_id: string;
  player_id: string | null;
  event_type: string;
  message: string;
  data: any;
  created_at: string;
}

export interface RealtimeCallbacks {
  onGameUpdate?: (game: Game) => void;
  onPlayerJoin?: (player: Player) => void;
  onPlayerUpdate?: (player: Player) => void;
  onPlayerLeave?: (playerId: string) => void;
  onTrapPlaced?: (trap: Trap) => void;
  onTrapTriggered?: (trap: Trap) => void;
  onEvent?: (event: GameEvent) => void;
  onError?: (error: Error) => void;
}

/**
 * Subscribe to all game-related realtime updates
 */
export const subscribeToGame = (
  gameId: string,
  callbacks: RealtimeCallbacks,
): RealtimeChannel => {
  console.log("🔍 Setting up realtime subscriptions for game:", gameId);

  const channel = supabase.channel(`game:${gameId}`, {
    config: {
      broadcast: { self: true },
      presence: { key: gameId },
    },
  });

  // Subscribe to game updates
  channel.on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "games",
      filter: `id=eq.${gameId}`,
    },
    (payload) => {
      console.log("🎮 Game update:", payload.eventType);

      if (payload.eventType === "UPDATE" && callbacks.onGameUpdate) {
        try {
          callbacks.onGameUpdate(payload.new as Game);
        } catch (error) {
          console.error("Error in onGameUpdate callback:", error);
          callbacks.onError?.(error as Error);
        }
      }
    },
  );

  // Subscribe to player changes
  channel.on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "game_players",
      filter: `game_id=eq.${gameId}`,
    },
    (payload) => {
      console.log("👤 Player update:", payload.eventType);

      try {
        switch (payload.eventType) {
          case "INSERT":
            callbacks.onPlayerJoin?.(payload.new as Player);
            break;
          case "UPDATE":
            callbacks.onPlayerUpdate?.(payload.new as Player);
            break;
          case "DELETE":
            callbacks.onPlayerLeave?.((payload.old as any).id);
            break;
        }
      } catch (error) {
        console.error("Error in player callback:", error);
        callbacks.onError?.(error as Error);
      }
    },
  );

  // Subscribe to trap changes
  channel.on(
    "postgres_changes",
    {
      event: "*",
      schema: "public",
      table: "traps",
      filter: `game_id=eq.${gameId}`,
    },
    (payload) => {
      console.log("💣 Trap update:", payload.eventType);

      try {
        const trap = payload.new as Trap;

        if (payload.eventType === "INSERT") {
          callbacks.onTrapPlaced?.(trap);
        } else if (payload.eventType === "UPDATE" && !trap.is_active) {
          callbacks.onTrapTriggered?.(trap);
        }
      } catch (error) {
        console.error("Error in trap callback:", error);
        callbacks.onError?.(error as Error);
      }
    },
  );

  // Subscribe to events
  channel.on(
    "postgres_changes",
    {
      event: "INSERT",
      schema: "public",
      table: "game_events",
      filter: `game_id=eq.${gameId}`,
    },
    (payload) => {
      console.log("📢 New event:", (payload.new as GameEvent).event_type);

      try {
        callbacks.onEvent?.(payload.new as GameEvent);
      } catch (error) {
        console.error("Error in event callback:", error);
        callbacks.onError?.(error as Error);
      }
    },
  );

  // Subscribe to channel
  channel.subscribe((status) => {
    console.log("📡 Subscription status:", status);

    if (status === "SUBSCRIBED") {
      console.log("✅ Successfully subscribed to game:", gameId);
    } else if (status === "CHANNEL_ERROR") {
      console.error("❌ Channel error for game:", gameId);
      callbacks.onError?.(new Error("Realtime channel error"));
    } else if (status === "TIMED_OUT") {
      console.error("⏳️ Subscription timed out for game:", gameId);
      callbacks.onError?.(new Error("Realtime subscription timeout"));
    } else if (status === "CLOSED") {
      console.log("🔍 Channel closed for game:", gameId);
    }
  });

  return channel;
};

/**
 * Unsubscribe from game updates
 */
export const unsubscribeFromGame = async (
  channel: RealtimeChannel,
): Promise<void> => {
  try {
    await supabase.removeChannel(channel);
    console.log("✅ Successfully unsubscribed from game");
  } catch (error) {
    console.error("❌ Error unsubscribing:", error);
  }
};

/**
 * Broadcast a custom event to all players in the game
 */
export const broadcastToGame = async (
  gameId: string,
  eventType: string,
  data: any,
): Promise<{ success: boolean; error?: string }> => {
  try {
    const channel = supabase.channel(`game:${gameId}`);

    await channel.send({
      type: "broadcast",
      event: eventType,
      payload: data,
    });

    console.log("📡 Broadcasted event:", eventType);
    return { success: true };
  } catch (error) {
    console.error("❌ Error broadcasting:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

/**
 * Track player presence in a game
 */
export const trackPlayerPresence = (
  gameId: string,
  playerId: string,
  playerName: string,
  onPresenceChange?: (players: Map<string, any>) => void,
): RealtimeChannel => {
  const channel = supabase.channel(`presence:${gameId}`);

  channel
    .on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      const players = new Map();

      Object.entries(state).forEach(([key, presences]) => {
        const presence = presences[0] as any;
        players.set(key, presence);
      });

      console.log("👥 Presence synced:", players.size, "players online");
      onPresenceChange?.(players);
    })
    .on("presence", { event: "join" }, ({ key, newPresences }) => {
      console.log("👋 Player joined presence:", key);
    })
    .on("presence", { event: "leave" }, ({ key, leftPresences }) => {
      console.log("👋 Player left presence:", key);
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await channel.track({
          player_id: playerId,
          player_name: playerName,
          online_at: new Date().toISOString(),
        });
      }
    });

  return channel;
};

/**
 * Get initial game state (for new subscribers)
 */
export const getInitialGameState = async (
  gameId: string,
): Promise<{
  game: Game | null;
  players: Player[];
  traps: Trap[];
  recentEvents: GameEvent[];
}> => {
  try {
    // Fetch game
    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("*")
      .eq("id", gameId)
      .single();

    if (gameError) throw gameError;

    // Fetch players
    const { data: players, error: playersError } = await supabase
      .from("game_players")
      .select("*")
      .eq("game_id", gameId)
      .order("created_at", { ascending: true });

    if (playersError) throw playersError;

    // Fetch active traps
    const { data: traps, error: trapsError } = await supabase
      .from("traps")
      .select("*")
      .eq("game_id", gameId)
      .eq("is_active", true);

    if (trapsError) throw trapsError;

    // Fetch recent events (last 50)
    const { data: events, error: eventsError } = await supabase
      .from("game_events")
      .select("*")
      .eq("game_id", gameId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (eventsError) throw eventsError;

    console.log("📦 Fetched initial game state:", {
      game: game.code,
      players: players.length,
      traps: traps?.length || 0,
      events: events?.length || 0,
    });

    return {
      game: game as Game,
      players: (players as Player[]) || [],
      traps: (traps as Trap[]) || [],
      recentEvents: (events as GameEvent[]) || [],
    };
  } catch (error) {
    console.error("❌ Error fetching initial game state:", error);
    return {
      game: null,
      players: [],
      traps: [],
      recentEvents: [],
    };
  }
};

/**
 * Optimistic update helper - apply local change immediately, sync with server
 */
export const optimisticUpdate = async <T>(
  localUpdateFn: () => void,
  serverUpdateFn: () => Promise<T>,
  rollbackFn?: () => void,
): Promise<{ success: boolean; data?: T; error?: string }> => {
  // Apply local change immediately
  localUpdateFn();

  try {
    // Sync with server
    const data = await serverUpdateFn();
    return { success: true, data };
  } catch (error) {
    // Rollback on error
    console.error("❌ Optimistic update failed, rolling back:", error);
    rollbackFn?.();
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};
