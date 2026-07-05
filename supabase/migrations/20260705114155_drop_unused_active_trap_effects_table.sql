-- Table morte : 0 ligne, aucune référence dans le code frontend (src/services,
-- src/hooks). Toute la logique de trap effects utilise `trap_effects`, pas
-- `active_trap_effects`. Résidu d'une itération précédente.
DROP TABLE IF EXISTS public.active_trap_effects;
