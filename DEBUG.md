# 🔧 Guide de débogage Manhunt

## Problèmes résolus

### 1. ✅ URL Supabase invalide
- **Cause** : Variables d'environnement mal nommées
- **Solution** : Renommé `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` → `VITE_SUPABASE_PUBLISHABLE_KEY`

### 2. ✅ Rôles non attribués
- **Cause** : Les updates Supabase ne retournaient pas les données
- **Solution** : Ajout de `.select()` après chaque `.update()`

### 3. ✅ Timer ne démarre pas
- **Cause** : État local pas mis à jour après le démarrage
- **Solution** : Mise à jour immédiate de l'état avec `.select().single()`

## Comment déboguer

### 1. Ouvrir la console du navigateur

**Chrome/Edge/Opera:**
- Appuyez sur `F12`
- Onglet "Console"

**Firefox:**
- Appuyez sur `F12`
- Onglet "Console"

### 2. Vérifier les logs

Cherchez ces messages dans la console :

```
🎮 Starting game with settings: {...}
👥 Assigning roles: {...}
🎯 Prey assigned: {...}
🏹 Hunter assigned: {...}
⏰ Game timing: {...}
✅ Game started: {...}
🔌 Setting up realtime subscriptions for game: ...
📡 Subscription status: SUBSCRIBED
🌍 Starting GPS tracking...
📍 Updating position: {...}
```

### 3. Problèmes GPS

Si le GPS ne fonctionne pas :

1. **Vérifier les permissions du navigateur**
   - Chrome : `chrome://settings/content/location`
   - Firefox : Paramètres → Vie privée et sécurité → Permissions → Localisation
   - Edge : `edge://settings/content/location`

2. **Autoriser la géolocalisation pour votre site**
   - Cliquez sur l'icône de cadenas dans la barre d'adresse
   - Autorisez "Localisation"

3. **Messages d'erreur GPS courants**
   ```
   "Permission de géolocalisation refusée" → Autorisez dans les paramètres
   "Position indisponible" → Vérifiez que le GPS est activé sur votre appareil
   "Timeout de géolocalisation" → Attendez quelques secondes
   ```

### 4. Problèmes de connexion Supabase

Vérifiez dans la console :

```javascript
// Tester la connexion
import { supabase } from '@/integrations/supabase/client';

const { data, error } = await supabase.from('games').select('count');
console.log('Supabase test:', { data, error });
```

### 5. Problèmes Realtime

Si les mises à jour ne se propagent pas :

1. Vérifiez le statut de la souscription :
   ```
   📡 Subscription status: SUBSCRIBED ✅
   📡 Subscription status: CHANNEL_ERROR ❌
   ```

2. Vérifiez dans Supabase Dashboard :
   - Table Editor → games → RLS policies activées
   - Table Editor → game_players → RLS policies activées
   - Realtime → Publication `supabase_realtime` contient vos tables

## Tests à effectuer

### Test 1 : Création de partie
1. Créer une partie
2. Vérifier dans la console : `✅ Game created`
3. Le code doit s'afficher

### Test 2 : Rejoindre une partie
1. Ouvrir deux onglets
2. Créer une partie dans l'onglet 1
3. Rejoindre avec le code dans l'onglet 2
4. Vérifier que les deux joueurs apparaissent dans le lobby

### Test 3 : Démarrer le jeu
1. Avec 2+ joueurs dans le lobby
2. Cliquer sur "LANCER LA PARTIE" (hôte uniquement)
3. Vérifier dans la console :
   - `🎮 Starting game`
   - `👥 Assigning roles`
   - `✅ Game started`
4. Les deux joueurs doivent voir l'écran de jeu
5. Un doit être "CHASSEUR", l'autre "PROIE"

### Test 4 : GPS
1. Autoriser la géolocalisation
2. Attendre 5-10 secondes
3. Vérifier dans la console : `📍 Updating position`
4. La carte doit se centrer sur votre position

### Test 5 : Timer
1. Démarrer une partie
2. Le timer doit compter à rebours
3. Format : `00:30:00` pour 30 minutes

## Commandes utiles

### Redémarrer le serveur local
```bash
npm run dev
```

### Vider le cache du navigateur
```bash
Ctrl + Shift + Delete
```

### Réinitialiser la session
```javascript
localStorage.removeItem('manhunt_session_id');
location.reload();
```

### Vérifier les variables d'environnement
```bash
# Afficher le contenu du .env
cat .env

# Variables requises
VITE_SUPABASE_URL="https://crjsyurlzbflqxwqoddn.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="eyJ..."
```

## ⚠️ Checklist de déploiement Vercel

- [ ] Variables d'environnement ajoutées dans Vercel
- [ ] `VITE_SUPABASE_URL` définie
- [ ] `VITE_SUPABASE_PUBLISHABLE_KEY` définie
- [ ] Redéploiement effectué après ajout des variables
- [ ] Site accessible sans erreur Supabase

## 📞 Aide supplémentaire

Si le problème persiste :

1. Exporter les logs de la console :
   - Clic droit dans la console → "Save as..."
   
2. Capturer une capture d'écran de l'erreur

3. Vérifier les tables Supabase :
   - Aller sur [dashboard Supabase](https://supabase.com/dashboard)
   - Table Editor → Vérifier que les données sont bien insérées
