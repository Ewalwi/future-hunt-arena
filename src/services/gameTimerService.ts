/**
 * Game Timer Service
 * 
 * Manages server-side game timers and automatic game completion
 * Uses Supabase Edge Functions and database triggers for reliability
 */

import { supabase } from "@/integrations/supabase/client";

export interface TimerState {
  gameId: string;
  endsAt: string;
  remainingSeconds: number;
  isExpired: boolean;
}

/**
 * Calculate remaining time for a game
 */
export const calculateRemainingTime = (endsAt: string | null): number => {
  if (!endsAt) return 0;
  
  const endsAtTime = new Date(endsAt).getTime();
  const now = Date.now();
  const remaining = Math.max(0, endsAtTime - now);
  
  return Math.floor(remaining / 1000);
};

/**
 * Get timer state for a game
 */
export const getTimerState = (
  gameId: string,
  endsAt: string | null
): TimerState => {
  const remainingSeconds = calculateRemainingTime(endsAt);
  
  return {
    gameId,
    endsAt: endsAt || "",
    remainingSeconds,
    isExpired: remainingSeconds === 0 && !!endsAt,
  };
};

/**
 * Start game timer - sets the ends_at timestamp
 */
export const startGameTimer = async (
  gameId: string,
  durationMinutes: number
): Promise<{ success: boolean; endsAt?: string; error?: string }> => {
  try {
    const now = new Date();
    const endsAt = new Date(now.getTime() + durationMinutes * 60 * 1000);

    const { data, error } = await supabase
      .from("games")
      .update({
        started_at: now.toISOString(),
        ends_at: endsAt.toISOString(),
        status: "playing",
      })
      .eq("id", gameId)
      .select("ends_at")
      .single();

    if (error) throw error;

    console.log("⏰ Timer started:", {
      gameId,
      duration: durationMinutes,
      startsAt: now.toISOString(),
      endsAt: endsAt.toISOString(),
    });

    return { success: true, endsAt: data.ends_at! };
  } catch (error) {
    console.error("❌ Error starting timer:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
};

/**
 * Check if game timer has expired and finish the game if needed
 * This is called client-side as a backup to server-side triggers
 */
export const checkAndFinishExpiredGame = async (
  gameId: string,
  endsAt: string | null
): Promise<{ finished: boolean; winnerId?: string }> => {
  if (!endsAt) return { finished: false };

  const remainingSeconds = calculateRemainingTime(endsAt);
  if (remainingSeconds > 0) return { finished: false };

  try {
    // Get current game status
    const { data: game } = await supabase
      .from("games")
      .select("status, winner_id")
      .eq("id", gameId)
      .single();

    // Already finished
    if (game?.status === "finished") {
      return { finished: true, winnerId: game.winner_id || undefined };
    }

    // Find the prey (survivor wins)
    const { data: preyPlayer } = await supabase
      .from("game_players")
      .select("id")
      .eq("game_id", gameId)
      .eq("role", "prey")
      .eq("status", "alive")
      .maybeSingle();

    const winnerId: string | null = preyPlayer?.id || null;

    // Update game status
    const { error: gameError } = await supabase
      .from("games")
      .update({
        status: "finished",
        winner_id: winnerId,
      })
      .eq("id", gameId);

    if (gameError) throw gameError;

    // Update player statuses
    if (winnerId) {
      await supabase
        .from("game_players")
        .update({ status: "winner" })
        .eq("id", winnerId);

      await supabase
        .from("game_players")
        .update({ status: "eliminated" })
        .neq("id", winnerId)
        .eq("game_id", gameId);
    } else {
      // No winner - mark all as eliminated
      await supabase
        .from("game_players")
        .update({ status: "eliminated" })
        .eq("game_id", gameId);
    }

    // Add event
    await supabase.from("game_events").insert({
      game_id: gameId,
      player_id: winnerId,
      event_type: "game_finished",
      message: winnerId
        ? "Temps écoulé ! La proie a survécu et remporte la victoire !"
        : "Temps écoulé ! Partie terminée.",
    });

    console.log("⏰ Game finished by timer:", {
      gameId,
      winnerId,
      reason: "timeout",
    });

    return { finished: true, winnerId: winnerId || undefined };
  } catch (error) {
    console.error("❌ Error finishing expired game:", error);
    return { finished: false };
  }
};

/**
 * Subscribe to timer updates for a game
 * Returns an unsubscribe function
 */
export const subscribeToGameTimer = (
  gameId: string,
  onTimerUpdate: (state: TimerState) => void,
  onGameFinished?: (winnerId?: string) => void
): (() => void) => {
  let intervalId: number | null = null;
  let currentEndsAt: string | null = null;
  let isPageVisible = true;

  // Handle page visibility changes to prevent timer drift on mobile
  const handleVisibilityChange = () => {
    isPageVisible = !document.hidden;
    if (isPageVisible && currentEndsAt) {
      // Recalculate when page becomes visible again
      const state = getTimerState(gameId, currentEndsAt);
      onTimerUpdate(state);
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);

  // Initial fetch
  const fetchGameData = async () => {
    const { data } = await supabase
      .from("games")
      .select("ends_at, status, winner_id")
      .eq("id", gameId)
      .single();

    if (data) {
      currentEndsAt = data.ends_at;
      const state = getTimerState(gameId, data.ends_at);
      onTimerUpdate(state);

      if (data.status === "finished" && onGameFinished) {
        onGameFinished(data.winner_id || undefined);
      }
    }
  };

  fetchGameData();

  // Update every second - recalculate from ends_at to avoid drift
  intervalId = window.setInterval(() => {
    if (currentEndsAt) {
      // Always recalculate from current time for accuracy
      const state = getTimerState(gameId, currentEndsAt);
      onTimerUpdate(state);

      // Check if expired and trigger finish
      if (state.isExpired && onGameFinished) {
        checkAndFinishExpiredGame(gameId, currentEndsAt).then((result) => {
          if (result.finished) {
            onGameFinished(result.winnerId);
          }
        });
      }
    }
  }, 1000);

  // Subscribe to game changes
  const channel = supabase
    .channel(`timer-${gameId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "games",
        filter: `id=eq.${gameId}`,
      },
      (payload) => {
        const newGame = payload.new;
        currentEndsAt = newGame.ends_at;
        const state = getTimerState(gameId, newGame.ends_at);
        onTimerUpdate(state);

        if (newGame.status === "finished" && onGameFinished) {
          onGameFinished(newGame.winner_id || undefined);
        }
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    if (intervalId !== null) {
      clearInterval(intervalId);
    }
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    supabase.removeChannel(channel);
  };
};

/**
 * Format remaining seconds as HH:MM:SS
 */
export const formatTimeRemaining = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  return `${String(h).padStart(2, "0")}:${String(m).padStart(
    2,
    "0"
  )}:${String(s).padStart(2, "0")}`;
};

/**
 * Get time progress as percentage (0-100)
 */
export const getTimeProgress = (
  remainingSeconds: number,
  totalDurationMinutes: number
): number => {
  const totalSeconds = totalDurationMinutes * 60;
  if (totalSeconds === 0) return 0;
  return Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100));
};
