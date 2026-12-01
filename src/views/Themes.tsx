import { useState } from 'react';
import { usePlayer } from '../store';
import { THEMES, THEME_FAMILIES } from '../lib/themes';
import { Icon } from '../components/Icon';

export function Themes() {
  const { themeId, setTheme, setView } = usePlayer();
  const [fam, setFam] = useState('All');

  const list = fam === 'All' ? THEMES : THEMES.filter((t) => t.family === fam);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="title-xl text-2xl">Themes</h1>
          <p className="mt-1 text-[12.5px] text-muted">{THEMES.length} colour systems — UI aur 3D dono sync hote hain.</p>
        </div>
        <button className="btn text-[12px]" onClick={() => setView('settings')}>
          <Icon name="close" size={14} /> Close
        </button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {THEME_FAMILIES.map((f) => (
          <button
            key={f}
            onClick={() => setFam(f)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] ${
              fam === f ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:text-ink'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((t) => (
          <button
            key={t.id}
            onClick={() => setTheme(t.id)}
            className={`group overflow-hidden rounded-2xl border p-2.5 text-left transition-all ${
              themeId === t.id ? 'border-accent' : 'border-line hover:border-white/25'
            }`}
            style={{ background: t.panel }}
          >
            <div
              className="mb-2 h-14 w-full rounded-xl"
              style={{
                background: `radial-gradient(circle at 30% 25%, ${t.accent}, transparent 60%), linear-gradient(140deg, ${t.accent2}, ${t.surface})`,
              }}
            />
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[12px] font-medium" style={{ color: t.ink }}>
                {t.name}
              </span>
              {themeId === t.id && <Icon name="check" size={13} style={{ color: t.accent }} />}
            </div>
            <div className="text-[10px] uppercase tracking-wider" style={{ color: t.muted }}>
              {t.family}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
