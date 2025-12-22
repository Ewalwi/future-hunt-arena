import { motion } from "framer-motion";

interface RadarProps {
  targets?: { angle: number; distance: number; type: 'hunter' | 'prey' }[];
}

const Radar = ({ targets = [] }: RadarProps) => {
  return (
    <div className="relative w-64 h-64 mx-auto">
      {/* Radar background */}
      <div className="absolute inset-0 rounded-full bg-card/50 border-2 border-primary/30 overflow-hidden">
        {/* Concentric circles */}
        <div className="absolute inset-4 rounded-full border border-primary/20" />
        <div className="absolute inset-8 rounded-full border border-primary/20" />
        <div className="absolute inset-12 rounded-full border border-primary/20" />
        <div className="absolute inset-16 rounded-full border border-primary/20" />
        
        {/* Cross lines */}
        <div className="absolute top-1/2 left-0 right-0 h-px bg-primary/20" />
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-primary/20" />
        
        {/* Sweep effect */}
        <motion.div
          className="absolute top-1/2 left-1/2 w-1/2 h-1 origin-left"
          style={{
            background: 'linear-gradient(90deg, hsl(180 100% 50% / 0.8), transparent)',
          }}
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />
        
        {/* Sweep trail */}
        <motion.div
          className="absolute top-1/2 left-1/2 w-1/2 h-full origin-left -translate-y-1/2"
          style={{
            background: 'conic-gradient(from 0deg, hsl(180 100% 50% / 0.3), transparent 60deg)',
          }}
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />
        
        {/* Center point */}
        <div className="absolute top-1/2 left-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary pulse-glow" />
        
        {/* Targets */}
        {targets.map((target, index) => {
          const x = Math.cos((target.angle * Math.PI) / 180) * target.distance * 100;
          const y = Math.sin((target.angle * Math.PI) / 180) * target.distance * 100;
          return (
            <motion.div
              key={index}
              className={`absolute w-2 h-2 rounded-full ${
                target.type === 'hunter' ? 'bg-neon-red' : 'bg-neon-green'
              }`}
              style={{
                left: `calc(50% + ${x}px)`,
                top: `calc(50% + ${y}px)`,
                transform: 'translate(-50%, -50%)',
                boxShadow: target.type === 'hunter' 
                  ? '0 0 10px hsl(0 100% 55%)' 
                  : '0 0 10px hsl(150 100% 45%)',
              }}
              animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            />
          );
        })}
      </div>
      
      {/* Outer glow */}
      <div className="absolute inset-0 rounded-full neon-border" />
    </div>
  );
};

export default Radar;
