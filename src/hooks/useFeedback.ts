/**
 * Enhanced Feedback System - Sons et vibrations
 * Système de feedback visuel, sonore et haptique pour les actions du jeu
 */

import { useCallback, useRef } from "react";

export type FeedbackType =
  | "success"
  | "error"
  | "warning"
  | "capture"
  | "trap_placed"
  | "trap_activated"
  | "danger_close"
  | "victory"
  | "defeat"
  | "countdown"
  | "notification";

interface FeedbackOptions {
  volume?: number;
  vibrate?: boolean;
  duration?: number;
}

/**
 * Hook pour gérer les feedbacks visuels, sonores et haptiques
 */
export const useFeedback = () => {
  const audioContextRef = useRef<AudioContext | null>(null);
  const soundCacheRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  // Initialiser le contexte audio
  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      // Some browsers expose webkitAudioContext; strongly type the window access
      const win = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const globalObj = globalThis as unknown as {
        AudioContext?: typeof AudioContext;
      };
      const Ctor =
        win.AudioContext || win.webkitAudioContext || globalObj.AudioContext;
      if (!Ctor) throw new Error("AudioContext not available");
      audioContextRef.current = new Ctor();
    }
    return audioContextRef.current;
  }, []);

  /**
   * Jouer un son synthétisé
   */
  const playTone = useCallback(
    (
      frequency: number,
      duration: number = 200,
      type: OscillatorType = "sine",
      volume: number = 0.3,
    ) => {
      try {
        const ctx = getAudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.frequency.value = frequency;
        oscillator.type = type;

        gainNode.gain.setValueAtTime(volume, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
          0.01,
          ctx.currentTime + duration / 1000,
        );

        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + duration / 1000);
      } catch (error) {
        console.error("Erreur lecture son:", error);
      }
    },
    [getAudioContext],
  );

  /**
   * Jouer un son pré-enregistré
   */
  const playSound = useCallback((soundPath: string, volume: number = 1) => {
    try {
      // Vérifier si le son est en cache
      let audio = soundCacheRef.current.get(soundPath);

      if (!audio) {
        audio = new Audio(soundPath);
        audio.preload = "auto";
        soundCacheRef.current.set(soundPath, audio);
      }

      // Cloner l'audio pour permettre plusieurs lectures simultanées
      const soundClone = audio.cloneNode() as HTMLAudioElement;
      soundClone.volume = volume;
      soundClone.play().catch((e) => {
        console.warn("Impossible de jouer le son:", e);
      });
    } catch (error) {
      console.error("Erreur lecture son:", error);
    }
  }, []);

  /**
   * Vibration haptique
   */
  const vibrate = useCallback((pattern: number | number[]) => {
    if ("vibrate" in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (error) {
        console.warn("Vibration non supportée:", error);
      }
    }
  }, []);

  /**
   * Feedback combiné selon le type d'événement
   */
  const trigger = useCallback(
    (type: FeedbackType, options: FeedbackOptions = {}) => {
      const { volume = 0.5, vibrate: shouldVibrate = true } = options;

      switch (type) {
        case "success":
          playTone(800, 150, "sine", volume);
          setTimeout(() => playTone(1000, 150, "sine", volume), 100);
          if (shouldVibrate) vibrate(50);
          break;

        case "error":
          playTone(200, 300, "sawtooth", volume);
          if (shouldVibrate) vibrate([50, 50, 50]);
          break;

        case "warning":
          playTone(600, 200, "square", volume);
          if (shouldVibrate) vibrate([30, 30]);
          break;

        case "capture":
          // Son de capture épique
          playTone(400, 100, "sine", volume);
          setTimeout(() => playTone(600, 100, "sine", volume), 100);
          setTimeout(() => playTone(800, 200, "sine", volume), 200);
          if (shouldVibrate) vibrate([100, 50, 100, 50, 200]);
          break;

        case "trap_placed":
          // Son technologique de déploiement
          playTone(1200, 100, "square", volume);
          setTimeout(() => playTone(800, 150, "square", volume), 80);
          if (shouldVibrate) vibrate([30, 20, 30]);
          break;

        case "trap_activated":
          // Son d'activation de piège
          playTone(1500, 80, "sawtooth", volume);
          setTimeout(() => playTone(1200, 80, "sawtooth", volume), 60);
          setTimeout(() => playTone(900, 120, "sawtooth", volume), 120);
          if (shouldVibrate) vibrate([50, 30, 70]);
          break;

        case "danger_close":
          // Alerte de danger
          playTone(300, 150, "sawtooth", volume * 0.8);
          setTimeout(() => playTone(300, 150, "sawtooth", volume * 0.8), 200);
          if (shouldVibrate) vibrate([200, 100, 200]);
          break;

        case "victory":
          // Mélodie de victoire
          [523, 659, 784, 1047].forEach((freq, i) => {
            setTimeout(() => playTone(freq, 200, "sine", volume), i * 150);
          });
          if (shouldVibrate) {
            vibrate([100, 50, 100, 50, 100, 50, 300]);
          }
          break;

        case "defeat":
          // Son de défaite
          [600, 500, 400, 300].forEach((freq, i) => {
            setTimeout(() => playTone(freq, 250, "sine", volume), i * 200);
          });
          if (shouldVibrate) vibrate([200, 100, 200, 100, 400]);
          break;

        case "countdown":
          // Tic-tac
          playTone(1000, 50, "sine", volume);
          if (shouldVibrate) vibrate(30);
          break;

        case "notification":
          // Notification douce
          playTone(800, 100, "sine", volume * 0.6);
          setTimeout(() => playTone(1000, 100, "sine", volume * 0.6), 80);
          if (shouldVibrate) vibrate(40);
          break;

        default:
          console.warn("Type de feedback inconnu:", type);
      }
    },
    [playTone, vibrate],
  );

  /**
   * Précharger les sons pour éviter les latences
   */
  const preloadSounds = useCallback((soundPaths: string[]) => {
    soundPaths.forEach((path) => {
      if (!soundCacheRef.current.has(path)) {
        const audio = new Audio(path);
        audio.preload = "auto";
        soundCacheRef.current.set(path, audio);
      }
    });
  }, []);

  return {
    trigger,
    playTone,
    playSound,
    vibrate,
    preloadSounds,
  };
};

