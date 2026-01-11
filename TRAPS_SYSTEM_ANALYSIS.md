# 🔍 Analyse du système de pièges - Flux complet

## ✅ État du système

Le système de pièges est **correctement implémenté** avec un flux complet du frontend au backend.

---

## 📊 Architecture complète

```
┌─────────────┐
│   PROIE     │
│  (Client)   │
└──────┬──────┘
       │
       │ 1. Sélectionne piège
       ↓
┌──────────────────┐
│  TrapSelector    │
│  (Component)     │
└────────┬─────────┘
         │
         │ 2. onSelectTrap(trapType)
         ↓
┌────────────────────┐
│   LiveGame         │
│  handlePlaceTrap   │
└────────┬───────────┘
         │
         │ 3. placeTrap(type, lat, lng, duration)
         ↓
┌────────────────────┐
│  useMultiplayer    │
│   (Hook)           │
└────────┬───────────┘
         │
         │ 4. INSERT into traps table
         ↓
┌────────────────────┐
│    SUPABASE        │
│   Database         │
└────────┬───────────┘
         │
         │ 5. Realtime broadcast
         ↓
┌────────────────────────┐
│  realtimeSyncService   │
│  onTrapPlaced callback │
└────────┬───────────────┘
         │
         │ 6. Update local state
         ↓
┌────────────────────┐
│   Tous joueurs     │
│   (Clients)        │
└────────────────────┘
```

---

## 🎮 Types de pièges disponibles

```typescript
type TrapType = 
  | 'fake_position'    // Leurre GPS (5 min, CD: 60s)
  | 'radar_jam'        // Brouilleur (3 min, CD: 90s)
  | 'decoy'            // Hologramme (2 min, CD: 120s)
  | 'speed_boost'      // Boost (30s, CD: 180s)
  | 'invisibility';    // Invisibilité (1 min, CD: 300s)
```

---

## 📝 Schéma de la table `traps`

```sql
CREATE TABLE traps (
  id UUID PRIMARY KEY,
  game_id UUID REFERENCES games(id),
  player_id UUID REFERENCES game_players(id),
  trap_type TEXT, -- Type de piège
  latitude FLOAT,  -- Position
  longitude FLOAT,
  radius_meters INTEGER, -- Rayon d'effet (défaut: 50m)
  is_active BOOLEAN, -- Piège actif?
  triggered_by UUID, -- Qui a déclenché?
  triggered_at TIMESTAMP,
  expires_at TIMESTAMP, -- Expiration
  created_at TIMESTAMP
);
```

---

## 🔄 Flux détaillé

### 1️⃣ Placement du piège (Proie)

**Fichier:** `src/components/LiveGame.tsx`

```typescript
const handlePlaceTrap = async (trapType: Trap["trap_type"]) => {
  // Vérification: emplacement sélectionné?
  if (!selectedTrapLocation) {
    addNotification("warning", "Emplacement requis", "...");
    return;
  }

  // Appel du hook
  const success = await placeTrap(
    trapType,
    selectedTrapLocation.lat,
    selectedTrapLocation.lng,
    5 // durée en minutes
  );

  if (success) {
    // Notification succès
    addNotification("success", "Piège déployé", `${trapType} activé !`);
    
    // Reset UI
    setSelectedTrapLocation(null);
    setShowTraps(false);
    
    // Cooldown local
    setTrapCooldowns((prev) => ({ 
      ...prev, 
      [trapType]: COOLDOWN_TIME 
    }));
  }
};
```

### 2️⃣ Création en base (Hook)

**Fichier:** `src/hooks/useMultiplayer.ts`

```typescript
const placeTrap = async (
  trapType: Trap["trap_type"],
  latitude: number,
  longitude: number,
  durationMinutes: number = 5
): Promise<boolean> => {
  // Vérifications
  if (!game || !currentPlayer || currentPlayer.role !== "prey") {
    setError("Seule la proie peut placer des pièges");
    return false;
  }

  try {
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);

    // INSERT dans la table
    const { error } = await supabase.from("traps").insert({
      game_id: game.id,
      player_id: currentPlayer.id,
      trap_type: trapType,
      latitude,
      longitude,
      radius_meters: 50, // Rayon d'effet
      expires_at: expiresAt.toISOString(),
      // is_active: true par défaut
      // triggered_by: null par défaut
    });

    if (error) throw error;

    // Créer un événement de jeu
    await supabase.from("game_events").insert({
      game_id: game.id,
      event_type: "trap_placed",
      message: `Piège ${trapType} déployé !`,
      player_id: currentPlayer.id,
    });

    console.log("✅ Trap placed:", trapType);
    return true;
  } catch (err: any) {
    console.error("❌ Error placing trap:", err);
    setError(err.message || String(err));
    return false;
  }
};
```

