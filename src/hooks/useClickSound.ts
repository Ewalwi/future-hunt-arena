/* eslint-disable @typescript-eslint/no-explicit-any */
// module-level cache so multiple hook instances share discovered assets
const assetCache: Record<string, string | null> = {};
const checkedNames: Record<string, boolean> = {};

type SoundName = "click" | "scan" | "valid";

const defaultCandidates: Record<SoundName, string[]> = {
  click: [
    "/audio/click.wav",
    "/audio/click.mp3",
    "/audio/click.ogg",
    "/audio/button-click.mp3",
    "/audio/button-click.ogg",
  ],
  scan: [
    "/audio/scanning.wav",
    "/audio/scanning.mp3",
    "/audio/scan.wav",
    "/audio/scan.mp3",
    "/audio/scanning.ogg",
  ],
  valid: [
    "/audio/valid.wav",
    "/audio/valid.mp3",
    "/audio/success.wav",
    "/audio/success.mp3",
  ],
};

export const useClickSound = () => {
  // WebAudio synth fallback (kept minimal)
  let context: AudioContext | null = null;

  const ensureContext = () => {
    if (!context) {
      context = new (window.AudioContext ||
        (window as any).webkitAudioContext)();
    }
    return context;
  };

  const playSynth = (opts?: { volume?: number }) => {
    try {
      const ctx = ensureContext();
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(900, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);

      gain.gain.setValueAtTime(opts?.volume ?? 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);

      // small noise blip to add texture
      const bufferSize = 0.06 * ctx.sampleRate;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.2;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(
        opts?.volume ? opts.volume * 0.25 : 0.02,
        now
      );
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      noise.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.06);
    } catch (e) {
      // ignore
    }
  };

  const findAsset = async (name: SoundName): Promise<string | null> => {
    if (assetCache[name] !== undefined) return assetCache[name];
    if (checkedNames[name]) return assetCache[name] ?? null;

    checkedNames[name] = true;

    const candidates = defaultCandidates[name];

    for (const url of candidates) {
      try {
        const res = await fetch(url, { method: "HEAD" });
        if (res.ok) {
          assetCache[name] = url;
          return url;
        }
      } catch (e) {
        // ignore
      }
    }

    assetCache[name] = null;
    return null;
  };

  const playType = async (name: SoundName, opts?: { volume?: number }) => {
    try {
      const asset = await findAsset(name);
      if (asset) {
        const audio = new Audio(asset);
        audio.volume = opts?.volume ?? 0.12;
        await audio.play().catch(() => {
          playSynth(opts);
        });
      } else {
        playSynth(opts);
      }
    } catch (e) {
      playSynth(opts);
    }
  };

  // back-compat: play() == click
  const play = (opts?: { volume?: number }) => playType("click", opts);

  const setAsset = (
    nameOrUrl: SoundName | (string | null),
    url?: string | null
  ) => {
    // setAsset('click', '/audio/custom.wav') or setAsset('/audio/custom.wav') to override default click
    if (typeof nameOrUrl === "string" && url !== undefined) {
      const name = nameOrUrl as SoundName;
      assetCache[name] = url;
      checkedNames[name] = true;
    } else if (typeof nameOrUrl === "string") {
      // override default click asset
      assetCache["click"] = nameOrUrl as string;
      checkedNames["click"] = true;
    }
  };

  return { play, playType, setAsset };
};
