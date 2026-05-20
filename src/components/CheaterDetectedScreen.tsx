import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useRef } from "react";
import { ShieldX, AlertTriangle, Skull, Wifi, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CheaterDetectedScreenProps {
  /** true = c'est CE joueur qui a triché, false = un autre joueur a triché */
  isCheater: boolean;
  violationType?: string;
  details?: string;
  onBackToMenu: () => void;
}

// ─── Texte de "terminal" qui s'écrit caractère par caractère ─────────────────
const useTypewriter = (text: string, speed = 28, startDelay = 0) => {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDisplayed("");
    setDone(false);
    let i = 0;
    const startTimeout = setTimeout(() => {
      const interval = setInterval(() => {
        setDisplayed(text.slice(0, i + 1));
        i++;
        if (i >= text.length) {
          clearInterval(interval);
          setDone(true);
        }
      }, speed);
      return () => clearInterval(interval);
    }, startDelay);
    return () => clearTimeout(startTimeout);
  }, [text, speed, startDelay]);

  return { displayed, done };
};

// ─── Glitch text ──────────────────────────────────────────────────────────────
const GLITCH_CHARS = "!@#$%^&*<>[]{}|/\\~`";
const useGlitch = (text: string, active: boolean) => {
  const [glitched, setGlitched] = useState(text);
  const frameRef = useRef(0);

  useEffect(() => {
    if (!active) { setGlitched(text); return; }
    let running = true;
    const loop = () => {
      if (!running) return;
      setGlitched(
        text
          .split("")
          .map((c, i) =>
            Math.random() < 0.12
              ? GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)]
              : c
          )
          .join("")
      );
      frameRef.current = requestAnimationFrame(loop);
    };
    frameRef.current = requestAnimationFrame(loop);
    return () => { running = false; cancelAnimationFrame(frameRef.current); };
  }, [text, active]);

  return glitched;
};

// ─── Log lines fake terminal ──────────────────────────────────────────────────
const LOG_LINES_CHEATER = [
  "> INITIALISATION DU PROTOCOLE ANTI-TRICHE...",
  "> ANALYSE COMPORTEMENTALE EN COURS.......... [OK]",
  "> VÉRIFICATION SIGNATURE GPS............... [FAIL]",
  "> DÉTECTION ANOMALIE: VITESSE IMPOSSIBLE",
  "> CROSS-CHECK BASE DE DONNÉES.............. [MATCH]",
  "> PROFIL MARQUÉ COMME [SUSPECT]",
  "> ESCALADE VERS NIVEAU CRITIQUE............ [CONFIRM]",
  "> ÉLIMINATION EN COURS...",
  "> CONNEXION TERMINÉE.",
];

const LOG_LINES_VICTIM = [
  "> ALERTE SYSTÈME DÉTECTÉE...",
  "> UN JOUEUR A VIOLÉ LES PROTOCOLES DE JEU",
  "> VÉRIFICATION INTÉGRITÉ DE PARTIE......... [FAIL]",
  "> DONNÉES CORROMPUES DÉTECTÉES",
  "> ARRÊT D'URGENCE ACTIVÉ",
  "> PARTIE ANNULÉE PAR SYSTÈME ANTI-TRICHE",
  "> AUCUN VAINQUEUR DÉSIGNÉ.",
  "> RETOUR AU MENU RECOMMANDÉ.",
];

