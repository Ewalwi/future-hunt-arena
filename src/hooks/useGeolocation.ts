import { useCallback, useEffect, useState } from "react";

interface GeolocationState {
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  heading: number | null;
  speed: number | null;
  error: string | null;
  isTracking: boolean;
}

export const useGeolocation = (enableHighAccuracy = true) => {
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

  const [watchId, setWatchId] = useState<number | null>(null);

  const startTracking = useCallback(() => {
    if (!navigator.geolocation) {
      setState((prev) => ({ ...prev, error: "Géolocalisation non supportée" }));
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (position) => {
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
        let errorMessage = "Erreur de géolocalisation";
        let permState: GeolocationState["permissionState"] = "denied";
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
            errorMessage = "Timeout de géolocalisation";
            permState = "denied";
            break;
        }
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          isTracking: false,
          permissionState: permState,
        }));
      },
      {
        enableHighAccuracy,
        timeout: 10000,
        maximumAge: 1000,
      }
    );

    setWatchId(id);
    setState((prev) => ({ ...prev, isTracking: true }));
  }, [enableHighAccuracy]);

  // Explicitly request permission by calling getCurrentPosition once (helps trigger prompt in some browsers)
  const requestPermission = useCallback(async () => {
    if (!navigator.geolocation) {
      setState((prev) => ({ ...prev, error: "Géolocalisation non supportée" }));
      return "unsupported" as const;
    }

    try {
      // Check permissions API if available
      if (
        (navigator as any).permissions &&
        (navigator as any).permissions.query
      ) {
        const status = await (navigator as any).permissions.query({
          name: "geolocation",
        });
        setState((prev) => ({ ...prev, permissionState: status.state }));
        if (status.state === "granted") {
          startTracking();
          return status.state as GeolocationState["permissionState"];
        }
      }

      // This will trigger the permission prompt in many browsers
      await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setState((prev) => ({
              ...prev,
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              heading: pos.coords.heading,
              speed: pos.coords.speed,
              error: null,
              isTracking: true,
              permissionState: "granted",
            }));
            // start a watch after successful permission
            startTracking();
            resolve(null);
          },
          (err) => {
            setState((prev) => ({
              ...prev,
              error: "Permission refusée ou erreur",
              isTracking: false,
              permissionState: "denied",
            }));
            reject(err);
          },
          { enableHighAccuracy }
        );
      });

      return "granted" as const;
    } catch (e) {
      return "denied" as const;
    }
  }, [enableHighAccuracy, startTracking]);

  const stopTracking = useCallback(() => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
      setState((prev) => ({ ...prev, isTracking: false }));
    }
  }, [watchId]);

  useEffect(() => {
    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [watchId]);

  return { ...state, startTracking, stopTracking, requestPermission };
};

// Calculer la distance entre deux points GPS (formule Haversine)
export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371000; // Rayon de la Terre en mètres
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
};

// Calculer le bearing (direction) entre deux points
export const calculateBearing = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const lat1Rad = (lat1 * Math.PI) / 180;
  const lat2Rad = (lat2 * Math.PI) / 180;

  const y = Math.sin(dLon) * Math.cos(lat2Rad);
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
  const bearing = (Math.atan2(y, x) * 180) / Math.PI;

  return (bearing + 360) % 360;
};
