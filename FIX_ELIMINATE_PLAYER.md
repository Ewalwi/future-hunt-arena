# Fix for useMultiplayer.ts

## Problem
`eliminateCurrentPlayer` is used before declaration and needs to be wrapped in useCallback.

## Solution
Move `eliminateCurrentPlayer` definition before `updatePosition` and wrap it in `useCallback`.

## Changes Required

1. Find `eliminateCurrentPlayer` function (around line 720)
2. Cut the entire function
3. Paste it BEFORE `updatePosition` function (around line 548)
4. Wrap it in `useCallback`:

```typescript
  /**
   * Eliminate the current player (e.g., for cheating or technical issues)
   */
  const eliminateCurrentPlayer = useCallback(
    async (reason: string): Promise<boolean> => {
      if (!game || !currentPlayer || game.status !== "playing") {
        return false;
      }

      try {
        // Update player status to eliminated
        await supabase
          .from("game_players")
          .update({ status: "eliminated" })
          .eq("id", currentPlayer.id);

        // Add game event for elimination
        await supabase.from("game_events").insert({
          game_id: game.id,
          event_type: "player_eliminated",
          message: `${currentPlayer.player_name} a été éliminé(e). Raison: ${reason}`,
          player_id: currentPlayer.id,
        });

        console.log(
          `👋 Player ${currentPlayer.player_name} eliminated. Reason: ${reason}`
        );

        // If prey was eliminated, the hunter wins
        if (currentPlayer.role === "prey") {
          const hunter = players.find(
            (p) => p.role === "hunter" && p.status === "alive"
          );
          if (hunter) {
            await finishGame(hunter.id);
          } else {
            // Or if no hunters left, just end it
            await finishGame(null);
          }
        }

        return true;
      } catch (err: any) {
        console.error("❌ Error eliminating player:", err);
        setError(err.message || String(err));
        return false;
      }
    },
    [game, currentPlayer, players, finishGame]
  );
```

Then remove the old definition (around line 720-770).

The order should be:
1. capturePrey (line ~517)
2. **eliminateCurrentPlayer (NEW POSITION)**
3. updatePosition (line ~549 - uses eliminateCurrentPlayer)
4. placeTrap (line ~633)
5. setPlayerRole (line ~673)
6. (old eliminateCurrentPlayer REMOVED)

This fixes both errors:
- ✅ No more "used before declaration"
- ✅ No more "dependencies change on every render" (wrapped in useCallback)
