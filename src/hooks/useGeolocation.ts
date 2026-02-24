/**
 * Geolocation Hook - Refactored
 * 
 * Manages GPS tracking with improved battery optimization
 * and error handling
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getGPSOptions } from "@/services/gpsService";

export type PermissionState = "granted" | "denied" | "prompt" | "unknown";

interface GeolocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  heading: number | null;
  speed: number | null;
  error: string | null;
  isTracking: boolean;
  permissionState: PermissionState;
}

export const useGeolocation = (
  enableHighAccuracy: boolean = true,
  isGameActive: boolean = false
) => {
  const [state, setState] = useState<GeolocationState>({
    latitude: null,
    longitude: null,
    accuracy: null,
    heading: null,
    speed: null,
    error: null,
    isTracking: false,
    permissionState: "unknown",
  });

  const watchIdRef = useRef<number | null>(null);
  const timeoutRetryCount = useRef(0);
  const MAX_TIMEOUT_RETRIES = 3;

  /**
   * Start GPS tracking
   */
  const startTracking = useCallback(() => {
    if (!navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        error: "Géolocalisation non supportée par ce navigateur",
        permissionState: "denied",
      }));
      return;
    }

    // Get optimized GPS options
    const options = getGPSOptions(isGameActive);
    if (enableHighAccuracy) {
      options.enableHighAccuracy = true;
    }

    if (import.meta.env.DEV) console.log("📍 Starting GPS tracking with options:", options);

    const id = navigator.geolocation.watchPosition(
      (position) => {
        // Reset retry count on success
        if (timeoutRetryCount.current > 0) {
          timeoutRetryCount.current = 0;
        }

        setState((prev) => ({
          ...prev,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading,
          speed: position.coords.speed,
          error: null,
          isTracking: true,
          permissionState: "granted",
        }));
      },
      (error) => {
        if (error.code === error.TIMEOUT) {
          const newRetryCount = timeoutRetryCount.current + 1;
          timeoutRetryCount.current = newRetryCount;

          if (newRetryCount < MAX_TIMEOUT_RETRIES) {
            console.warn(
              `⌛ GPS timeout, retry #${newRetryCount}/${MAX_TIMEOUT_RETRIES}`
            );
            setState((prev) => ({
              ...prev,
              error: `Délai GPS dépassé (essai ${newRetryCount})`,
            }));
            // Don't stop tracking, let it retry
            return;
          }
        }

        // For other errors or max retries reached
        let errorMessage = "Erreur de géolocalisation";
        let permState: PermissionState = "denied";

        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = "Permission de géolocalisation refusée";
            permState = "denied";
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = "Position indisponible";
            permState = "denied";
            break;
          case error.TIMEOUT:
            errorMessage = `Échec de la géolocalisation après ${MAX_TIMEOUT_RETRIES} tentatives`;
            permState = "denied";
            break;
        }

        console.error("❌ GPS error:", errorMessage, error);

        setState((prev) => ({
          ...prev,
          error: errorMessage,
          isTracking: false,
          permissionState: permState,
        }));
      },
      options
    );

    watchIdRef.current = id;
    setState((prev) => ({ ...prev, isTracking: true }));
  }, [enableHighAccuracy, isGameActive]);

  /**
   * Stop GPS tracking
   */
  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setState((prev) => ({ ...prev, isTracking: false }));
      if (import.meta.env.DEV) console.log("📍 GPS tracking stopped");
    }
  }, []);

  /**
   * Request GPS permission
   */
  const requestPermission = useCallback(async (): Promise<PermissionState> => {
    if (!navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        error: "Géolocalisation non supportée",
        permissionState: "denied",
      }));
      return "denied";
    }

    try {
      // Check permissions API if available
      if ("permissions" in navigator) {
        try {
          const status = await navigator.permissions.query({
            name: "geolocation" as PermissionName,
          });

          setState((prev) => ({ ...prev, permissionState: status.state }));

          if (status.state === "granted") {
            startTracking();
            return status.state;
          }
        } catch (e) {
          console.warn("Permissions API not fully supported:", e);
        }
      }

      // Trigger permission prompt via getCurrentPosition
      await new Promise<void>((resolve, reject) => {
        const options = getGPSOptions(isGameActive);
        if (enableHighAccuracy) {
          options.enableHighAccuracy = true;
        }

        navigator.geolocation.getCurrentPosition(
          (position) => {
            setState((prev) => ({
              ...prev,
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              heading: position.coords.heading,
              speed: position.coords.speed,
              error: null,
              permissionState: "granted",
            }));

            if (import.meta.env.DEV) console.log("✅ GPS permission granted");
            startTracking();
            resolve();
          },
          (error) => {
            console.error("❌ GPS permission denied:", error);
            setState((prev) => ({
              ...prev,
              error: "Permission GPS refusée",
              permissionState: "denied",
            }));
            reject(error);
          },
          options
        );
      });

      return "granted";
    } catch (e) {
      console.error("❌ Error requesting GPS permission:", e);
      return "denied";
    }
  }, [enableHighAccuracy, isGameActive, startTracking]);

  /**
   * Get current position once (without watching)
   */
  const getCurrentPosition = useCallback(async (): Promise<{
    latitude: number;
    longitude: number;
    accuracy: number;
  } | null> => {
    if (!navigator.geolocation) {
      return null;
    }

    try {
      const options = getGPSOptions(isGameActive);
      if (enableHighAccuracy) {
        options.enableHighAccuracy = true;
      }

      return await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            });
          },
          (error) => reject(error),
          options
        );
      });
    } catch (error) {
      console.error("❌ Error getting current position:", error);
      return null;
    }
  }, [enableHighAccuracy, isGameActive]);

  /**
   * Check if GPS is available
   */
  const isGPSAvailable = useCallback((): boolean => {
    return "geolocation" in navigator;
  }, []);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        if (import.meta.env.DEV) console.log("🧹 Cleaning up GPS watch on unmount");
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []); // Empty deps - only cleanup on unmount

  return useMemo(
    () => ({
      ...state,
      startTracking,
      stopTracking,
      requestPermission,
      getCurrentPosition,
      isGPSAvailable,
    }),
    [
      state,
      startTracking,
      stopTracking,
      requestPermission,
      getCurrentPosition,
      isGPSAvailable,
    ]
  );
};

// Re-export utility functions from gpsService for backward compatibility
export {
  calculateDistance,
  calculateBearing,
  bearingToDirection as getDirectionLabel,
} from "@/services/gpsService";