/**
 * Effet visuel de particules pour feedback
 */
interface ParticleEffectProps {
  x: number;
  y: number;
  color?: string;
  count?: number;
}

export const createParticleEffect = ({
  x,
  y,
  color = "#00ff88",
  count = 20,
}: ParticleEffectProps) => {
  const particles: HTMLDivElement[] = [];

  for (let i = 0; i < count; i++) {
    const particle = document.createElement("div");
    particle.style.position = "fixed";
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.width = "4px";
    particle.style.height = "4px";
    particle.style.borderRadius = "50%";
    particle.style.backgroundColor = color;
    particle.style.pointerEvents = "none";
    particle.style.zIndex = "9999";
    particle.style.boxShadow = `0 0 8px ${color}`;

    const angle = (Math.PI * 2 * i) / count;
    const velocity = 2 + Math.random() * 3;
    const vx = Math.cos(angle) * velocity;
    const vy = Math.sin(angle) * velocity;

    document.body.appendChild(particle);
    particles.push(particle);

    let posX = x;
    let posY = y;
    let opacity = 1;
    let frame = 0;
    const maxFrames = 60;

    const animate = () => {
      frame++;
      posX += vx;
      posY += vy;
      opacity -= 1 / maxFrames;

      particle.style.left = `${posX}px`;
      particle.style.top = `${posY}px`;
      particle.style.opacity = `${opacity}`;

      if (frame < maxFrames) {
        requestAnimationFrame(animate);
      } else {
        particle.remove();
      }
    };

    animate();
  }
};
