/**
 * Hook pour tracker les types de pièges déjà utilisés par le joueur
 */

import { useMemo } from "react";
import type { Trap } from "@/services/realtimeSyncService";

export const useUsedTrapTypes = (
  traps: Trap[],
  currentPlayerId: string | undefined
): Set<string> => {
  return useMemo(() => {
    if (!currentPlayerId) return new Set();

    // Récupérer tous les types de pièges que ce joueur a déjà placés
    const usedTypes = traps
      .filter((trap) => trap.player_id === currentPlayerId)
      .map((trap) => trap.trap_type);

    return new Set(usedTypes);
  }, [traps, currentPlayerId]);
};
