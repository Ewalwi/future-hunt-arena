/**
 * Game Modes Types
 * Defines types for game modes system
 */

export type GameMode = "classic" | "teaming" | "battle_royale";

export interface GameTeam {
  id: string;
  game_id: string;
  team_name: string;
  team_type: "hunters" | "prey" | "dynamic";
  team_color: string;
  score: number;
  description?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  player_count?: number;
}

export interface GameModeConfig {
  mode: GameMode;
  duration_minutes: number;
  hunter_vision_radius_meters: number;
  traps_enabled: boolean;
  br_hunter_count?: number; // for battle royale
  allow_team_creation?: boolean;
}

export interface TeamCreateRequest {
  game_id: string;
  team_name: string;
  team_type: "hunters" | "prey";
  team_color: string;
  description?: string;
  created_by: string;
}

export const AVAILABLE_TEAM_COLORS = [
  "#FF3366", // Neon Red
  "#00FF88", // Neon Green
  "#00D4FF", // Neon Cyan
  "#FFD700", // Gold
  "#9C27B0", // Purple
  "#FF6B00", // Orange
  "#00FFFF", // Cyan
  "#FF00FF", // Magenta
];

export const FR_FUN_TEAM_NAMES = {
  hunters: [
    { name: "Faucheurs des Ombres", emoji: "🔪" },
    { name: "Prédateurs Néon", emoji: "🐺" },
    { name: "Escouade Rasoir", emoji: "⚡" },
    { name: "Chasseurs du Vide", emoji: "🌑" },
    { name: "Légion Écarlate", emoji: "🔴" },
    { name: "Opérateurs Silencieux", emoji: "👻" },
    { name: "Prédateurs Apex", emoji: "🦅" },
    { name: "Justiciers Cyber", emoji: "🤖" },
    { name: "Reapers Numériques", emoji: "💀" },
    { name: "Chasseurs Spectraux", emoji: "✨" },
  ],
  prey: [
    { name: "Coureurs Écho", emoji: "💨" },
    { name: "Protocole Fantôme", emoji: "👁️" },
    { name: "Survivants Nexus", emoji: "🛡️" },
    { name: "Échappataires du Vide", emoji: "💫" },
    { name: "Nomades Néon", emoji: "🏃" },
    { name: "Fantômes Éthérés", emoji: "✨" },
    { name: "Rebelles Cyber", emoji: "🔥" },
    { name: "Fantômes Numériques", emoji: "👻" },
    { name: "Fugitifs Éclairs", emoji: "⚡" },
    { name: "Évasionnistes du Temps", emoji: "⏰" },
  ],
};

export const GAME_MODE_DESCRIPTIONS = {
  classic: {
    title: "1 PROIE vs CHASSEURS",
    description:
      "Mode classique : une proie doit survivre face à tous les chasseurs",
    icon: "👁️",
    duration: "20-40 min",
    minPlayers: 2,
  },
  teaming: {
    title: "CHASSE EN ÉQUIPE",
    description:
      "Équipes de chasseurs vs équipes de proies. Coordination et stratégie!",
    icon: "🤝",
    duration: "30-45 min",
    minPlayers: 4,
  },
  battle_royale: {
    title: "MODE INFECTION",
    description:
      "Un chasseur aléatoire. Les proies capturées deviennent chasseurs. Dernier survivant gagne !",
    icon: "☢️",
    duration: "20-30 min",
    minPlayers: 3,
  },
};
