import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { usePlayer } from '../store';

/**
 * Opening sequence — animates the *PNG* mark (no vector redraw).
 * Ends on the audio-unlock tap: one gesture unlocks the whole session.
 */
export function Splash({ onDone }: { onDone: () => void }) {
  const { unlock } = usePlayer();
  const [phase, setPhase] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 200);
    const t2 = setTimeout(() => setPhase(2), 1400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const enter = async () => {
    await unlock();
    setLeaving(true);
    setTimeout(onDone, 520);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0A0B0E]"
      animate={leaving ? { opacity: 0, scale: 1.04 } : { opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeInOut' }}
    >
      {/* glow ring */}
      <motion.div
        className="absolute h-[320px] w-[320px] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(0,229,255,.35), transparent 65%)',
          filter: 'blur(24px)',
        }}
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: [0, 0.9, 0.55], scale: [0.6, 1.25, 1] }}
        transition={{ duration: 2.2, ease: 'easeOut' }}
      />

      {/* mark */}
      <motion.img
        src="/mark-transparent.png"
        alt="AnkitWave 09D"
        draggable={false}
        className="relative z-10 w-[190px] select-none drop-shadow-[0_24px_60px_rgba(0,229,255,.28)]"
        initial={{ opacity: 0, scale: 0.92, filter: 'blur(10px)' }}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      />

      {/* light sweep */}
      <motion.div
        className="pointer-events-none absolute z-20 h-[220px] w-[220px] overflow-hidden"
        style={{ mixBlendMode: 'overlay' }}
      >
        <motion.div
          className="h-full w-[60px]"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.85), transparent)',
            transform: 'skewX(-18deg)',
          }}
          initial={{ x: -160 }}
          animate={{ x: 220 }}
          transition={{ delay: 0.9, duration: 1.1, ease: 'easeInOut' }}
        />
      </motion.div>

      {/* wordmark */}
      <motion.div
        className="relative z-10 mt-6 text-center"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: phase >= 1 ? 1 : 0, y: phase >= 1 ? 0 : 10 }}
        transition={{ duration: 0.7 }}
      >
        <div className="font-display text-[26px] font-extrabold tracking-[0.22em] text-white">
          ANKITWAVE
        </div>
        <div className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.42em] text-[#00E5FF]">
          09D Spatial Audio
        </div>
      </motion.div>

      {/* unlock */}
      <motion.div
        className="relative z-10 mt-14 h-12"
        initial={{ opacity: 0 }}
        animate={{ opacity: phase >= 2 ? 1 : 0 }}
        transition={{ duration: 0.4 }}
      >
        <button
          onClick={() => void enter()}
          className="group relative overflow-hidden rounded-full border border-[#00E5FF]/40 px-7 py-3 text-[12.5px] font-semibold tracking-wide text-[#00E5FF] transition-all hover:bg-[#00E5FF]/10"
          style={{ boxShadow: '0 0 40px -10px rgba(0,229,255,.55)' }}
        >
          <span className="relative z-10">▶  Tap to start</span>
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
        </button>
        <p className="mt-3 text-center text-[10.5px] text-white/35">
          One tap unlocks audio for this session
        </p>
      </motion.div>
    </motion.div>
  );
}
