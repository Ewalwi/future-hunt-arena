/* eslint-disable react-hooks/exhaustive-deps */
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useMultiplayerContext } from "@/contexts/MultiplayerContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { useClickSound } from "@/hooks/useClickSound";
import { createParticleEffect, useFeedback } from "@/hooks/useFeedback";
import { useGameStats } from "@/hooks/useGameStats";
import {
  calculateBearing,
  calculateDistance,
  useGeolocation,
} from "@/hooks/useGeolocation";
import { useUsedTrapTypes } from "@/hooks/useUsedTrapTypes";
import type { Player, Trap } from "@/services/realtimeSyncService";
import {
  startGpsInactivityWatch,
  stopGpsInactivityWatch,
  AntiCheatViolation,
} from "@/services/antiCheatService";
import {
  getActiveEffects,
  isPreyInvisibleForHunter,
  isRadarJammed,
} from "@/services/trapEffectsService";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  Clock,
  Crosshair,
  Eye,
  MapPin,
  Navigation,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Shield,
  Users,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AntiCheatOverlay, { useAntiCheatUI } from "./AntiCheatOverlay";
import CyberpunkMap from "./CyberpunkMap";
import GameDashboard from "./GameDashboard";
import AntiCheatControlPanel from "./AntiCheatControlPanel";
import GameNotifications, { useGameNotifications } from "./GameNotifications";
import TrapSelector from "./TrapSelector";
import { Button } from "./ui/button";

interface LiveGameProps {
  onExit: () => void;
  gameStats?: ReturnType<typeof useGameStats>;
}

