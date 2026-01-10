/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Anti-Cheat Service
 * 
 * Detects and prevents cheating behaviors:
 * - GPS spoofing
 * - Impossible movements
 * - Mock locations
 * - Position manipulation
 */

import { supabase } from "@/integrations/supabase/client";

interface Position {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
  speed: number | null;
  heading: number | null;
}

interface CheatDetectionResult {
  isCheat: boolean;
  reason?: string;
  severity: 'none' | 'warning' | 'critical';
  details?: Record<string, any>;
}

// Constants for cheat detection
const MAX_SPEED_MPS = 50; // 180 km/h max (even in car)
const MAX_TELEPORT_DISTANCE = 500; // 500m instant teleport is suspicious
const MIN_ACCURACY_THRESHOLD = 100; // positions with >100m accuracy are suspicious
const MAX_ACCURACY_THRESHOLD = 5000; // >5km accuracy is basically useless
const SPEED_SPIKE_MULTIPLIER = 5; // Speed spike >5x previous speed is suspicious

// Track previous positions
const positionHistory = new Map<string, Position[]>();
const MAX_HISTORY_SIZE = 10;

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

/**
 * Check if GPS might be mocked (Android/iOS detection)
 */
export const checkMockLocation = (): CheatDetectionResult => {
  // Check for mock location indicators
  const userAgent = navigator.userAgent.toLowerCase();
  
  // Some browsers expose geolocation.getCurrentPosition.isMocked (not standard)
  if ('geolocation' in navigator) {
    const geo = navigator.geolocation as any;
    if (geo.isMocked || geo.getCurrentPosition?.isMocked) {
      return {
        isCheat: true,
        reason: 'Mock location detected',
        severity: 'critical',
        details: { method: 'browser_api' },
      };
    }
  }

  // Check for common GPS spoofing apps signatures in user agent
  const spoofingSignatures = ['fake', 'mock', 'spoof', 'gps joystick'];
  for (const sig of spoofingSignatures) {
    if (userAgent.includes(sig)) {
      return {
        isCheat: true,
        reason: 'GPS spoofing app detected',
        severity: 'critical',
        details: { signature: sig },
      };
    }
  }

  return { isCheat: false, severity: 'none' };
};

/**
 * Check position for anomalies
 */
export const checkPosition = (
  playerId: string,
  position: Position
): CheatDetectionResult => {
  // Check 1: Accuracy too poor
  if (position.accuracy > MAX_ACCURACY_THRESHOLD) {
    return {
      isCheat: true,
      reason: 'GPS accuracy too poor (possible spoofing)',
      severity: 'warning',
      details: { accuracy: position.accuracy, threshold: MAX_ACCURACY_THRESHOLD },
    };
  }

  // Check 2: Suspiciously perfect accuracy
  if (position.accuracy < 1) {
    return {
      isCheat: true,
      reason: 'GPS accuracy too perfect (likely spoofed)',
      severity: 'critical',
      details: { accuracy: position.accuracy },
    };
  }

  // Get position history
  let history = positionHistory.get(playerId) || [];
  
  if (history.length > 0) {
    const lastPosition = history[history.length - 1];
    const timeDiff = (position.timestamp - lastPosition.timestamp) / 1000; // seconds
    
    if (timeDiff > 0) {
      const distance = calculateDistance(
        lastPosition.latitude,
        lastPosition.longitude,
        position.latitude,
        position.longitude
      );

      // Check 3: Impossible speed
      const speed = distance / timeDiff; // m/s
      if (speed > MAX_SPEED_MPS) {
        return {
          isCheat: true,
          reason: 'Impossible movement speed detected',
          severity: 'critical',
          details: { 
            speed: speed.toFixed(2) + ' m/s', 
            maxSpeed: MAX_SPEED_MPS,
            distance: distance.toFixed(2) + 'm',
            time: timeDiff.toFixed(2) + 's',
          },
        };
      }

      // Check 4: Teleportation (instant large distance)
      if (timeDiff < 2 && distance > MAX_TELEPORT_DISTANCE) {
        return {
          isCheat: true,
          reason: 'Teleportation detected',
          severity: 'critical',
          details: { 
            distance: distance.toFixed(2) + 'm', 
            time: timeDiff.toFixed(2) + 's' 
          },
        };
      }

      // Check 5: Speed spikes
      if (history.length >= 2) {
        const prevPosition = history[history.length - 2];
        const prevTimeDiff = (lastPosition.timestamp - prevPosition.timestamp) / 1000;
        
        if (prevTimeDiff > 0) {
          const prevDistance = calculateDistance(
            prevPosition.latitude,
            prevPosition.longitude,
            lastPosition.latitude,
            lastPosition.longitude
          );
          const prevSpeed = prevDistance / prevTimeDiff;
          
          // Sudden speed increase >5x previous speed
          if (prevSpeed > 0 && speed > prevSpeed * SPEED_SPIKE_MULTIPLIER) {
            return {
              isCheat: true,
              reason: 'Sudden speed spike detected',
              severity: 'warning',
              details: {
                previousSpeed: prevSpeed.toFixed(2) + ' m/s',
                currentSpeed: speed.toFixed(2) + ' m/s',
                multiplier: (speed / prevSpeed).toFixed(2) + 'x',
              },
            };
          }
        }
      }
    }
  }

  // Update history
  history.push(position);
  if (history.length > MAX_HISTORY_SIZE) {
    history = history.slice(-MAX_HISTORY_SIZE);
  }
  positionHistory.set(playerId, history);

  return { isCheat: false, severity: 'none' };
};

