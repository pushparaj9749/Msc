import { useEffect, useRef, useState } from 'react';
import { activeStereo } from '../lib/audio';

/**
 * Live L / R meters. Two bars that must move in opposite directions while an
 * 8D preset is on — this is the visible proof that the panning is real, so a
 * "halka lag raha hai" no longer has to be a guessing game.
 */
export function StereoMeter({ height = 34 }: { height?: number }) {
  const [lv, setLv] = useState({ l: 0, r: 0 });
  const last = useRef(0);

  useEffect(() => {
    let raf = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last.current < 55) return;
      last.current = t;
      setLv(activeStereo());
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const bar = (v: number) => (
    <div className="relative w-[7px] overflow-hidden rounded-full bg-white/10" style={{ height }}>
      <div
        className="absolute bottom-0 left-0 w-full rounded-full bg-accent"
        style={{ height: `${Math.max(3, Math.min(100, v * 100))}%`, transition: 'height 60ms linear' }}
      />
    </div>
  );

  return (
    <div className="flex items-end gap-2">
      <div className="flex items-end gap-1">
        {bar(lv.l)}
        {bar(lv.r)}
      </div>
      <div className="flex flex-col justify-between" style={{ height }}>
        <span className="text-[8.5px] leading-none text-muted">L</span>
        <span className="text-[8.5px] leading-none text-muted">R</span>
      </div>
    </div>
  );
}