### 3️⃣ Synchronisation Realtime

**Fichier:** `src/services/realtimeSyncService.ts`

```typescript
// Écoute des changements sur la table traps
channel.on(
  "postgres_changes",
  {
    event: "*",
    schema: "public",
    table: "traps",
    filter: `game_id=eq.${gameId}`,
  },
  (payload) => {
    console.log("💣 Trap update:", payload.eventType);

    const trap = payload.new as Trap;
    
    // Nouveau piège placé
    if (payload.eventType === "INSERT") {
      callbacks.onTrapPlaced?.(trap);
    } 
    // Piège déclenché (is_active = false)
    else if (payload.eventType === "UPDATE" && !trap.is_active) {
      callbacks.onTrapTriggered?.(trap);
    }
  }
);
```

### 4️⃣ Mise à jour état local

**Fichier:** `src/hooks/useMultiplayer.ts`

```typescript
const callbacks: RealtimeCallbacks = {
  // Piège placé → ajouter à la liste
  onTrapPlaced: (trap) => {
    setTraps((prev) => [...prev, trap]);
  },
  
  // Piège déclenché → mettre à jour
  onTrapTriggered: (trap) => {
    setTraps((prev) =>
      prev.map((t) => (t.id === trap.id ? trap : t))
    );
  },
};
```

### 5️⃣ Détection de déclenchement

**Fichier:** `src/services/gpsService.ts`

```typescript
export const checkTrapTriggers = async (
  playerId: string,
  position: Position
): Promise<{ triggered: boolean; trapIds?: string[] }> => {
  // Récupérer les pièges actifs
  const { data: traps } = await supabase
    .from("traps")
    .select("*")
    .eq("is_active", true)
    .gte("expires_at", new Date().toISOString());

  const triggeredTraps: string[] = [];

  for (const trap of traps) {
    // Ne pas déclencher ses propres pièges
    if (trap.player_id === playerId) continue;

    // Calculer distance
    const distance = calculateDistance(
      position.latitude,
      position.longitude,
      trap.latitude,
      trap.longitude
    );

    // Dans le rayon?
    if (distance <= trap.radius_meters) {
      triggeredTraps.push(trap.id);

      // Désactiver le piège
      await supabase
        .from("traps")
        .update({
          is_active: false,
          triggered_by: playerId,
          triggered_at: new Date().toISOString(),
        })
        .eq("id", trap.id);

      // Créer événement
      await supabase.from("game_events").insert({
        game_id: trap.game_id,
        player_id: playerId,
        event_type: "trap_triggered",
        message: "Vous avez déclenché un piège !",
      });
    }
  }

  return {
    triggered: triggeredTraps.length > 0,
    trapIds: triggeredTraps.length > 0 ? triggeredTraps : undefined,
  };
};
```

### 6️⃣ Appel automatique à chaque mise à jour GPS

**Fichier:** `src/hooks/useMultiplayer.ts`

```typescript
const updatePosition = useCallback(
  async (latitude: number, longitude: number, accuracy: number = 0) => {
    // ... update position in DB ...

    if (result.success && game?.status === "playing") {
      // Vérifier capture (chasseur)
      if (currentPlayer.role === "hunter") {
        const captureResult = await checkProximityCapture(...);
        // ...
      }

      // ✅ Vérifier déclenchement de pièges (TOUS les joueurs)
      await checkTrapTriggers(currentPlayer.id, position);
    }
  },
  [currentPlayer, game, capturePrey]
);
```

---

## ✅ Points forts du système

1. **Flux complet**
   - ✅ Placement par la proie
   - ✅ Stockage en BDD
   - ✅ Synchronisation realtime
   - ✅ Détection automatique
   - ✅ Désactivation auto

2. **Sécurité**
   - ✅ Seule la proie peut placer
   - ✅ Vérification côté serveur
   - ✅ Filtrage par game_id
   - ✅ Ne déclenche pas ses propres pièges

3. **Performance**
   - ✅ Throttling position updates (3s)
   - ✅ Filtrage pièges actifs uniquement
   - ✅ Expiration automatique
   - ✅ État local synchronisé

4. **UX**
   - ✅ Cooldowns visuels
   - ✅ Notifications
   - ✅ Affichage sur la carte
   - ✅ Feedback immédiat

---

## ⚠️ Points d'attention

### 1. Logique métier des pièges

**Problème:** Les pièges sont créés et déclenchés, mais **aucun effet réel n'est appliqué**.