// ─── Composant principal ──────────────────────────────────────────────────────
const CheaterDetectedScreen = ({
  isCheater,
  violationType,
  details,
  onBackToMenu,
}: CheaterDetectedScreenProps) => {
  const [phase, setPhase] = useState<"boot" | "alert" | "logs" | "final">("boot");
  const [logIndex, setLogIndex] = useState(0);
  const [showButton, setShowButton] = useState(false);

  const headline = isCheater ? "TRICHE DÉTECTÉE" : "PARTIE ANNULÉE";
  const subline = isCheater
    ? "Comportement frauduleux confirmé — Vous avez été éliminé(e)."
    : "Un joueur a tenté de tricher. La partie a été interrompue.";

  const glitchedHeadline = useGlitch(headline, phase === "alert");
  const { displayed: logLine, done: logDone } = useTypewriter(
    (isCheater ? LOG_LINES_CHEATER : LOG_LINES_VICTIM)[Math.min(logIndex, (isCheater ? LOG_LINES_CHEATER : LOG_LINES_VICTIM).length - 1)],
    22,
    0
  );

  // Séquence de phases
  useEffect(() => {
    const t1 = setTimeout(() => setPhase("alert"), 600);
    const t2 = setTimeout(() => setPhase("logs"), 2200);
    const t3 = setTimeout(() => setPhase("final"), 2200 + (isCheater ? LOG_LINES_CHEATER : LOG_LINES_VICTIM).length * 700 + 800);
    const t4 = setTimeout(() => setShowButton(true), 2200 + (isCheater ? LOG_LINES_CHEATER : LOG_LINES_VICTIM).length * 700 + 1800);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, [isCheater]);

  // Avancer les lignes de log automatiquement
  useEffect(() => {
    if (phase !== "logs") return;
    const logLines = isCheater ? LOG_LINES_CHEATER : LOG_LINES_VICTIM;
    if (!logDone) return;
    if (logIndex < logLines.length - 1) {
      const t = setTimeout(() => setLogIndex((i) => i + 1), 120);
      return () => clearTimeout(t);
    }
  }, [phase, logDone, logIndex, isCheater]);

  const logLines = isCheater ? LOG_LINES_CHEATER : LOG_LINES_VICTIM;

  return (
    <div className="fixed inset-0 z-[200] overflow-hidden bg-black flex flex-col items-center justify-center">

      {/* ── Fond : scanlines + grille ─────────────────────────────────────── */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Scanlines */}
        <div className="absolute inset-0 opacity-[0.07] bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(255,0,0,0.9)_2px,rgba(255,0,0,0.9)_4px)]" />
        {/* Grille hexagonale en CSS */}
        <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(rgba(255,0,0,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,0,0,0.5)_1px,transparent_1px)] bg-[size:40px_40px]" />
        {/* Vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,black_100%)]" />
      </div>

      {/* ── Lueurs d'ambiance pulsantes ───────────────────────────────────── */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        animate={{ opacity: [0.06, 0.18, 0.06] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-red-600 blur-[120px] rounded-full opacity-40" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[400px] h-[200px] bg-red-800 blur-[100px] rounded-full opacity-30" />
      </motion.div>

      {/* ── Flash initial ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {phase === "boot" && (
          <motion.div
            key="flash"
            initial={{ opacity: 1 }}
            animate={{ opacity: [1, 0.3, 1, 0] }}
            transition={{ duration: 0.6, times: [0, 0.2, 0.5, 1] }}
            className="absolute inset-0 bg-red-600 pointer-events-none z-10"
          />
        )}
      </AnimatePresence>

      {/* ── Contenu principal ─────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: phase !== "boot" ? 1 : 0, scale: 1 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="relative z-10 w-full max-w-xl mx-auto px-6 flex flex-col items-center gap-6"
      >
        {/* Icône centrale */}
        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 200, damping: 18, delay: 0.7 }}
          className="relative"
        >
          {/* Halo derrière l'icône */}
          <motion.div
            className="absolute inset-[-20px] rounded-full"
            animate={{
              boxShadow: [
                "0 0 40px 10px rgba(239,68,68,0.3)",
                "0 0 80px 20px rgba(239,68,68,0.6)",
                "0 0 40px 10px rgba(239,68,68,0.3)",
              ],
            }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          />
          <div className="relative w-24 h-24 sm:w-32 sm:h-32 flex items-center justify-center rounded-full border-2 border-red-500/60 bg-red-950/60 backdrop-blur-sm">
            {isCheater ? (
              <Skull className="w-12 h-12 sm:w-16 sm:h-16 text-red-400" strokeWidth={1.2} />
            ) : (
              <ShieldX className="w-12 h-12 sm:w-16 sm:h-16 text-red-400" strokeWidth={1.2} />
            )}
          </div>
        </motion.div>

        {/* Badge système */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          className="flex items-center gap-2 px-3 py-1 rounded-full border border-red-700/50 bg-red-950/40"
        >
          <motion.span
            className="w-2 h-2 rounded-full bg-red-500"
            animate={{ opacity: [1, 0.2, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
          />
          <span className="font-mono text-[10px] text-red-400 tracking-[0.3em] uppercase">
            Système Anti-Triche — Protocole Actif
          </span>
        </motion.div>

        {/* Titre principal avec effet glitch */}
        <div className="text-center">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.0 }}
            className="font-display text-4xl sm:text-5xl md:text-6xl tracking-widest text-red-500 select-none"
            style={{
              textShadow:
                "0 0 20px rgba(239,68,68,0.8), 0 0 60px rgba(239,68,68,0.4), 0 0 100px rgba(239,68,68,0.2)",
            }}
          >
            {/* Couche glitch décalée */}
            <span
              className="absolute opacity-40 text-cyan-400 pointer-events-none select-none"
              style={{
                transform: "translate(-2px, 1px)",
                textShadow: "none",
                WebkitTextStroke: "1px rgba(0,255,255,0.4)",
              }}
              aria-hidden
            >
              {glitchedHeadline}
            </span>
            <span
              className="absolute opacity-30 text-red-700 pointer-events-none select-none"
              style={{
                transform: "translate(2px, -1px)",
                textShadow: "none",
              }}
              aria-hidden
            >
              {glitchedHeadline}
            </span>
            <span className="relative">{glitchedHeadline}</span>
          </motion.h1>

          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 1.2, duration: 0.6 }}
            className="mt-3 h-px bg-gradient-to-r from-transparent via-red-500/80 to-transparent"
          />

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.4 }}
            className="mt-4 font-mono text-sm text-red-300/80 leading-relaxed"
          >
            {subline}
          </motion.p>

          {/* Type de violation */}
          {violationType && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.6 }}
              className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded bg-red-900/30 border border-red-700/40"
            >
              <AlertTriangle className="w-3 h-3 text-red-400" />
              <span className="font-mono text-xs text-red-300 uppercase tracking-wider">
                {violationType.replace(/_/g, " ")}
              </span>
            </motion.div>
          )}
        </div>

        {/* ── Terminal de logs ─────────────────────────────────────────────── */}
        <AnimatePresence>
          {(phase === "logs" || phase === "final") && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              transition={{ duration: 0.4 }}
              className="w-full rounded-xl border border-red-800/40 bg-black/70 backdrop-blur-sm p-4 font-mono text-xs overflow-hidden"
            >
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-red-900/40">
                <Terminal className="w-3 h-3 text-red-500" />
                <span className="text-red-500/70 tracking-widest text-[10px]">
                  ANTI-CHEAT ENGINE v4.2.1 — LOG SYSTÈME
                </span>
                <motion.span
                  className="ml-auto text-green-500"
                  animate={{ opacity: [1, 0, 1] }}
                  transition={{ duration: 0.8, repeat: Infinity }}
                >
                  ●
                </motion.span>
              </div>

              <div className="space-y-1">
                {/* Lignes déjà tapées */}
                {logLines.slice(0, logIndex).map((line, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`leading-relaxed ${
                      line.includes("[FAIL]") || line.includes("[MATCH]") || line.includes("ANOMALIE") || line.includes("VIOLÉ") || line.includes("CORROMPUES")
                        ? "text-red-400"
                        : line.includes("[OK]") || line.includes("[CONFIRM]")
                          ? "text-green-400"
                          : "text-red-300/60"
                    }`}
                  >
                    {line}
                  </motion.div>
                ))}
                {/* Ligne en cours de frappe */}
                {phase === "logs" && logIndex < logLines.length && (
                  <div className="text-red-300/60 leading-relaxed">
                    {logLine}
                    <motion.span
                      className="inline-block w-2 h-3 bg-red-400 ml-0.5 align-middle"
                      animate={{ opacity: [1, 0, 1] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                    />
                  </div>
                )}
              </div>

              {/* Détails techniques si disponibles */}
              {phase === "final" && details && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="mt-3 pt-3 border-t border-red-900/40 text-[10px] text-red-400/50 leading-relaxed break-words"
                >
                  DÉTAILS: {details}
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Indicateurs de réseau coupé (esthétique) ─────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === "final" ? 1 : 0 }}
          transition={{ duration: 0.4 }}
          className="flex items-center gap-4 text-[10px] font-mono text-red-500/50"
        >
          <div className="flex items-center gap-1">
            <Wifi className="w-3 h-3" />
            <span>SESSION TERMINÉE</span>
          </div>
          <div className="w-1 h-1 rounded-full bg-red-500/40" />
          <div className="flex items-center gap-1">
            <motion.span
              animate={{ opacity: [1, 0.2, 1] }}
              transition={{ duration: 1.2, repeat: Infinity }}
            >
              ●
            </motion.span>
            <span>PROFIL ENREGISTRÉ</span>
          </div>
        </motion.div>

        {/* ── Boutons d'action ──────────────────────────────────────────────── */}
        <AnimatePresence>
          {showButton && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className="w-full space-y-3"
            >
              <Button
                onClick={onBackToMenu}
                className="w-full h-12 font-display tracking-widest text-sm bg-transparent border-2 border-red-600/60 text-red-400 hover:bg-red-600/10 hover:border-red-400 hover:text-red-300 transition-all duration-300"
                style={{ boxShadow: "0 0 20px rgba(239,68,68,0.2)" }}
              >
                QUITTER LA PARTIE
              </Button>

              {isCheater && (
                <Button
                  variant="ghost"
                  className="w-full text-[10px] font-mono text-red-500/50 hover:text-red-400 transition-colors uppercase tracking-[0.2em]"
                  onClick={() => {
                    const email = "support@futurehunt.arena";
                    const subject = `Contestation Anti-Cheat - ${violationType || "Inconnu"}`;
                    const body = `Bonjour,\n\nJe souhaite contester la décision automatisée d'élimination.\nDétails techniques : ${details || "Aucun"}\nID Joueur : (automatique)\n\nMerci d'effectuer une revue humaine de cette sanction.`;
                    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                  }}
                >
                  Contester la décision (Revue Humaine RGPD)
                </Button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default CheaterDetectedScreen;
