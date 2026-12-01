import { useState } from 'react';
import { usePlayer } from '../store';
import { PRESETS, PRESET_TAGS } from '../lib/presets';
import { Icon } from '../components/Icon';

export function Presets() {
  const { presetId, setPreset, setView } = usePlayer();
  const [tag, setTag] = useState('All');

  const list = tag === 'All' ? PRESETS : PRESETS.filter((p) => p.tag === tag);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="title-xl text-2xl">Preset Vault</h1>
          <p className="mt-1 text-[12.5px] text-muted">{PRESETS.length} DSP presets — sab live Web Audio se banate hain.</p>
        </div>
        <button className="btn text-[12px]" onClick={() => setView('settings')}>
          <Icon name="close" size={14} /> Close
        </button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {PRESET_TAGS.map((t) => (
          <button
            key={t}
            onClick={() => setTag(t)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] capitalize ${
              tag === t ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <button
            key={p.id}
            onClick={() => setPreset(p.id)}
            className={`card flex items-center gap-3 p-3 text-left transition-colors ${
              presetId === p.id ? '!border-accent/70 bg-accent/5' : 'hover:border-white/20'
            }`}
          >
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-accent">
              <Icon name={p.orbit > 0 ? 'target' : p.wet > 0.3 ? 'cloudRain' : 'wave'} size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12.5px] font-medium">{p.name}</div>
              <div className="truncate text-[10.5px] text-muted">
                {p.tag} · low {p.low}dB · wet {Math.round(p.wet * 100)}% · {p.rate.toFixed(2)}×
              </div>
            </div>
            {presetId === p.id && <Icon name="check" size={15} className="text-accent" />}
          </button>
        ))}
      </div>
    </div>
  );
}
