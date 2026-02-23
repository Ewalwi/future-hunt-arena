import { useMemo } from "react";
import type { GameStats } from "./useGameStats";

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: BadgeRarity;
  color: string; // Tailwind color token (e.g. "cyan", "yellow", "purple")
}

interface BadgeContext {
  stats: GameStats;
  playerRole: "hunter" | "prey" | undefined;
  isWinner: boolean;
}

// ─── Badge definitions ────────────────────────────────────────────────────────

const ALL_BADGES: {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: BadgeRarity;
  color: string;
  condition: (ctx: BadgeContext) => boolean;
}[] = [
  // ── Universal ───────────────────────────────────────────────────────────────
  {
    id: "marathon",
    name: "MARATHONIEN",
    description: "Plus de 2 km parcourus",
    icon: "🏃",
    rarity: "common",
    color: "cyan",
    condition: ({ stats }) => stats.distanceTraveled >= 2000,
  },
  {
    id: "ultra_runner",
    name: "ULTRA RUNNER",
    description: "Plus de 5 km parcourus",
    icon: "⚡",
    rarity: "epic",
    color: "yellow",
    condition: ({ stats }) => stats.distanceTraveled >= 5000,
  },
  {
    id: "ghost_walker",
    name: "GHOST WALKER",
    description: "Moins de 100 m parcourus sur toute la partie",
    icon: "👻",
    rarity: "rare",
    color: "purple",
    condition: ({ stats }) => stats.distanceTraveled < 100 && stats.duration > 120,
  },
  {
    id: "lightning_game",
    name: "BLITZ",
    description: "Partie terminée en moins de 5 minutes",
    icon: "🌩️",
    rarity: "epic",
    color: "yellow",
    condition: ({ stats }) => stats.duration > 0 && stats.duration < 300,
  },
  {
    id: "survivor",
    name: "LAST STAND",
    description: "Partie jouée jusqu'à plus de 90% du temps imparti",
    icon: "⏳",
    rarity: "rare",
    color: "orange",
    condition: ({ stats }) => stats.duration >= 1350, // 22.5 min → 90% of 25min avg
  },

  // ── Hunter ──────────────────────────────────────────────────────────────────
  {
    id: "sniper",
    name: "SNIPER",
    description: "1ère tentative = capture réussie",
    icon: "🎯",
    rarity: "legendary",
    color: "red",
    condition: ({ stats, playerRole, isWinner }) =>
      playerRole === "hunter" &&
      isWinner &&
      stats.capturesSuccessful === 1 &&
      stats.capturesAttempted === 1,
  },
  {
    id: "relentless",
    name: "IMPLACABLE",
    description: "5 tentatives de capture ou plus",
    icon: "🔍",
    rarity: "common",
    color: "red",
    condition: ({ stats, playerRole }) =>
      playerRole === "hunter" && stats.capturesAttempted >= 5,
  },
  {
    id: "speed_hunter",
    name: "SPEED HUNTER",
    description: "Capture en moins de 3 minutes",
    icon: "🏆",
    rarity: "legendary",
    color: "yellow",
    condition: ({ stats, playerRole, isWinner }) =>
      playerRole === "hunter" && isWinner && stats.duration < 180,
  },
  {
    id: "tireless",
    name: "INÉPUISABLE",
    description: "Plus de 3 km parcourus en tant que chasseur",
    icon: "📡",
    rarity: "rare",
    color: "cyan",
    condition: ({ stats, playerRole }) =>
      playerRole === "hunter" && stats.distanceTraveled >= 3000,
  },
  {
    id: "perfect_hunt",
    name: "CHASSE PARFAITE",
    description: "Victoire sans aucun piège déclenché contre toi",
    icon: "👑",
    rarity: "legendary",
    color: "yellow",
    condition: ({ stats, playerRole, isWinner }) =>
      playerRole === "hunter" && isWinner && stats.trapsCaught === 0,
  },

  // ── Prey ────────────────────────────────────────────────────────────────────
  {
    id: "trapper",
    name: "MAÎTRE PIÉGEUR",
    description: "4 types de pièges différents utilisés",
    icon: "🕸️",
    rarity: "epic",
    color: "emerald",
    condition: ({ stats, playerRole }) =>
      playerRole === "prey" && stats.trapsUsed >= 4,
  },
  {
    id: "arsenal",
    name: "ARSENAL COMPLET",
    description: "Les 5 types de pièges utilisés",
    icon: "🧠",
    rarity: "legendary",
    color: "purple",
    condition: ({ stats, playerRole }) =>
      playerRole === "prey" && stats.trapsUsed >= 5,
  },
  {
    id: "effective_trapper",
    name: "PIÉGES EFFICACES",
    description: "Au moins 2 pièges qui ont attrapé un chasseur",
    icon: "💥",
    rarity: "rare",
    color: "emerald",
    condition: ({ stats, playerRole }) =>
      playerRole === "prey" && stats.trapsCaught >= 2,
  },
  {
    id: "nomad",
    name: "NOMADE",
    description: "Plus de 3 km parcourus en tant que proie",
    icon: "🗺️",
    rarity: "rare",
    color: "cyan",
    condition: ({ stats, playerRole }) =>
      playerRole === "prey" && stats.distanceTraveled >= 3000,
  },
  {
    id: "untouchable",
    name: "INTOUCHABLE",
    description: "Victoire sans jamais se faire capturer",
    icon: "🛡️",
    rarity: "legendary",
    color: "purple",
    condition: ({ stats, playerRole, isWinner }) =>
      playerRole === "prey" && isWinner,
  },
  {
    id: "good_game",
    name: "FAIR PLAY",
    description: "Défaite après une partie de 20 minutes ou plus",
    icon: "🤝",
    rarity: "common",
    color: "cyan",
    condition: ({ stats, playerRole, isWinner }) =>
      playerRole === "prey" && !isWinner && stats.duration >= 1200,
  },
];

