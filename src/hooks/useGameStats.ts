import { useCallback, useRef, useState } from "react";

export interface GameStats {
  distanceTraveled: number; // in meters
  trapsUsed: number;
  trapsCaught: number; // traps that caught someone (for prey)
  duration: number; // in seconds
  capturesAttempted: number; // for hunters
  capturesSuccessful: number; // for hunters
  playersEliminated: number;
}

export const useGameStats = () => {
  const [stats, setStats] = useState<GameStats>({
    distanceTraveled: 0,
    trapsUsed: 0,
    trapsCaught: 0,
    duration: 0,
    capturesAttempted: 0,
    capturesSuccessful: 0,
    playersEliminated: 0,
  });

  const lastPositionRef = useRef<{ lat: number; lng: number } | null>(null);

  const updateDistance = useCallback((lat: number, lng: number) => {
    if (lastPositionRef.current) {
      const R = 6371; // Earth's radius in km
      const dLat = ((lat - lastPositionRef.current.lat) * Math.PI) / 180;
      const dLng = ((lng - lastPositionRef.current.lng) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lastPositionRef.current.lat * Math.PI) / 180) *
          Math.cos((lat * Math.PI) / 180) *
          Math.sin(dLng / 2) *
          Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c; // distance in km

      setStats((prev) => ({
        ...prev,
        distanceTraveled: prev.distanceTraveled + distance * 1000, // convert to meters
      }));
    }
    lastPositionRef.current = { lat, lng };
  }, []);

  const recordTrapUsed = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      trapsUsed: prev.trapsUsed + 1,
    }));
  }, []);

  const recordTrapCaught = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      trapsCaught: prev.trapsCaught + 1,
    }));
  }, []);

  const recordCaptureAttempted = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      capturesAttempted: prev.capturesAttempted + 1,
    }));
  }, []);

  const recordCaptureSuccessful = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      capturesSuccessful: prev.capturesSuccessful + 1,
    }));
  }, []);

  const recordPlayerEliminated = useCallback(() => {
    setStats((prev) => ({
      ...prev,
      playersEliminated: prev.playersEliminated + 1,
    }));
  }, []);

  const setDuration = useCallback((duration: number) => {
    setStats((prev) => ({
      ...prev,
      duration,
    }));
  }, []);

  const resetStats = useCallback(() => {
    setStats({
      distanceTraveled: 0,
      trapsUsed: 0,
      trapsCaught: 0,
      duration: 0,
      capturesAttempted: 0,
      capturesSuccessful: 0,
      playersEliminated: 0,
    });
    lastPositionRef.current = null;
  }, []);

  return {
    stats,
    updateDistance,
    recordTrapUsed,
    recordTrapCaught,
    recordCaptureAttempted,
    recordCaptureSuccessful,
    recordPlayerEliminated,
    setDuration,
    resetStats,
  };
};
