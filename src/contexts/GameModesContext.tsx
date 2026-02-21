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
import { RealtimeChannel } from "@supabase/supabase-js";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useRef,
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
  const teamsChannelRef = useRef<RealtimeChannel | null>(null);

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

        let loadedTeams = (data || []) as GameTeam[];

        // Fetch player counts per team for better UI info
        try {
          const { data: playersData } = await (supabase as any)
            .from("game_players")
            .select("team_id")
            .eq("game_id", gameId);

          const counts: Record<string, number> = {};
          (playersData || []).forEach((p: any) => {
            const tid = p.team_id as string | null;
            if (!tid) return;
            counts[tid] = (counts[tid] || 0) + 1;
          });

          loadedTeams = loadedTeams.map((t) => ({
            ...t,
            player_count: counts[t.id] || 0,
          }));
        } catch (e) {
          // ignore counting failures
        }

        // Keep global teams list complete for lobby/live views.
        // When a filter is applied (teamType), only return filtered data
        // without replacing the shared context list.
        if (!teamType) {
          setTeams(loadedTeams);
        }

        // subscribe to realtime updates for teams on this game
        try {
          // cleanup previous channel
          if (teamsChannelRef.current) {
            await supabase.removeChannel(teamsChannelRef.current);
            teamsChannelRef.current = null;
          }

          const channel = supabase.channel(`teams:${gameId}`);

          channel.on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "teams",
              filter: `game_id=eq.${gameId}`,
            },
            (payload: any) => {
              try {
                if (payload.eventType === "INSERT") {
                  const t = payload.new as GameTeam;
                  setTeams((prev) => {
                    if (prev.find((x) => x.id === t.id)) return prev;
                    return [...prev, t];
                  });
                } else if (payload.eventType === "UPDATE") {
                  const t = payload.new as GameTeam;
                  setTeams((prev) =>
                    prev.map((x) => (x.id === t.id ? { ...x, ...t } : x)),
                  );
                } else if (payload.eventType === "DELETE") {
                  const old = payload.old as GameTeam;
                  setTeams((prev) => prev.filter((x) => x.id !== old.id));
                }
              } catch (e) {
                console.error("Error handling teams realtime payload:", e);
              }
            },
          );

          // Also listen to player changes to keep team counts up-to-date
          channel.on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "game_players",
              filter: `game_id=eq.${gameId}`,
            },
            (payload: any) => {
              try {
                const newTeamId = (payload.new as any)?.team_id as
                  | string
                  | null;
                const oldTeamId = (payload.old as any)?.team_id as
                  | string
                  | null;

                setTeams((prev) => {
                  // create a shallow copy and adjust counts
                  return prev.map((t) => {
                    const copy = { ...t } as any;
                    if (payload.eventType === "INSERT") {
                      if (copy.id === newTeamId)
                        copy.player_count = (copy.player_count || 0) + 1;
                    } else if (payload.eventType === "UPDATE") {
                      if (
                        oldTeamId &&
                        oldTeamId !== newTeamId &&
                        copy.id === oldTeamId
                      ) {
                        copy.player_count = Math.max(
                          0,
                          (copy.player_count || 1) - 1,
                        );
                      }
                      if (newTeamId && copy.id === newTeamId) {
                        copy.player_count = (copy.player_count || 0) + 1;
                      }
                    } else if (payload.eventType === "DELETE") {
                      if (oldTeamId && copy.id === oldTeamId) {
                        copy.player_count = Math.max(
                          0,
                          (copy.player_count || 1) - 1,
                        );
                      }
                    }
                    return copy;
                  });
                });
              } catch (e) {
                console.error(
                  "Error handling game_players realtime payload for team counts:",
                  e,
                );
              }
            },
          );

          channel.subscribe((status) => {
            if (status === "SUBSCRIBED") teamsChannelRef.current = channel;
          });
        } catch (e) {
          console.warn("Could not subscribe to teams realtime:", e);
        }

        return loadedTeams;
      } catch (err) {
        console.error("Error in loadTeamsForGame:", err);
        return [];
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

        // Refresh teams for this game so UI shows updated player counts
        try {
          await loadTeamsForGame(gameId);
        } catch (e) {
          // ignore
        }

        return true;
      } catch (err) {
        console.error("Error in joinTeam:", err);
        return false;
      }
    },
    [loadTeamsForGame],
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
