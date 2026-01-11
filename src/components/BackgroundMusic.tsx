import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/button";

const BackgroundMusic = ({ src }: { src: string }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isMuted, setIsMuted] = useState(true);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.volume = 0.7; // Set a low volume
      audio.muted = isMuted;
    }
  }, [isMuted]);

  const toggleMute = () => {
    setIsMuted((prev) => !prev);
    const audio = audioRef.current;
    if (audio) {
      if (audio.paused) {
        audio.play().catch((e) => console.error("Audio play failed:", e));
      }
    }
  };

  // Don't render if no source
  if (!src) return null;

  return (
    <>
      <audio ref={audioRef} src={src} autoPlay loop playsInline />
      <div className="fixed bottom-4 right-4 z-50">
        <Button variant="ghost" size="icon" onClick={toggleMute}>
          {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </Button>
      </div>
    </>
  );
};

export default BackgroundMusic;