const LiveGame = ({ onExit, gameStats }: LiveGameProps) => {
  const [showTraps, setShowTraps] = useState(false);
  const [showEventsLog, setShowEventsLog] = useState(false);
  const [trapCooldowns, setTrapCooldowns] = useState<Record<string, number>>(
    {},
  );
  const [selectedTrapLocation, setSelectedTrapLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const isMobile = useIsMobile();
  const [isDashboardOpen, setIsDashboardOpen] = useState(() => !isMobile); // Initialize based on mobile state

  // No need for effect - state is initialized correctly

  const geo = useGeolocation(true); // Enable high accuracy from the start
  const multiplayer = useMultiplayerContext();
  const { notifications, addNotification, dismissNotification } =
    useGameNotifications();
  const { antiCheatEvents, pushAntiCheatEvent, dismissWarning } = useAntiCheatUI();

  const {
    game,
    players,
    currentPlayer,
    events,
    timerState,
    traps,
    activeEffects,
    updatePosition,
    placeTrap,
    capturePrey,
    finishGame,
    eliminateCurrentPlayer,
  } = multiplayer;

  // Use activeEffects directly from multiplayer context (already subscribed in real-time)

  // Use activeEffects directly from multiplayer context (already subscribed in real-time)

  useEffect(() => {
    if (!game?.id) return;
    let mounted = true;

    // Sync activeEffects from multiplayer hook
    if (mounted && import.meta.env.DEV) {
      console.log("🔄 Syncing effects from multiplayer:", {
        count: activeEffects.length,
        effects: activeEffects,
      });
    }

    return () => {
      mounted = false;
    };
  }, [game?.id, activeEffects]);

  const eliminatePlayerRef = useRef(eliminateCurrentPlayer);
  const addNotificationRef = useRef(addNotification);
  const seenEventIdsRef = useRef<Set<string>>(new Set());

  // ─── SURVEILLANCE GPS INACTIVITÉ (chasseur qui éteint son tél) ─────────────────
  useEffect(() => {
    if (
      game?.status !== "playing" ||
      !currentPlayer?.id ||
      currentPlayer.status !== "alive"
    ) {
      return;
    }

    const handleInactivityViolation = async (violation: AntiCheatViolation) => {
      if (violation.severity === "elimination") {
        addNotificationRef.current(
          "danger",
          "🚨 Éliminé pour inactivité GPS",
          "Votre GPS doit rester actif pendant toute la partie."
        );
        await eliminatePlayerRef.current("GPS inactif - téléphone éteint ou application fermée");
      } else {
        addNotificationRef.current(
          "warning",
          "⚠️ Avertissement GPS",
          `GPS inactif détecté. ${violation.details}`
        );
      }
    };

    startGpsInactivityWatch(
      currentPlayer.id,
      game.id,
      handleInactivityViolation
    );

    return () => {
      if (currentPlayer?.id) {
        stopGpsInactivityWatch(currentPlayer.id);
      }
    };
  }, [game?.status, game?.id, currentPlayer?.id, currentPlayer?.status]);
  // ────────────────────────────────────────────────────────────────────────────────


  useEffect(() => {
    eliminatePlayerRef.current = eliminateCurrentPlayer;
    addNotificationRef.current = addNotification;
  });

  // Référence stable vers pushAntiCheatEvent pour les closures
  const pushAntiCheatRef = useRef(pushAntiCheatEvent);
  useEffect(() => { pushAntiCheatRef.current = pushAntiCheatEvent; });

  // Quand de nouveaux events arrivent via realtime, les router vers le bon système UI.
  // — Events anticheat → AntiCheatOverlay (overlay/toast dédié)
  // — Autres events → GameNotifications (toasts standards)
  useEffect(() => {
    if (events.length === 0) return;

    events.forEach((e) => {
      if (seenEventIdsRef.current.has(e.id)) return;
      seenEventIdsRef.current.add(e.id);

      // ── Events anti-cheat : routing vers l'overlay dédié ──────────────
      if (
        e.event_type === "anticheat_warning" ||
        e.event_type === "anticheat_elimination" ||
        e.event_type === "anticheat_abort"
      ) {
        pushAntiCheatRef.current({
          id: e.id,
          event_type: e.event_type,
          message: e.message,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          data: (e as any).data ?? null,
          created_at: e.created_at,
        });
        return; // Ne pas aussi afficher dans les toasts normaux
      }

      // ── Events de jeu standard ────────────────────────────────────────
      let title = "Manhunt";
      let type: "info" | "success" | "warning" | "danger" = "info";

      switch (e.event_type) {
        case "player_eliminated":
          type = "danger";
          title = "Élimination";
          break;
        case "prey_captured":
          type = "success";
          title = "Capture";
          break;
        case "trap_triggered":
          type = "warning";
          title = "Piège";
          // C'est le CHASSEUR qui se fait piéger, pas la proie.
          // recordTrapCaught() représente les pièges qui ont attrapé quelqu'un
          // (stat de la PROIE), donc on l'incrémente côté chasseur piégé.
          if (isHunter && currentPlayer) {
            try { gameStats?.recordTrapCaught(); } catch (_) { /* ignore */ }
          }
          break;
        case "game_started":
          type = "success";
          title = "Début !";
          break;
        case "game_finished":
          type = "info";
          title = "Fin de partie";
          break;
        default:
          type = "info";
          title = "Info";
      }

      addNotification(type, title, e.message);
    });
  }, [events, addNotification]);

  const { playType } = useClickSound();
  const feedback = useFeedback();

  // Précharger les sons au montage
  useEffect(() => {
    feedback.preloadSounds([
      "/audio/futuristic-synthwave.mp3",
      "/audio/cyberpunk-futuristic.mp3",
    ]);
  }, [feedback]);

  // Hook pour tracker les types de pièges déjà utilisés
  const usedTrapTypes = useUsedTrapTypes(traps, currentPlayer?.id);

  const previousPlayersRef = useRef<Player[]>([]);

  useEffect(() => {
    if (previousPlayersRef.current.length === 0) {
      previousPlayersRef.current = players;
      return;
    }

    if (game?.status !== "playing") {
      previousPlayersRef.current = players;
      return;
    }

    const previousPlayerIds = new Set(
      previousPlayersRef.current.map((p) => p.id),
    );
    const currentPlayerIds = new Set(players.map((p) => p.id));

    for (const prevPlayer of previousPlayersRef.current) {
      if (!currentPlayerIds.has(prevPlayer.id)) {
        if (prevPlayer.id === currentPlayer?.id) continue;

        addNotification(
          "warning",
          "Joueur déconnecté",
          `${prevPlayer.player_name} a perdu la connexion.`,
        );
      }
    }

    previousPlayersRef.current = players;
  }, [players, game?.status, addNotification, currentPlayer?.id]);

  // On mount: request notification permission
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
    // No cleanup needed - geo hook manages its own lifecycle
  }, []); // Empty deps - run once on mount

  // Handle GPS cheating/errors
  // when the client loses GPS or denies permission we treat it as an
  // anti‑cheat elimination. the reason is displayed to the player and a
  // special "ANTI‑TRICHE" event is written to the database.
  useEffect(() => {
    if (
      game?.status !== "playing" ||
      !currentPlayer?.id ||
      currentPlayer.status !== "alive"
    ) {
      return;
    }

    const handleElimination = async (reason: string) => {
      await eliminatePlayerRef.current(reason, "anticheat");
      addNotificationRef.current(
        "danger",
        "ANTI‑TRICHE",
        `Vous avez été éliminé(e): ${reason}`,
      );
      // The game should transition to the DefeatScreen via the state change
    };

    if (geo.permissionState === "denied") {
      handleElimination("Permission GPS refusée");
    } else if (geo.error?.includes("Échec de la géolocalisation")) {
      handleElimination("Signal GPS perdu");
    }
  }, [
    geo.permissionState,
    geo.error,
    game?.status,
    currentPlayer?.id,
    currentPlayer?.status,
  ]);

  // Update position in database
  useEffect(() => {
    if (geo.latitude && geo.longitude && currentPlayer?.id) {
      updatePosition(geo.latitude, geo.longitude, geo.accuracy ?? 0);
      // Update local game stats distance tracking
      try {
        gameStats?.updateDistance(geo.latitude, geo.longitude);
      } catch (e) {
        // ignore
      }
    }
  }, [
    geo.latitude,
    geo.longitude,
    geo.accuracy,
    geo.heading, // Include heading to trigger updates when direction changes
    currentPlayer?.id,
    updatePosition,
  ]);

  // Calcul de la cible selon le role
  const targetPlayer = useMemo(
    () =>
      players.find((p) => {
        // Chasseur : traque la proie
        if (currentPlayer?.role === "hunter") {
          return p.role === "prey" && p.status === "alive";
        }
        // Proie : détecte le chasseur UNIQUEMENT s'il est proche (<100m)
        if (currentPlayer?.role === "prey") {
          if (
            p.role === "hunter" &&
            p.status === "alive" &&
            p.latitude &&
            p.longitude &&
            geo.latitude &&
            geo.longitude
          ) {
            const distance = calculateDistance(
              geo.latitude,
              geo.longitude,
              p.latitude,
              p.longitude,
            );
            return distance <= 100;
          }
        }
        return false;
      }),
    [players, currentPlayer, geo.latitude, geo.longitude],
  );

  const isHunter = currentPlayer?.role === "hunter";
  const isPrey = currentPlayer?.role === "prey";
  const isSpectator = currentPlayer?.role === "spectator";

  // Get active trap effects for current player
  const myEffects = useMemo(
    () =>
      currentPlayer ? getActiveEffects(currentPlayer.id, activeEffects) : [],
    [currentPlayer?.id, activeEffects], // Re-check when effects change
  );

  // Check if radar is jammed
  const radarIsJammed = useMemo(
    () =>
      currentPlayer ? isRadarJammed(currentPlayer.id, activeEffects) : false,
    [currentPlayer?.id, activeEffects],
  );

  // Alerte de proximité pour la proie
  const prevTargetPlayerRef = useRef<Player | undefined>();
  useEffect(() => {
    if (isPrey && targetPlayer && !prevTargetPlayerRef.current) {
      // Le chasseur vient d'entrer dans la zone de détection (100m)
      addNotification(
        "danger",
        "⚠️ DANGER PROCHE",
        "Un chasseur est détecté à proximité !",
      );

      // Feedback amélioré
      feedback.trigger("danger_close", { volume: 0.7 });
    }
    prevTargetPlayerRef.current = targetPlayer;
  }, [targetPlayer, isPrey, addNotification, feedback]);

  const targetInfo = useMemo(() => {
    if (
      !targetPlayer?.latitude ||
      !targetPlayer?.longitude ||
      !geo.latitude ||
      !geo.longitude
    )
      return null;

    return {
      distance: calculateDistance(
        geo.latitude,
        geo.longitude,
        targetPlayer.latitude,
        targetPlayer.longitude,
      ),
      bearing: calculateBearing(
        geo.latitude,
        geo.longitude,
        targetPlayer.latitude,
        targetPlayer.longitude,
      ),
    };
  }, [
    targetPlayer?.latitude,
    targetPlayer?.longitude,
    geo.latitude,
    geo.longitude,
  ]);

  const [captureCooldown, setCaptureCooldown] = useState(false);
  const hasRequestedPermissionRef = useRef(false);

  useEffect(() => {
    if (
      game?.status === "playing" &&
      !geo.isTracking &&
      !hasRequestedPermissionRef.current
    ) {
      hasRequestedPermissionRef.current = true;
      geo.requestPermission().then((res) => {
        if (res === "granted") {
          addNotificationRef.current(
            "success",
            "GPS activé",
            "Position partagée",
          );
        }
        hasRequestedPermissionRef.current = false;
      });
    }
  }, [game?.status, geo.isTracking]);

  useEffect(() => {
    if (!isHunter || !targetInfo || !targetPlayer) return;
    if (captureCooldown) return;
    if (targetInfo.distance <= 2 && targetPlayer.status === "alive") {
      setCaptureCooldown(true);
      (async () => {
        try {
          gameStats?.recordCaptureAttempted();
        } catch (e) {
          /* ignore */
        }
        const success = await capturePrey(targetPlayer.id);
        if (success) {
          addNotificationRef.current(
            "success",
            "Capture !",
            "Vous avez capturé la proie",
          );
          feedback.trigger("capture", { volume: 0.8 });
          try {
            gameStats?.recordCaptureSuccessful();
            gameStats?.recordPlayerEliminated();
          } catch (e) {
            /* ignore */
          }
          // Effet visuel de particules au centre de l'écran
          createParticleEffect({
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
            color: "#ff0044",
            count: 30,
          });
        } else {
          addNotificationRef.current(
            "danger",
            "Échec",
            "La tentative de capture a échoué",
          );
          feedback.trigger("error");
        }
      })();
      const t = setTimeout(() => setCaptureCooldown(false), 5000);
      return () => clearTimeout(t);
    }
  }, [
    isHunter,
    targetInfo,
    targetPlayer,
    capturePrey,
    captureCooldown,
    feedback,
  ]);

  useEffect(() => {
    if (timerState?.remainingSeconds === 0 && game?.status === "playing") {
      const prey = players.find((p) => p.role === "prey");
      (async () => {
        const res = await finishGame(prey?.id || null);
        if (res) {
          addNotificationRef.current(
            "info",
            "Temps écoulé",
            "La partie est terminée",
          );
        }
      })();
    }
  }, [timerState?.remainingSeconds, game?.status, players, finishGame]);

  // When game finishes, set the final duration in stats
  useEffect(() => {
    if (game?.status === "finished" && gameStats) {
      const totalSeconds = (game.duration_minutes ?? 0) * 60;
      const elapsed = Math.max(
        0,
        totalSeconds - (timerState?.remainingSeconds ?? 0),
      );
      try {
        gameStats.setDuration(elapsed);
      } catch (e) {
        /* ignore */
      }
    }
  }, [
    game?.status,
    game?.duration_minutes,
    timerState?.remainingSeconds,
    gameStats,
  ]);

  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      if (isPrey && showTraps) {
        setSelectedTrapLocation({ lat, lng });
      }
    },
    [isPrey, showTraps],
  );

  const handlePlaceTrap = useCallback(
    async (trapType: Trap["trap_type"]) => {
      if (isSpectator) {
        addNotificationRef.current(
          "info",
          "Spectateur",
          "Vous ne pouvez pas poser de pièges en tant que spectateur",
        );
        feedback.trigger("error");
        return;
      }
      if (!selectedTrapLocation) {
        addNotificationRef.current(
          "warning",
          "Emplacement requis",
          "Touchez la carte pour choisir un emplacement",
        );
        feedback.trigger("warning");
        return;
      }

      const trapDurations: Record<Trap["trap_type"], number> = {
        invisibility: 2,
        decoy: 5,
        fake_position: 5,
        radar_jam: 5,
        speed_boost: 5,
      };

      const success = await placeTrap(
        trapType,
        selectedTrapLocation.lat,
        selectedTrapLocation.lng,
        trapDurations[trapType] || 5,
      );
      if (success) {
        // Record trap usage in stats
        try {
          gameStats?.recordTrapUsed();
        } catch (e) {
          /* ignore */
        }
        addNotificationRef.current(
          "success",
          "Piège déployé",
          `${trapType} activé !`,
        );
        feedback.trigger("trap_placed", { volume: 0.6 });
        // Effet visuel à l'emplacement du piège (approximatif sur l'écran)
        createParticleEffect({
          x: window.innerWidth / 2,
          y: window.innerHeight - 150,
          color: "#00ff88",
          count: 20,
        });
        setSelectedTrapLocation(null);
        setShowTraps(false);
        const cooldowns: Record<string, number> = {
          fake_position: 60,
          radar_jam: 90,
          decoy: 120,
          speed_boost: 180,
          invisibility: 300,
        };
        setTrapCooldowns((prev) => ({
          ...prev,
          [trapType]: cooldowns[trapType],
        }));
      }
    },
    [selectedTrapLocation, placeTrap, setTrapCooldowns, feedback, isSpectator],
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setTrapCooldowns((prev) => {
        const updated: Record<string, number> = {};
        Object.entries(prev).forEach(([key, value]) => {
          if (value > 0) updated[key] = value - 1;
        });
        return updated;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const mapPlayers = useMemo(() => {
    const regularPlayers = players
      .filter((p) => p.latitude && p.longitude)
      .filter((p) => {
        // ✅ SPECTATEURS: Ne pas afficher les spectateurs sur la carte
        if (p.role === "spectator") {
          return false;
        }
        
        // Chasseur ne voit pas les joueurs invisibles
        if (isHunter && p.role === "prey") {
          return !isPreyInvisibleForHunter(
            currentPlayer.id,
            p.id,
            activeEffects,
          );
        }
        return true;
      })
      .map((p) => {
        // BUGFIX: Always use real position for actual players
        return {
          id: p.id,
          name: p.player_name,
          latitude: p.latitude!,
          longitude: p.longitude!,
          role: p.role as "hunter" | "prey" | "waiting" | "spectator",
          isCurrentPlayer: p.id === currentPlayer?.id,
          // Use live GPS heading for current player, DB heading for others
          heading: p.id === currentPlayer?.id ? (geo.heading ?? p.heading) : p.heading,
        };
      });

    // BUGFIX: Create separate markers for decoys/clones
    const decoyPlayers = activeEffects
      .filter(
        (effect) =>
          (effect.trapType === "decoy" && effect.data?.decoyPosition) ||
          (effect.trapType === "fake_position" && effect.data?.fakePosition),
      )
      .map((effect, index) => {
        const decoyPos = effect.data.decoyPosition || effect.data.fakePosition;
        if (!decoyPos) return null;

        return {
          id: `decoy-${effect.id}-${index}`, // Unique ID for the decoy marker
          name: "Clone", // Generic name for the decoy
          latitude: decoyPos.lat,
          longitude: decoyPos.lng,
          role: "prey" as const, // Decoys should appear as prey
          isCurrentPlayer: false,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    return [...regularPlayers, ...decoyPlayers];
  }, [players, currentPlayer?.id, isHunter, activeEffects, geo.heading]);

  const mapTraps = useMemo(
    () =>
      traps.map((t) => ({
        id: t.id,
        latitude: t.latitude,
        longitude: t.longitude,
        trap_type: t.trap_type,
        radius_meters: t.radius_meters,
      })),
    [traps],
  );

  const currentPosition = useMemo(
    () =>
      geo.latitude && geo.longitude
        ? { latitude: geo.latitude, longitude: geo.longitude }
        : undefined,
    [geo.latitude, geo.longitude],
  );

  return (
    <div className="min-h-screen h-screen relative overflow-hidden bg-background">
      {/* Overlay anti-triche — visible par tous les joueurs en temps réel */}
      <AntiCheatOverlay
        events={antiCheatEvents}
        onDismissWarning={dismissWarning}
      />

      {/* panneau de contrôle visible uniquement par l'hôte */}
      {multiplayer.isHost && <AntiCheatControlPanel />}

      <GameNotifications
        notifications={notifications}
        onDismiss={dismissNotification}
      />

      {/* Map Background */}
      <div className="fixed inset-0 z-0">
        <CyberpunkMap
          players={mapPlayers}
          traps={isSpectator ? mapTraps : isPrey ? mapTraps : []}
          currentPosition={currentPosition}
          onMapClick={handleMapClick}
          showAllPlayers={isSpectator}
          currentPlayerRole={
            currentPlayer?.role as "hunter" | "prey" | "spectator"
          }
        />
      </div>

      {/* Header */}
      <motion.header
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed top-0 left-0 right-0 z-20 bg-card/80 backdrop-blur-sm border-b border-primary/30"
      >
        <div className="flex items-center justify-between p-2 sm:p-4">
          <Button variant="ghost" size="sm" onClick={onExit}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            <span className="hidden sm:inline">QUITTER</span>
          </Button>

          <div className="px-3 py-1 sm:px-4 sm:py-2 rounded-lg border-2 flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <span className="font-display text-base sm:text-lg text-primary">
              {formatTime(timerState?.remainingSeconds ?? 0)}
            </span>
          </div>

          <div className="flex items-center gap-2 text-muted-foreground">
            <Users className="w-4 h-4" />
            <span className="font-mono text-sm">{players.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowEventsLog(true)}
              title="Journal des événements"
            >
              <Bell className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </motion.header>

      {/* Event log sheet */}
      <Sheet open={showEventsLog} onOpenChange={setShowEventsLog}>
        <SheetContent side="right" className="max-w-sm">
          <SheetHeader className="mb-4">
            <SheetTitle className="font-display text-2xl text-primary">
              Journal de la partie
            </SheetTitle>
          </SheetHeader>

          <div className="space-y-2 overflow-y-auto h-full pr-2">
            {events.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Aucun événement récent.
              </p>
            )}
            {events.map((e) => {
              const time = new Date(e.created_at).toLocaleTimeString();
              const isAbort = e.event_type === "anticheat_abort";
              const isElim = e.event_type === "anticheat_elimination";
              const isWarn = e.event_type === "anticheat_warning";
              const isAnti = isAbort || isElim || isWarn;

              return (
                <div
                  key={e.id}
                  className={`rounded-lg px-3 py-2 border text-xs font-mono break-words ${
                    isAbort
                      ? "bg-red-950/60 border-red-700/50 text-red-400"
                      : isElim
                        ? "bg-red-950/40 border-red-800/40 text-red-300"
                        : isWarn
                          ? "bg-orange-950/40 border-orange-700/40 text-orange-300"
                          : "bg-card/40 border-muted/20 text-foreground"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-[10px] text-muted-foreground/60 flex-shrink-0 pt-0.5">
                      {time}
                    </span>
                    <span className="flex-1 leading-relaxed">
                      {isAbort && <span className="mr-1">🛋️</span>}
                      {isElim && <span className="mr-1">🔒</span>}
                      {isWarn && <span className="mr-1">⚠️</span>}
                      {e.message}
                    </span>
                  </div>
                  {isAnti && (e as { data?: { details?: string } }).data?.details && (
                    <p className="mt-1 ml-12 text-[10px] opacity-60 leading-relaxed">
                      {(e as { data?: { details?: string } }).data?.details}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      {/* Traps disabled banner */}
      {game?.traps_enabled === false && (
        <div className="fixed top-12 left-0 right-0 z-25 flex justify-center">
          <div className="mt-2 px-3 py-2 rounded-md bg-destructive/90 text-white text-sm font-medium shadow-lg border border-destructive/70">
            PIÈGES DÉSACTIVÉS POUR CETTE PARTIE
          </div>
        </div>
      )}

      {/* --- Dashboard Panel (Left) --- */}
      <AnimatePresence>
        {isDashboardOpen && (
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="fixed top-0 left-0 h-full w-full max-w-sm z-30 bg-background/90 backdrop-blur-lg border-r border-primary/20 flex flex-col"
          >
            <div className="flex-grow overflow-y-auto p-4 pt-20 scrollbar-hide space-y-4">
              {/* Role Indicator */}
              <div
                className={`px-4 py-3 rounded-lg border-2 ${
                  isHunter
                    ? "border-neon-red bg-neon-red/10"
                    : isPrey
                      ? "border-neon-green bg-neon-green/10"
                      : "border-muted/20 bg-muted/5"
                }`}
              >
                <div className="flex items-center gap-3">
                  {isHunter ? (
                    <Crosshair className="w-6 h-6 text-neon-red" />
                  ) : isPrey ? (
                    <Eye className="w-6 h-6 text-neon-green" />
                  ) : (
                    <Users className="w-6 h-6 text-muted-foreground" />
                  )}
                  <div>
                    <div
                      className={`font-display text-sm ${
                        isHunter
                          ? "text-neon-red"
                          : isPrey
                            ? "text-neon-green"
                            : "text-muted-foreground"
                      }`}
                    >
                      {isHunter ? "CHASSEUR" : isPrey ? "PROIE" : "SPECTATEUR"}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {isHunter
                        ? "Traquez la proie"
                        : isPrey
                          ? `Survivez ${game?.duration_minutes || ""} min`
                          : "Lecture seule — visualisation"}
                    </div>
                  </div>
                </div>

                {isSpectator && (
                  <div className="mt-3 inline-block px-2 py-1 text-xs font-mono rounded bg-muted/10 border border-muted/20 text-muted-foreground">
                    SPECTATEUR — Lecture seule
                  </div>
                )}
              </div>

              {/* Game Dashboard */}
              <GameDashboard
                role={isHunter ? "hunter" : "prey"}
                target={
                  // Chasseur : affiche infos complètes de la proie
                  isHunter && targetInfo && !radarIsJammed
                    ? {
                        name: targetPlayer!.player_name,
                        distance: targetInfo.distance,
                        direction: targetInfo.bearing,
                      }
                    : // Proie : affiche alerte generique si chasseur proche (sans direction precise)
                      isPrey && targetPlayer
                      ? {
                          name: "CHASSEUR",
                          distance: targetInfo?.distance || 0,
                          direction: 0,
                        } // direction 0 = pas de flèche
                      : undefined
                }
                remainingSeconds={timerState?.remainingSeconds ?? 0}
                gameDurationSeconds={(game?.duration_minutes ?? 0) * 60}
                onUseAbility={() => {
                  if (isHunter) {
                    playType("scan");
                    addNotification(
                      "info",
                      "Scan lancé !",
                      "Recherche de la proie...",
                    );
                  }
                }}
              />

              {/* Active Trap Effects */}
              {activeEffects.length > 0 && (
                <div className="p-4 bg-card/50 rounded-lg border-2 border-secondary/30 space-y-2">
                  <div className="text-xs font-display text-secondary tracking-wide mb-2">
                    EFFETS ACTIFS
                  </div>
                  {activeEffects
                    .filter((effect) => effect.expiresAt.getTime() > Date.now()) // Filter out locally expired effects
                    .map((effect, index) => {
                      const timeLeft = Math.ceil(
                        (effect.expiresAt.getTime() - Date.now()) / 1000,
                      );
                      const icon = getTrapIcon(effect.trapType);
                      const color = getTrapColor(effect.trapType);

                      return (
                        <div
                          key={index}
                          className={`flex items-center gap-2 p-2 rounded bg-${color}/10 border border-${color}/30`}
                        >
                          <span className="text-lg">{icon}</span>
                          <div className="flex-1">
                            <div className="text-xs font-mono text-foreground">
                              {getTrapName(effect.trapType)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {Math.max(0, timeLeft)}s restant
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}

              {/* Radar Jammed Warning */}
              {radarIsJammed && isHunter && (
                <div className="p-4 bg-destructive/10 border-2 border-destructive rounded-lg">
                  <div className="flex items-center gap-2">
                    <Radio className="w-5 h-5 text-destructive animate-pulse" />
                    <div className="text-sm font-display text-destructive">
                      RADAR BROUILLE
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Impossible de détecter la proie
                  </p>
                </div>
              )}

              {/* Traps/GPS Panel */}
              <div className="p-4 bg-card/50 rounded-lg border-2">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3">
                    <MapPin
                      className={`w-4 h-4 ${geo.isTracking ? "text-neon-green" : "text-destructive"}`}
                    />
                    <span className="text-xs font-mono text-muted-foreground">
                      {geo.isTracking
                        ? `GPS: ${geo.accuracy?.toFixed(0)}m`
                        : geo.error || "GPS désactivé"}
                    </span>
                  </div>
                  {!geo.isTracking && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => geo.startTracking()}
                    >
                      Activer
                    </Button>
                  )}
                </div>

                {isPrey && game?.traps_enabled !== false && !isMobile && (
                  <div>
                    {showTraps ? (
                      <div className="space-y-3">
                        <TrapSelector
                          onSelectTrap={handlePlaceTrap}
                          activeCooldowns={trapCooldowns}
                          canPlaceTraps={
                            game?.traps_enabled !== (false as boolean) &&
                            !isSpectator &&
                            (!!selectedTrapLocation || !!geo.latitude)
                          }
                          usedTrapTypes={usedTrapTypes}
                        />
                        {!selectedTrapLocation && geo.latitude && (
                          <Button
                            variant="ghost"
                            className="w-full"
                            onClick={() =>
                              setSelectedTrapLocation({
                                lat: geo.latitude!,
                                lng: geo.longitude!,
                              })
                            }
                          >
                            Utiliser ma position
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          className="w-full"
                          onClick={() => setShowTraps(false)}
                        >
                          Annuler
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="prey"
                        size="lg"
                        className="w-full"
                        onClick={() => setShowTraps(true)}
                      >
                        <Shield className="w-5 h-5 mr-2" />
                        DÉPLOYER PIÈGE
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- UI Overlays --- */}

      {/* Dashboard Toggle Button */}
      <div className="fixed top-16 sm:top-auto sm:bottom-4 left-4 z-40">
        <Button
          size="icon"
          variant="outline"
          onClick={() => setIsDashboardOpen(!isDashboardOpen)}
        >
          {isDashboardOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
        </Button>
      </div>

      {/* Target info (for hunters ONLY) */}
      {isHunter && targetInfo && (
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed top-20 right-4 z-10 px-4 py-3 rounded-lg border-2 border-primary/50 bg-card/80 backdrop-blur-sm"
        >
          <div className="flex items-center gap-3">
            <Navigation
              className="w-6 h-6 text-primary"
              style={{ transform: `rotate(${targetInfo.bearing}deg)` }}
            />
            <div>
              <div className="font-display text-2xl text-primary">
                {targetInfo.distance.toFixed(0)}m
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Bottom Action Buttons - Fixed positioning for mobile */}
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="fixed bottom-4 right-4 z-30"
      >
        <div className="flex flex-col gap-3">
          {isPrey && game?.traps_enabled !== false && !showTraps && (
            <Button
              variant="prey"
              size={isMobile ? "lg" : "xl"}
              className="w-full shadow-lg"
              onClick={() => setShowTraps(true)}
            >
              <Shield className="w-5 h-5 mr-2" />
              DÉPLOYER PIÈGE
            </Button>
          )}

          {isHunter && (
            <Button
              variant="hunter"
              size={isMobile ? "lg" : "xl"}
              className="w-full shadow-lg"
              onClick={() => {
                playType("scan");
                feedback.trigger("notification");
                addNotification(
                  "info",
                  "Scan lancé",
                  "Recherche de la proie...",
                );
              }}
            >
              <Zap className="w-5 h-5 mr-2" />
              SCAN DE ZONE
            </Button>
          )}
        </div>
      </motion.div>

      {/* Trap placement instructions */}
      {showTraps && isPrey && !isMobile && (
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-10 p-3 bg-card/80 backdrop-blur-sm rounded-lg border border-primary/30"
        >
          <p className="text-sm text-center font-mono">
            {selectedTrapLocation
              ? "Confirmez le type de piège"
              : "Touchez la carte pour placer un piège"}
          </p>
        </motion.div>
      )}

      {/* Mobile Trap Selector (Sheet) - Higher z-index */}
      {isPrey && isMobile && game?.traps_enabled !== false && (
        <Sheet open={showTraps} onOpenChange={setShowTraps}>
          <SheetContent
            side="bottom"
            className="h-[75vh] max-h-[600px] bg-background/95 backdrop-blur-lg border-t-2 border-primary/30 z-50"
          >
            <SheetHeader className="mb-4">
              <SheetTitle className="font-display text-2xl text-primary">
                DÉPLOYER PIÈGE
              </SheetTitle>
              <p className="text-sm text-muted-foreground font-mono">
                {selectedTrapLocation
                  ? "Choisissez le type de piège"
                  : "Touchez la carte pour choisir un emplacement"}
              </p>
            </SheetHeader>
            <div className="h-[calc(100%-80px)] overflow-y-auto pb-4 space-y-4">
              <TrapSelector
                onSelectTrap={handlePlaceTrap}
                activeCooldowns={trapCooldowns}
                canPlaceTraps={
                  game?.traps_enabled !== (false as boolean) &&
                  !isSpectator &&
                  (!!selectedTrapLocation || !!geo.latitude)
                }
              />
              {!selectedTrapLocation && geo.latitude && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() =>
                    setSelectedTrapLocation({
                      lat: geo.latitude!,
                      lng: geo.longitude!,
                    })
                  }
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  Utiliser ma position
                </Button>
              )}
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => setShowTraps(false)}
              >
                Annuler
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
};

function getTrapIcon(trapType: string): string {
  const icons: Record<string, string> = {
    fake_position: "👻",
    radar_jam: "📡",
    decoy: "🎯",
    speed_boost: "⚡",
    invisibility: "👁️",
  };
  return icons[trapType] || "✨";
}

function getTrapName(trapType: string): string {
  const names: Record<string, string> = {
    fake_position: "Leurre GPS",
    radar_jam: "Brouilleur",
    decoy: "Hologramme",
    speed_boost: "Boost vitesse",
    invisibility: "Invisibilité",
  };
  return names[trapType] || trapType;
}

function getTrapColor(trapType: string): string {
  const colors: Record<string, string> = {
    fake_position: "secondary",
    radar_jam: "destructive",
    decoy: "primary",
    speed_boost: "neon-green",
    invisibility: "neon-blue",
  };
  return colors[trapType] || "primary";
}

export default LiveGame;
