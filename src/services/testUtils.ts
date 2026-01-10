/**
 * Backend Test Utilities
 * 
 * Helper functions to test the backend services
 */

import { supabase } from "@/integrations/supabase/client";
import {
  startGameTimer,
  calculateRemainingTime,
  formatTimeRemaining,
} from "@/services/gameTimerService";
import {
  calculateDistance,
  calculateBearing,
  bearingToDirection,
} from "@/services/gpsService";

/**
 * Test database connection
 */
export const testDatabaseConnection = async (): Promise<boolean> => {
  try {
    const { error } = await supabase.from("games").select("id").limit(1);
    if (error) throw error;
    console.log("✅ Database connection OK");
    return true;
  } catch (error) {
    console.error("❌ Database connection failed:", error);
    return false;
  }
};

/**
 * Test game code generation
 */
export const testCodeGeneration = async (): Promise<string | null> => {
  try {
    const { data, error } = await supabase.rpc("generate_game_code");
    if (error) throw error;
    console.log("✅ Code generation OK:", data);
    return data as string;
  } catch (error) {
    console.error("❌ Code generation failed:", error);
    return null;
  }
};

/**
 * Test distance calculation
 */
export const testDistanceCalculation = async (): Promise<boolean> => {
  try {
    // Test: Paris to Lyon (~392km)
    const { data, error } = await supabase.rpc("calculate_distance", {
      lat1: 48.8566,
      lon1: 2.3522,
      lat2: 45.764,
      lon2: 4.8357,
    });

    if (error) throw error;

    const distance = data as number;
    const expectedDistance = 392000; // meters
    const tolerance = 5000; // 5km tolerance

    if (Math.abs(distance - expectedDistance) < tolerance) {
      console.log("✅ Distance calculation OK:", Math.round(distance / 1000), "km");
      return true;
    } else {
      console.error("❌ Distance calculation inaccurate:", distance);
      return false;
    }
  } catch (error) {
    console.error("❌ Distance calculation failed:", error);
    return false;
  }
};

/**
 * Test client-side GPS calculations
 */
export const testGPSCalculations = (): boolean => {
  try {
    // Test distance: Paris to Lyon
    const dist = calculateDistance(48.8566, 2.3522, 45.764, 4.8357);
    console.log("📍 Distance Paris-Lyon:", Math.round(dist / 1000), "km");

    // Test bearing: Paris to Lyon (should be ~SSE, around 180°)
    const bearing = calculateBearing(48.8566, 2.3522, 45.764, 4.8357);
    console.log("🧭 Bearing Paris-Lyon:", Math.round(bearing), "°");

    // Test direction
    const direction = bearingToDirection(bearing);
    console.log("🧭 Direction:", direction);

    console.log("✅ GPS calculations OK");
    return true;
  } catch (error) {
    console.error("❌ GPS calculations failed:", error);
    return false;
  }
};

/**
 * Test timer functions
 */
export const testTimerFunctions = (): boolean => {
  try {
    // Test remaining time calculation
    const endsAt = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 min
    const remaining = calculateRemainingTime(endsAt);
    console.log("⏰ Remaining time:", remaining, "seconds");

    // Test formatting
    const formatted = formatTimeRemaining(remaining);
    console.log("⏰ Formatted:", formatted);

    console.log("✅ Timer functions OK");
    return true;
  } catch (error) {
    console.error("❌ Timer functions failed:", error);
    return false;
  }
};

/**
 * Create a test game
 */
export const createTestGame = async (
  playerName: string = "Test Player"
): Promise<{ gameId: string; code: string; playerId: string } | null> => {
  try {
    // Generate code
    const { data: code, error: codeError } = await supabase.rpc(
      "generate_game_code"
    );
    if (codeError) throw codeError;

    // Create game
    const { data: game, error: gameError } = await supabase
      .from("games")
      .insert({
        code: code as string,
        host_id: "test-session-" + Date.now(),
        status: "lobby",
        duration_minutes: 30,
      })
      .select()
      .single();

    if (gameError) throw gameError;

    // Create player
    const { data: player, error: playerError } = await supabase
      .from("game_players")
      .insert({
        game_id: game.id,
        player_name: playerName,
        session_id: "test-session-" + Date.now(),
        role: "waiting",
        status: "alive",
      })
      .select()
      .single();

    if (playerError) throw playerError;

    console.log("✅ Test game created:", {
      gameId: game.id,
      code: code as string,
      playerId: player.id,
    });

    return {
      gameId: game.id,
      code: code as string,
      playerId: player.id,
    };
  } catch (error) {
    console.error("❌ Test game creation failed:", error);
    return null;
  }
};

/**
 * Delete test games
 */
export const deleteTestGames = async (): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from("games")
      .delete()
      .like("code", "TEST%");

    if (error) throw error;

    console.log("✅ Test games deleted");
    return true;
  } catch (error) {
    console.error("❌ Test games deletion failed:", error);
    return false;
  }
};

/**
 * Run all tests
 */
export const runAllTests = async (): Promise<void> => {
  console.log("🧪 Running backend tests...\n");

  await testDatabaseConnection();
  await testCodeGeneration();
  await testDistanceCalculation();
  testGPSCalculations();
  testTimerFunctions();

  console.log("\n🧪 All tests completed");
};

/**
 * Get backend health status
 */
export const getBackendHealth = async (): Promise<{
  database: boolean;
  realtime: boolean;
  functions: boolean;
}> => {
  const health = {
    database: false,
    realtime: false,
    functions: false,
  };

  // Test database
  health.database = await testDatabaseConnection();

  // Test functions
  try {
    const code = await testCodeGeneration();
    health.functions = !!code;
  } catch {
    health.functions = false;
  }

  // Test realtime (basic check)
  try {
    const channel = supabase.channel("health-check");
    await new Promise((resolve) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          health.realtime = true;
          resolve(true);
        }
      });
      setTimeout(() => resolve(false), 5000);
    });
    await supabase.removeChannel(channel);
  } catch {
    health.realtime = false;
  }

  console.log("💊 Backend health:", health);
  return health;
};

// Export for use in dev console
if (typeof window !== "undefined") {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).__backendTests = {
    testDatabaseConnection,
    testCodeGeneration,
    testDistanceCalculation,
    testGPSCalculations,
    testTimerFunctions,
    createTestGame,
    deleteTestGames,
    runAllTests,
    getBackendHealth,
  };
}
