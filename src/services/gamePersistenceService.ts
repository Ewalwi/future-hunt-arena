/**
 * Game Persistence Service
 *
 * Handles automatic re-login and session recovery
 * Stores game state in localStorage for seamless reconnection
 */

interface GameSession {
  gameId: string;
  gameCode: string;
  playerId: string;
  playerName: string;
  sessionId: string;
  gameStatus: "lobby" | "playing" | "finished";
  role: "hunter" | "prey" | "waiting" | "spectator";
  joinedAt: number;
  lastActiveAt: number;
}

const SESSION_KEY = "manhunt_game_session";
const SESSION_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Save current game session to localStorage
 */
export const saveGameSession = (
  session: Omit<GameSession, "lastActiveAt">,
): void => {
  try {
    const sessionData: GameSession = {
      ...session,
      lastActiveAt: Date.now(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    console.log("💾 Game session saved:", sessionData.gameCode);
  } catch (error) {
    console.error("❌ Failed to save game session:", error);
  }
};

/**
 * Get saved game session from localStorage
 */
export const getSavedGameSession = (): GameSession | null => {
  try {
    const savedData = localStorage.getItem(SESSION_KEY);
    if (!savedData) return null;

    const session: GameSession = JSON.parse(savedData);

    // Check if session is expired
    const age = Date.now() - session.lastActiveAt;
    if (age > SESSION_EXPIRY_MS) {
      console.log("⏰ Game session expired");
      clearGameSession();
      return null;
    }

    console.log(
      "📦 Found saved session:",
      session.gameCode,
      `(${Math.floor(age / 1000)}s ago)`,
    );
    return session;
  } catch (error) {
    console.error("❌ Failed to load game session:", error);
    return null;
  }
};

/**
 * Update session activity timestamp
 */
export const updateSessionActivity = (): void => {
  try {
    const savedData = localStorage.getItem(SESSION_KEY);
    if (!savedData) return;

    const session: GameSession = JSON.parse(savedData);
    session.lastActiveAt = Date.now();
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (error) {
    console.error("❌ Failed to update session activity:", error);
  }
};

/**
 * Clear saved game session
 */
export const clearGameSession = (): void => {
  try {
    localStorage.removeItem(SESSION_KEY);
    console.log("🗑️ Game session cleared");
  } catch (error) {
    console.error("❌ Failed to clear game session:", error);
  }
};

/**
 * Check if there's an active session
 */
export const hasActiveSession = (): boolean => {
  const session = getSavedGameSession();
  return session !== null && session.gameStatus !== "finished";
};

/**
 * Update session game status
 */
export const updateSessionStatus = (
  status: GameSession["gameStatus"],
): void => {
  try {
    const savedData = localStorage.getItem(SESSION_KEY);
    if (!savedData) return;

    const session: GameSession = JSON.parse(savedData);
    session.gameStatus = status;
    session.lastActiveAt = Date.now();
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    console.log("📝 Session status updated:", status);
  } catch (error) {
    console.error("❌ Failed to update session status:", error);
  }
};

/**
 * Update session role
 */
export const updateSessionRole = (role: GameSession["role"]): void => {
  try {
    const savedData = localStorage.getItem(SESSION_KEY);
    if (!savedData) return;

    const session: GameSession = JSON.parse(savedData);
    session.role = role;
    session.lastActiveAt = Date.now();
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    console.log("👤 Session role updated:", role);
  } catch (error) {
    console.error("❌ Failed to update session role:", error);
  }
};

/**
 * Setup heartbeat to keep session alive
 * Returns cleanup function
 */
export const startSessionHeartbeat = (
  intervalMs: number = 30000,
): (() => void) => {
  const intervalId = setInterval(() => {
    updateSessionActivity();
  }, intervalMs);

  // Also update on visibility change
  const handleVisibilityChange = () => {
    if (!document.hidden) {
      updateSessionActivity();
    }
  };

  document.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    clearInterval(intervalId);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
};