/**
 * Check for GPS signal loss
 */
export const checkGPSAvailability = (
  error: GeolocationPositionError | null
): CheatDetectionResult => {
  if (!error) return { isCheat: false, severity: 'none' };

  switch (error.code) {
    case error.PERMISSION_DENIED:
      return {
        isCheat: true,
        reason: 'GPS permission denied',
        severity: 'critical',
        details: { errorCode: error.code, message: error.message },
      };
    
    case error.POSITION_UNAVAILABLE:
      return {
        isCheat: true,
        reason: 'GPS signal unavailable',
        severity: 'warning',
        details: { errorCode: error.code, message: error.message },
      };
    
    case error.TIMEOUT:
      return {
        isCheat: false, // Timeout is not necessarily cheating
        reason: 'GPS timeout',
        severity: 'warning',
        details: { errorCode: error.code, message: error.message },
      };
    
    default:
      return {
        isCheat: false,
        reason: 'Unknown GPS error',
        severity: 'warning',
        details: { errorCode: error.code, message: error.message },
      };
  }
};

/**
 * Report cheating incident to server
 */
export const reportCheat = async (
  gameId: string,
  playerId: string,
  detection: CheatDetectionResult
): Promise<boolean> => {
  try {
    const { error } = await supabase.from('game_events').insert({
      game_id: gameId,
      player_id: playerId,
      event_type: 'cheat_detected',
      message: `Anti-cheat: ${detection.reason}`,
      data: {
        severity: detection.severity,
        details: detection.details,
        timestamp: Date.now(),
      },
    });

    if (error) throw error;

    console.log(`🚨 Cheat reported for player ${playerId}:`, detection.reason);
    return true;
  } catch (error) {
    console.error('❌ Failed to report cheat:', error);
    return false;
  }
};

/**
 * Get player's cheat history
 */
export const getPlayerCheatHistory = async (
  gameId: string,
  playerId: string
): Promise<number> => {
  try {
    const { data, error } = await supabase
      .from('game_events')
      .select('id')
      .eq('game_id', gameId)
      .eq('player_id', playerId)
      .eq('event_type', 'cheat_detected');

    if (error) throw error;

    return data?.length || 0;
  } catch (error) {
    console.error('❌ Failed to get cheat history:', error);
    return 0;
  }
};

/**
 * Clear position history for a player (e.g., when they leave the game)
 */
export const clearPlayerHistory = (playerId: string): void => {
  positionHistory.delete(playerId);
  console.log(`🗑️ Cleared position history for player ${playerId}`);
};

/**
 * Comprehensive cheat check combining all methods
 */
export const performCheatCheck = async (
  gameId: string,
  playerId: string,
  position: Position,
  gpsError: GeolocationPositionError | null = null
): Promise<CheatDetectionResult> => {
  // Check 1: Mock location
  const mockCheck = checkMockLocation();
  if (mockCheck.isCheat) {
    await reportCheat(gameId, playerId, mockCheck);
    return mockCheck;
  }

  // Check 2: GPS availability
  const gpsCheck = checkGPSAvailability(gpsError);
  if (gpsCheck.isCheat) {
    await reportCheat(gameId, playerId, gpsCheck);
    return gpsCheck;
  }

  // Check 3: Position anomalies
  const posCheck = checkPosition(playerId, position);
  if (posCheck.isCheat) {
    await reportCheat(gameId, playerId, posCheck);
    return posCheck;
  }

  return { isCheat: false, severity: 'none' };
};