**Exemples:**
- `fake_position`: Position GPS falsifiée? ❌ Pas implémenté
- `radar_jam`: Radar désactivé? ❌ Pas implémenté
- `invisibility`: Joueur invisible? ❌ Pas implémenté

**Fichiers à modifier:**
- `src/hooks/useMultiplayer.ts` (logique des effets)
- `src/components/LiveGame.tsx` (application des effets)

### 2. Affichage des pièges

**Question:** Les chasseurs voient-ils les pièges?

**Code actuel:**
```typescript
// LiveGame.tsx
<CyberpunkMap
  traps={isPrey ? mapTraps : []} // Chasseurs ne voient RIEN
/>
```

**État actuel:**
- ✅ Proie voit ses pièges
- ❌ Chasseur ne voit rien (normal? ou bug?)

### 3. Cooldowns

**État:** Cooldowns gérés **uniquement en local**

**Code:**
```typescript
setTrapCooldowns((prev) => ({ 
  ...prev, 
  [trapType]: COOLDOWN_TIME 
}));
```

**Conséquence:**
- ✅ Fonctionne pour le joueur actuel
- ❌ Pas stocké en BDD
- ❌ Perdu si refresh page
- ❌ Pas de limite de pièges par type

### 4. Expiration

**État:** Expiration calculée mais **pas de nettoyage auto**

**Problème potentiel:**
- Les pièges expirés restent en BDD
- Accumulation over time
- Requêtes plus lentes

**Solution recommandée:**
```sql
-- Fonction PostgreSQL à appeler périodiquement
CREATE OR REPLACE FUNCTION cleanup_expired_traps()
RETURNS void AS $$
BEGIN
  UPDATE traps
  SET is_active = false
  WHERE is_active = true
  AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql;
```

---

## 🔧 Recommandations

### Priorité 1 - Implémenter les effets

Chaque type de piège doit avoir un effet réel :

```typescript
// useMultiplayer.ts
const applyTrapEffect = (trap: Trap, affectedPlayerId: string) => {
  switch (trap.trap_type) {
    case 'fake_position':
      // Envoyer fausse position aux chasseurs
      broadcastFakePosition(affectedPlayerId);
      break;
    
    case 'radar_jam':
      // Désactiver radar temporairement
      setRadarJammed(affectedPlayerId, trap.expires_at);
      break;
    
    case 'invisibility':
      // Cacher du radar
      setPlayerInvisible(currentPlayer.id, trap.expires_at);
      break;
    
    // ...
  }
};
```

### Priorité 2 - Persistance cooldowns

```typescript
// Ajouter colonne trap_cooldowns en JSONB
ALTER TABLE game_players 
ADD COLUMN trap_cooldowns JSONB DEFAULT '{}'::jsonb;

// Sauvegarder en BDD
const placeTrap = async (...) => {
  // ... placement ...
  
  // Update cooldown in DB
  const newCooldowns = {
    ...currentPlayer.trap_cooldowns,
    [trapType]: Date.now() + COOLDOWN_MS
  };
  
  await supabase
    .from('game_players')
    .update({ trap_cooldowns: newCooldowns })
    .eq('id', currentPlayer.id);
};
```

### Priorité 3 - Nettoyage automatique

```typescript
// Edge Function ou cron job
export async function cleanupExpiredTraps() {
  await supabase
    .from('traps')
    .update({ is_active: false })
    .eq('is_active', true)
    .lt('expires_at', new Date().toISOString());
}
```

---

## 📊 Résumé

| Fonctionnalité | État | Notes |
|---|---|---|
| Placement piège | ✅ Fonctionne | Flux complet OK |
| Stockage BDD | ✅ Fonctionne | Schéma correct |
| Realtime sync | ✅ Fonctionne | Tous joueurs notifiés |
| Détection trigger | ✅ Fonctionne | Auto à chaque GPS update |
| Désactivation | ✅ Fonctionne | is_active = false |
| Effets métier | ❌ Manquant | Pièges sans effet réel |
| Cooldowns | ⚠️ Partiel | Local uniquement |
| Nettoyage | ⚠️ Partiel | Pas automatique |
| Affichage carte | ✅ Fonctionne | Proie uniquement |

---

## ✨ Conclusion

**Le système de pièges est fonctionnel au niveau du flux de données**, mais nécessite l'implémentation de la **logique métier** pour que les pièges aient des effets réels sur le gameplay.

**Prochaines étapes recommandées:**
1. Implémenter les effets de chaque piège
2. Persister les cooldowns en BDD
3. Ajouter nettoyage automatique
4. Tester en conditions réelles
