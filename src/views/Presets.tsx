import { useMemo, useState } from 'react';
import { usePlayer } from '../store';
import { PRESETS, PRESET_TAGS, TAG_LABELS, type PresetTag } from '../lib/presets';
import { PresetCard, PresetHero, TunePanel } from '../components/PresetUI';
import { Icon } from '../components/Icon';
import { tap } from '../lib/native';

export function Presets() {
  const { presetId, setPreset, setView, current } = usePlayer();
  const [tag, setTag] = useState<'all' | PresetTag>('all');
  const [q, setQ] = useState('');
  const [tune, setTune] = useState(false);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of PRESETS) m.set(p.tag, (m.get(p.tag) ?? 0) + 1);
    return m;
  }, []);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return PRESETS.filter((p) => {
      if (tag !== 'all' && p.tag !== tag) return false;
      if (!needle) return true;
      return (
        p.name.toLowerCase().includes(needle) ||
        p.blurb.toLowerCase().includes(needle) ||
        TAG_LABELS[p.tag].toLowerCase().includes(needle)
      );
    });
  }, [tag, q]);

  return (
    <div className="space-y-3 pb-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="title-xl text-2xl">Sound Lab</h1>
          <p className="mt-1 text-[12px] text-muted">
            {PRESETS.length} hand-tuned presets · live Web Audio · koi download nahi
          </p>
        </div>
        <button className="btn text-[12px]" onClick={() => setView(current ? 'player' : 'settings')}>
          <Icon name="close" size={14} /> Close
        </button>
      </div>

      <PresetHero />

      <button
        onClick={() => setTune((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-line/70 bg-panel/40 px-3 py-2.5 text-left"
      >
        <span className="flex items-center gap-2 text-[12.5px]">
          <Icon name="sliders" size={15} className="text-accent" />
          Fine-tune is preset ko apna banao
        </span>
        <Icon name={tune ? 'chevronDown' : 'chevronRight'} size={15} className="text-muted" />
      </button>
      {tune && (
        <div className="rounded-2xl border border-line/70 bg-panel/40 p-3">
          <TunePanel />
        </div>
      )}

      <div className="relative">
        <Icon name="search" size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Preset dhundo — 8d, slowed, bass, cathedral…"
          className="input pl-9 text-[13px]"
        />
      </div>

      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        <Chip label="All" count={PRESETS.length} on={tag === 'all'} onClick={() => setTag('all')} />
        {PRESET_TAGS.map((t) => (
          <Chip
            key={t}
            label={TAG_LABELS[t]}
            count={counts.get(t) ?? 0}
            on={tag === t}
            onClick={() => setTag(t)}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {list.map((p) => (
          <PresetCard
            key={p.id}
            preset={p}
            active={presetId === p.id}
            onPick={() => {
              tap();
              setPreset(p.id);
            }}
          />
        ))}
      </div>

      {!list.length && (
        <div className="rounded-xl border border-dashed border-line p-6 text-center text-[12px] text-muted">
          Kuch nahi mila — doosra naam try karo.
        </div>
      )}
    </div>
  );
}

function Chip({
  label,
  count,
  on,
  onClick,
}: {
  label: string;
  count: number;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] transition-colors ${
        on ? 'border-accent bg-accent/12 text-accent' : 'border-line text-muted hover:text-ink'
      }`}
    >
      {label}
      <span className="ml-1 text-[9.5px] opacity-60">{count}</span>
    </button>
  );
}
