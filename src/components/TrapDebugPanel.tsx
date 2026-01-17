/**
 * Composant de Debug pour les Pièges
 * Affiche l'état des pièges en temps réel
 * À utiliser temporairement pour diagnostiquer les problèmes
 */

import { useMultiplayerContext } from "@/contexts/MultiplayerContext";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { useEffect, useState } from "react";

export const TrapDebugPanel = () => {
  const { traps, game, currentPlayer } = useMultiplayerContext();
  const [logs, setLogs] = useState<string[]>([]);

  // Écouter les changements de pièges
  useEffect(() => {
    if (traps.length > 0) {
      const log = `📦 ${new Date().toLocaleTimeString()} - ${traps.length} piège(s) dans la partie`;
      setLogs(prev => [log, ...prev].slice(0, 10));
    }
  }, [traps.length]);

  if (!game) return null;

  const activeTraps = traps.filter(t => t.is_active);
  const triggeredTraps = traps.filter(t => !t.is_active);

  return (
    <Card className="fixed bottom-4 left-4 w-96 max-h-96 overflow-auto z-50 bg-background/95 backdrop-blur">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center justify-between">
          🐛 Debug Pièges
          <Badge variant="outline">{game.code}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-2">
          <div className="text-center p-2 bg-primary/10 rounded">
            <div className="font-bold">{traps.length}</div>
            <div className="text-muted-foreground">Total</div>
          </div>
          <div className="text-center p-2 bg-green-500/10 rounded">
            <div className="font-bold text-green-500">{activeTraps.length}</div>
            <div className="text-muted-foreground">Actifs</div>
          </div>
          <div className="text-center p-2 bg-orange-500/10 rounded">
            <div className="font-bold text-orange-500">{triggeredTraps.length}</div>
            <div className="text-muted-foreground">Déclenchés</div>
          </div>
        </div>

        {/* Rôle du joueur */}
        <div className="p-2 bg-secondary/20 rounded">
          <div className="font-semibold">Votre rôle: {currentPlayer?.role}</div>
          <div className="text-muted-foreground">
            {currentPlayer?.role === "prey" ? "Vous pouvez placer des pièges" : "Vous ne pouvez pas placer de pièges"}
          </div>
        </div>

        {/* Liste des pièges actifs */}
        {activeTraps.length > 0 && (
          <div>
            <div className="font-semibold mb-1">Pièges actifs:</div>
            {activeTraps.map((trap, idx) => {
              const isOwn = trap.player_id === currentPlayer?.id;
              const expiresIn = Math.max(0, Math.floor((new Date(trap.expires_at).getTime() - Date.now()) / 1000));
              
              return (
                <div key={trap.id} className="p-2 bg-green-500/5 rounded mb-1 border border-green-500/20">
                  <div className="flex items-center justify-between">
                    <span className="font-mono">#{idx + 1}</span>
                    <Badge variant={isOwn ? "default" : "secondary"} className="text-xs">
                      {isOwn ? "Vôtre" : "Ennemi"}
                    </Badge>
                  </div>
                  <div className="mt-1">
                    Type: <span className="font-semibold">{trap.trap_type}</span>
                  </div>
                  <div className="text-muted-foreground">
                    Position: {trap.latitude.toFixed(4)}, {trap.longitude.toFixed(4)}
                  </div>
                  <div className="text-muted-foreground">
                    Rayon: {trap.radius_meters}m | Expire dans: {expiresIn}s
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Logs */}
        {logs.length > 0 && (
          <div>
            <div className="font-semibold mb-1">Logs:</div>
            <div className="space-y-1 font-mono text-xs">
              {logs.map((log, idx) => (
                <div key={idx} className="p-1 bg-muted/50 rounded">
                  {log}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Message si pas de pièges */}
        {traps.length === 0 && (
          <div className="text-center p-4 text-muted-foreground">
            Aucun piège dans cette partie
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TrapDebugPanel;