// ─── Rarity config ────────────────────────────────────────────────────────────

export const RARITY_CONFIG: Record<BadgeRarity, { label: string; glowClass: string; borderClass: string; textClass: string }> = {
  common: {
    label: "COMMUN",
    glowClass: "shadow-[0_0_12px_rgba(0,255,255,0.3)]",
    borderClass: "border-cyan-500/40",
    textClass: "text-cyan-400",
  },
  rare: {
    label: "RARE",
    glowClass: "shadow-[0_0_16px_rgba(168,85,247,0.4)]",
    borderClass: "border-purple-500/50",
    textClass: "text-purple-400",
  },
  epic: {
    label: "ÉPIQUE",
    glowClass: "shadow-[0_0_20px_rgba(234,179,8,0.4)]",
    borderClass: "border-yellow-500/60",
    textClass: "text-yellow-400",
  },
  legendary: {
    label: "LÉGENDAIRE",
    glowClass: "shadow-[0_0_28px_rgba(251,191,36,0.6)]",
    borderClass: "border-yellow-400/80",
    textClass: "text-yellow-300",
  },
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

const RARITY_ORDER: BadgeRarity[] = ["legendary", "epic", "rare", "common"];

export const useGameBadges = ({ stats, playerRole, isWinner }: BadgeContext): Badge[] => {
  // Dépendances primitives explicites — le useMemo ne recalcule que si une
  // valeur réelle change, pas à chaque fois que l'objet ctx est recréé.
  return useMemo(() => {
    if (!stats) return [];

    const ctx: BadgeContext = { stats, playerRole, isWinner };
    const earned = ALL_BADGES.filter((b) => {
      try {
        return b.condition(ctx);
      } catch {
        return false;
      }
    }).map(({ condition: _cond, ...badge }) => badge);

    return earned.sort(
      (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity),
    );
  }, [
    stats.distanceTraveled,
    stats.trapsUsed,
    stats.trapsCaught,
    stats.duration,
    stats.capturesAttempted,
    stats.capturesSuccessful,
    stats.playersEliminated,
    playerRole,
    isWinner,
  ]);
};
