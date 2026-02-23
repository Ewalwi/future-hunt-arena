import { motion, AnimatePresence } from "framer-motion";
import { ShieldAlert, ShieldX, AlertTriangle, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AntiCheatEventKind =
  | "anticheat_warning"     // ⚠️ avertissement — toast seul
  | "anticheat_elimination" // 🔒 élimination — toast + bandeau
  | "anticheat_abort";      // 🚨 partie annulée — overlay plein écran

export interface AntiCheatUIEvent {
  id: string;
  kind: AntiCheatEventKind;
  message: string;         // message public (déjà localisé par le service)
  details?: string;        // données techniques (violation.details)
  timestamp: number;
}

interface AntiCheatOverlayProps {
  events: AntiCheatUIEvent[];
  onDismissWarning: (id: string) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Composant principal
// ─────────────────────────────────────────────────────────────────────────────

const AntiCheatOverlay = ({ events, onDismissWarning }: AntiCheatOverlayProps) => {
  // L'event "abort" le plus récent (s'il existe) déclenche l'overlay plein écran.
  const abortEvent = events.find((e) => e.kind === "anticheat_abort");
  const otherEvents = events.filter((e) => e.kind !== "anticheat_abort");

  return (
    <>
      {/* ── Overlay plein écran ABORT ─────────────────────────────────────── */}
      <AnimatePresence>
        {abortEvent && <AbortOverlay event={abortEvent} />}
      </AnimatePresence>

      {/* ── Toasts warning / elimination ─────────────────────────────────── */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 w-full max-w-sm px-4 pointer-events-none">
        <AnimatePresence mode="popLayout">
          {otherEvents.map((ev) => (
            <AntiCheatToast
              key={ev.id}
              event={ev}
              onDismiss={() => onDismissWarning(ev.id)}
            />
          ))}
        </AnimatePresence>
      </div>
    </>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Overlay plein écran — partie annulée (abort)
// ─────────────────────────────────────────────────────────────────────────────

const AbortOverlay = ({ event }: { event: AntiCheatUIEvent }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/85 backdrop-blur-md"
  >
    {/* Scanlines rouges */}
    <div className="absolute inset-0 pointer-events-none opacity-[0.04] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,0,0,0.8)_2px,rgba(255,0,0,0.8)_4px)]" />

    {/* Pulsation d'alerte en arrière-plan */}
    <motion.div
      className="absolute inset-0 bg-red-600/10"
      animate={{ opacity: [0.05, 0.15, 0.05] }}
      transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
    />

    <div className="relative z-10 flex flex-col items-center gap-6 px-6 text-center max-w-md">
      {/* Icône */}
      <motion.div
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        className="relative"
      >
        <div className="absolute inset-0 bg-red-500/40 blur-3xl rounded-full" />
        <ShieldX
          className="relative z-10 w-20 h-20 text-red-500"
          strokeWidth={1.5}
          style={{ filter: "drop-shadow(0 0 20px rgba(239,68,68,0.9))" }}
        />
      </motion.div>

      {/* Titre */}
      <div>
        <motion.h2
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="font-display text-3xl sm:text-4xl tracking-widest text-red-500 mb-1"
          style={{ textShadow: "0 0 30px rgba(239,68,68,0.7)" }}
        >
          PARTIE ANNULÉE
        </motion.h2>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="font-mono text-xs text-red-400/70 tracking-widest uppercase"
        >
          Anti-triche — Système automatique
        </motion.p>
      </div>

      {/* Séparateur */}
      <div className="w-full h-px bg-gradient-to-r from-transparent via-red-500/60 to-transparent" />

      {/* Message */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="space-y-3"
      >
        <p className="font-mono text-sm text-red-300 leading-relaxed">
          {event.message}
        </p>
        {event.details && (
          <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/50">
            <p className="font-mono text-xs text-red-400/80 leading-relaxed break-words">
              {event.details}
            </p>
          </div>
        )}
      </motion.div>

      {/* Hint retour automatique */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="font-mono text-xs text-muted-foreground/50"
      >
        La partie va se fermer automatiquement…
      </motion.p>
    </div>
  </motion.div>
);

// ─────────────────────────────────────────────────────────────────────────────
// Toast anti-cheat (warning / elimination)
// ─────────────────────────────────────────────────────────────────────────────

const AntiCheatToast = ({
  event,
  onDismiss,
}: {
  event: AntiCheatUIEvent;
  onDismiss: () => void;
}) => {
  const isElimination = event.kind === "anticheat_elimination";

  useEffect(() => {
    // Auto-dismiss après 8s (plus long qu'un toast normal, c'est grave)
    const t = setTimeout(onDismiss, 8000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
      className={`pointer-events-auto relative w-full overflow-hidden rounded-xl border-2 backdrop-blur-md ${
        isElimination
          ? "bg-red-950/80 border-red-500/70 shadow-[0_0_24px_rgba(239,68,68,0.5)]"
          : "bg-orange-950/80 border-orange-500/60 shadow-[0_0_16px_rgba(249,115,22,0.4)]"
      }`}
    >
      {/* Shimmer de bord */}
      <motion.div
        className={`absolute inset-0 opacity-10 ${
          isElimination
            ? "bg-gradient-to-r from-red-500 via-transparent to-red-500"
            : "bg-gradient-to-r from-orange-500 via-transparent to-orange-500"
        }`}
        animate={{ x: ["-100%", "100%"] }}
        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
      />

      <div className="relative flex items-start gap-3 p-3 sm:p-4">
        {/* Icône */}
        <div
          className={`flex-shrink-0 p-2 rounded-lg ${
            isElimination ? "bg-red-500/20" : "bg-orange-500/20"
          }`}
        >
          {isElimination ? (
            <ShieldAlert
              className="w-5 h-5 text-red-400"
              strokeWidth={1.5}
            />
          ) : (
            <AlertTriangle
              className="w-5 h-5 text-orange-400"
              strokeWidth={1.5}
            />
          )}
        </div>

        {/* Texte */}
        <div className="flex-1 min-w-0">
          <p
            className={`font-display text-xs tracking-widest mb-1 ${
              isElimination ? "text-red-400" : "text-orange-400"
            }`}
          >
            {isElimination ? "🔒 ANTI-TRICHE — ÉLIMINATION" : "⚠️ ANTI-TRICHE — AVERTISSEMENT"}
          </p>
          <p className="font-mono text-xs text-foreground/90 leading-relaxed break-words">
            {event.message}
          </p>
          {event.details && (
            <p className="font-mono text-[10px] text-muted-foreground/60 mt-1 leading-relaxed break-words">
              {event.details}
            </p>
          )}
        </div>

        {/* Bouton fermer */}
        <button
          onClick={onDismiss}
          className="flex-shrink-0 text-muted-foreground/50 hover:text-foreground transition-colors"
        >
          <XCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Barre de progression auto-dismiss */}
      <motion.div
        className={`h-0.5 ${isElimination ? "bg-red-500/60" : "bg-orange-500/60"}`}
        initial={{ scaleX: 1, transformOrigin: "left" }}
        animate={{ scaleX: 0 }}
        transition={{ duration: 8, ease: "linear" }}
      />
    </motion.div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Hook de gestion des events anticheat UI
// ─────────────────────────────────────────────────────────────────────────────

export const useAntiCheatUI = () => {
  const [events, setEvents] = useState<AntiCheatUIEvent[]>([]);

  /**
   * À appeler depuis le listener d'events realtime de LiveGame.
   * Convertit un game_event en AntiCheatUIEvent et l'ajoute à la liste.
   */
  const pushAntiCheatEvent = (gameEvent: {
    id: string;
    event_type: string;
    message: string;
    data?: Record<string, unknown> | null;
    created_at?: string;
  }) => {
    const kind = gameEvent.event_type as AntiCheatEventKind;
    const validKinds: AntiCheatEventKind[] = [
      "anticheat_warning",
      "anticheat_elimination",
      "anticheat_abort",
    ];
    if (!validKinds.includes(kind)) return;

    setEvents((prev) => {
      // Déduplique par id
      if (prev.some((e) => e.id === gameEvent.id)) return prev;
      const uiEvent: AntiCheatUIEvent = {
        id: gameEvent.id,
        kind,
        message: gameEvent.message,
        details: gameEvent.data?.details as string | undefined,
        timestamp: Date.now(),
      };
      // Pour abort : ne garder qu'un seul event de ce type
      const filtered = kind === "anticheat_abort"
        ? prev.filter((e) => e.kind !== "anticheat_abort")
        : prev;
      return [...filtered, uiEvent];
    });
  };

  const dismissWarning = (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
  };

  return { antiCheatEvents: events, pushAntiCheatEvent, dismissWarning };
};

export default AntiCheatOverlay;
