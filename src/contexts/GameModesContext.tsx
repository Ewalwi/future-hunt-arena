/**
 * Game Modes Context
 * Manages game mode selection and team management
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { supabase } from "@/integrations/supabase/client";
import {
  AVAILABLE_TEAM_COLORS,
  FR_FUN_TEAM_NAMES,
  GameMode,
  GameModeConfig,
  GameTeam,
  TeamCreateRequest,
} from "@/types/gameModes";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useState,
} from "react";

interface GameModesContextType {
  currentMode: GameMode | null;
  setCurrentMode: (mode: GameMode) => void;
  gameModeConfig: GameModeConfig | null;
  setGameModeConfig: (config: GameModeConfig) => void;

  // Team management
  teams: GameTeam[];
  selectedTeam: GameTeam | null;
  setSelectedTeam: (team: GameTeam | null) => void;

  // Team operations
  createTeam: (request: TeamCreateRequest) => Promise<GameTeam | null>;
  joinTeam: (
    gameId: string,
    teamId: string,
    playerId: string,
  ) => Promise<boolean>;
  loadTeamsForGame: (gameId: string, teamType?: string) => Promise<GameTeam[]>;

  // Utilities
  getRandomTeamName: (teamType: "hunters" | "prey") => string;
  getRandomTeamColor: () => string;
}

const GameModesContext = createContext<GameModesContextType | undefined>(
  undefined,
);

export const GameModesProvider = ({ children }: { children: ReactNode }) => {
  const [currentMode, setCurrentMode] = useState<GameMode | null>(null);
  const [gameModeConfig, setGameModeConfig] = useState<GameModeConfig | null>(
    null,
  );
  const [teams, setTeams] = useState<GameTeam[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<GameTeam | null>(null);

  const getRandomTeamName = useCallback((teamType: "hunters" | "prey") => {
    const names = FR_FUN_TEAM_NAMES[teamType];
    return names[Math.floor(Math.random() * names.length)].name;
  }, []);

  const getRandomTeamColor = useCallback(() => {
    return AVAILABLE_TEAM_COLORS[
      Math.floor(Math.random() * AVAILABLE_TEAM_COLORS.length)
    ];
  }, []);

  const createTeam = useCallback(
    async (request: TeamCreateRequest): Promise<GameTeam | null> => {
      try {
        // Use rpc call if direct table access isn't available
        const { data, error } = await (supabase as any)
          .from("teams")
          .insert([request])
          .select()
          .single();

        if (error) {
          console.error("❌ Error creating team:", error);
          return null;
        }

        const newTeam = data as GameTeam;
        setTeams((prev) => [...prev, newTeam]);
        return newTeam;
      } catch (err) {
        console.error("Error in createTeam:", err);
        return null;
      }
    },
    [],
  );

  const joinTeam = useCallback(
    async (
      gameId: string,
      teamId: string,
      playerId: string,
    ): Promise<boolean> => {
      try {
        const { error } = await supabase
          .from("game_players")
          .update({ team_id: teamId } as any)
          .eq("id", playerId)
          .eq("game_id", gameId);

        if (error) {
          console.error("❌ Error joining team:", error);
          return false;
        }

        return true;
      } catch (err) {
        console.error("Error in joinTeam:", err);
        return false;
      }
    },
    [],
  );

  const loadTeamsForGame = useCallback(
    async (gameId: string, teamType?: string): Promise<GameTeam[]> => {
      try {
        let query = (supabase as any)
          .from("teams")
          .select("*")
          .eq("game_id", gameId);

        if (teamType) {
          query = query.eq("team_type", teamType);
        }

        const { data, error } = await query;

        if (error) {
          console.error("❌ Error loading teams:", error);
          return [];
        }

        const loadedTeams = (data || []) as GameTeam[];
        setTeams(loadedTeams);
        return loadedTeams;
      } catch (err) {
        console.error("Error in loadTeamsForGame:", err);
        return [];
      }
    },
    [],
  );

  const value: GameModesContextType = {
    currentMode,
    setCurrentMode,
    gameModeConfig,
    setGameModeConfig,
    teams,
    selectedTeam,
    setSelectedTeam,
    createTeam,
    joinTeam,
    loadTeamsForGame,
    getRandomTeamName,
    getRandomTeamColor,
  };

  return (
    <GameModesContext.Provider value={value}>
      {children}
    </GameModesContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useGameModes = (): GameModesContextType => {
  const context = useContext(GameModesContext);
  if (!context) {
    throw new Error("useGameModes must be used within GameModesProvider");
  }
  return context;
};
