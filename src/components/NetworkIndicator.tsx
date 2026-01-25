/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * NetworkIndicator - Indicateur de connexion réseau
 * Affiche l'état de la connexion internet en temps réel
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wifi, WifiOff, AlertTriangle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

type ConnectionQuality = "excellent" | "good" | "poor" | "offline";

interface NetworkIndicatorProps {
  /** Position de l'indicateur */
  position?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  /** Afficher uniquement quand la connexion est mauvaise */
  showOnlyWhenPoor?: boolean;
  /** Callback quand la connexion change */
  onConnectionChange?: (isOnline: boolean) => void;
}

const NetworkIndicator = ({
  position = "top-right",
  showOnlyWhenPoor = false,
  onConnectionChange,
}: NetworkIndicatorProps) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [quality, setQuality] = useState<ConnectionQuality>("excellent");
  const [showAlert, setShowAlert] = useState(false);
  const [rtt, setRtt] = useState<number>(0); // Round-trip time

  // Surveiller l'état de la connexion
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowAlert(false);
      onConnectionChange?.(true);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowAlert(true);
      setQuality("offline");
      onConnectionChange?.(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [onConnectionChange]);

  // Mesurer la qualité de la connexion
  useEffect(() => {
    if (!isOnline) return;

    const measureConnectionQuality = async () => {
      try {
        // Utiliser l'API Network Information si disponible
        if ("connection" in navigator) {
          const connection = (navigator as any).connection;
          const effectiveType = connection?.effectiveType;

          if (effectiveType === "4g") {
            setQuality("excellent");
          } else if (effectiveType === "3g") {
            setQuality("good");
          } else if (effectiveType === "2g" || effectiveType === "slow-2g") {
            setQuality("poor");
            setShowAlert(true);
          }

          // Mettre à jour le RTT si disponible
          if (connection?.rtt) {
            setRtt(connection.rtt);
          }
        } else {
          // Fallback: ping simple
          const start = Date.now();
          try {
            await fetch("/favicon.ico", { method: "HEAD", cache: "no-cache" });
            const latency = Date.now() - start;
            setRtt(latency);

            if (latency < 100) {
              setQuality("excellent");
            } else if (latency < 300) {
              setQuality("good");
            } else {
              setQuality("poor");
              setShowAlert(true);
            }
          } catch {
            setQuality("poor");
            setShowAlert(true);
          }
        }
      } catch (error) {
        console.error("Erreur mesure qualité réseau:", error);
      }
    };

    // Mesurer la qualité immédiatement puis toutes les 10 secondes
    measureConnectionQuality();
    const interval = setInterval(measureConnectionQuality, 10000);

    return () => clearInterval(interval);
  }, [isOnline]);

  // Écouter les changements de connexion en temps réel
  useEffect(() => {
    if ("connection" in navigator) {
      const connection = (navigator as any).connection;
      const handleChange = () => {
        // Re-mesurer quand la connexion change
        setQuality(
          connection.effectiveType === "4g"
            ? "excellent"
            : connection.effectiveType === "3g"
            ? "good"
            : "poor"
        );
      };

      connection?.addEventListener("change", handleChange);
      return () => connection?.removeEventListener("change", handleChange);
    }
  }, []);

  // Cacher l'alerte après 5 secondes
  useEffect(() => {
    if (showAlert) {
      const timer = setTimeout(() => setShowAlert(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showAlert]);

  // Ne rien afficher si la connexion est bonne et showOnlyWhenPoor est activé
  if (showOnlyWhenPoor && quality === "excellent") {
    return null;
  }

  const positionClasses = {
    "top-left": "top-4 left-4",
    "top-right": "top-4 right-4",
    "bottom-left": "bottom-4 left-4",
    "bottom-right": "bottom-4 right-4",
  };

  const qualityConfig = {
    excellent: {
      color: "text-neon-green",
      bg: "bg-neon-green/10",
      border: "border-neon-green/30",
      label: "Excellente",
      bars: 3,
    },
    good: {
      color: "text-yellow-500",
      bg: "bg-yellow-500/10",
      border: "border-yellow-500/30",
      label: "Bonne",
      bars: 2,
    },
    poor: {
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      border: "border-orange-500/30",
      label: "Faible",
      bars: 1,
    },
    offline: {
      color: "text-destructive",
      bg: "bg-destructive/10",
      border: "border-destructive/30",
      label: "Hors ligne",
      bars: 0,
    },
  };

  const config = qualityConfig[quality];

  return (
    <>
      {/* Indicateur de connexion */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        className={cn(
          "fixed z-40 flex items-center gap-2 px-3 py-2 rounded-lg border backdrop-blur-sm",
          positionClasses[position],
          config.bg,
          config.border
        )}
      >
        {isOnline ? (
          <Wifi className={cn("w-4 h-4", config.color)} />
        ) : (
          <WifiOff className={cn("w-4 h-4 animate-pulse", config.color)} />
        )}

        {/* Barres de signal */}
        <div className="flex items-end gap-0.5 h-4">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-1 rounded-full transition-all",
                i < config.bars ? config.color.replace("text-", "bg-") : "bg-muted"
              )}
              style={{ height: `${(i + 1) * 33}%` }}
            />
          ))}
        </div>

        {/* Latence (RTT) */}
        {isOnline && rtt > 0 && (
          <span className={cn("text-xs font-mono", config.color)}>
            {rtt}ms
          </span>
        )}
      </motion.div>

      {/* Alerte de mauvaise connexion */}
      <AnimatePresence>
        {showAlert && (quality === "poor" || quality === "offline") && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4"
          >
            <Alert
              variant="destructive"
              className="border-2 shadow-lg backdrop-blur-sm"
            >
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="font-mono text-sm">
                {quality === "offline"
                  ? "❌ Connexion perdue - Reconnexion en cours..."
                  : "⚠️ Connexion instable - Le jeu peut être affecté"}
              </AlertDescription>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default NetworkIndicator;
