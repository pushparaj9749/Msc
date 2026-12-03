import { useEffect, useMemo, useState } from 'react';
import { usePlayer, FEATURES } from '../store';
import { Icon } from '../components/Icon';
import { FONT_PAIRS } from '../lib/type';
import { Toggle } from '../components/Bits';
import { setAllModes, activeDeck } from '../lib/audio';
import { loadServers, saveServers, SUGGESTED_SERVERS } from '../lib/servers';
import { PermissionsCard } from '../components/PermissionGate';
import { purgeStreamCache, streamCacheInfo } from '../lib/stream';
import { tasteSummary } from '../lib/taste';

const CATS = ['Audio', 'Visual', 'Tools', 'Play'] as const;

export function Settings() {
  const { features, toggleFeature, setView, theme, preset, presetIntensity, volume, setVolume, playbackMode, setPlaybackMode, fontId, setFont, setSelfTest, showVideo, setShowVideo } = usePlayer();
  const [cat, setCat] = useState<(typeof CATS)[number] | 'All'>('All');
  const [mode, setMode] = useState<'studio' | 'safe'>(() => activeDeck().mode);
  const [servers, setServers] = useState<string[]>(() => loadServers());
  const [cacheMb, setCacheMb] = useState<number | null>(null);
  const [serverInput, setServerInput] = useState('');

  const addServer = (url: string) => {
    if (!url.trim()) return;
    const next = saveServers([...servers, url]);
    setServers(next);
    setServerInput('');
  };
  const dropServer = (url: string) => setServers(saveServers(servers.filter((u) => u !== url)));

  useEffect(() => {
    void streamCacheInfo().then((c) => setCacheMb(c ? Math.round((c.bytes / 1048576) * 10) / 10 : null));
  }, []);

  const list = useMemo(() => (cat === 'All' ? FEATURES : FEATURES.filter((f) => f.cat === cat)), [cat]);
  const [storageKb] = useState(() => {
    try {
      return Math.max(1, Math.round((localStorage.getItem('ankitwave-09d')?.length ?? 0) / 1024));
    } catch {
      return 0;
    }
  });
  const onCount = FEATURES.filter((f) => features[f.id]).length;

  return (
    <div className="space-y-5 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="title-xl text-2xl">Settings</h1>
          <p className="mt-1 text-[12.5px] text-muted">
            Sab kuch default off hai. Jo chahiye, wahi on karo — UI sirf utna hi dikhega.
          </p>
        </div>
        <span className="chip !border-accent/40 !text-accent">{onCount} features on</span>
      </div>

      {/* Something not playing? Find out which layer broke. */}
      <div className="card flex items-center gap-3 p-4">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent">
          <Icon name="target" size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold">Gaana nahi chal raha?</div>
          <div className="text-[11.5px] leading-snug text-muted">
            Self-test: beep, mirrors, direct stream, embed — sab alag-alag check.
          </div>
        </div>
        <button className="btn shrink-0 px-3 py-1.5 text-[12px]" onClick={() => setSelfTest(true)}>
          Chalao
        </button>
      </div>

      {/* Permissions — asked only for what screen-off playback needs */}
      <PermissionsCard />

      {/* Feature Lab */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <Icon name="sliders" size={17} className="text-accent" />
            <span className="text-[14px] font-semibold">Feature Lab</span>
            <span className="chip !py-0.5 !text-[9px]">{onCount}/{FEATURES.length} on</span>
          </div>
          <div className="no-scrollbar flex gap-1 overflow-x-auto">
            {(['All', ...CATS] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] ${
                  cat === c ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-line/60">
          {list.map((f) => (
            <div key={f.id} className="flex items-center gap-3 px-4 py-3">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-accent">
                <Icon name={f.icon} size={17} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[13px] font-medium">
                  {f.name}
                  {f.hot && <span className="rounded bg-accent/15 px-1.5 py-[1px] text-[9px] text-accent">HOT</span>}
                </div>
                <div className="text-[11.5px] leading-relaxed text-muted">{f.desc}</div>
              </div>
              <Toggle on={!!features[f.id]} onChange={() => toggleFeature(f.id)} />
            </div>
          ))}
        </div>
      </div>

      {/* Appearance */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button className="card flex items-center gap-3 p-4 text-left transition-colors hover:border-accent/50" onClick={() => setView('themes')}>
          <div
            className="h-10 w-10 shrink-0 rounded-xl"
            style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})` }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold">Theme</div>
            <div className="truncate text-[11.5px] text-muted">{theme.name} · {theme.family}</div>
          </div>
          <Icon name="chevronRight" size={16} className="text-muted" />
        </button>

        <button className="card flex items-center gap-3 p-4 text-left transition-colors hover:border-accent/50" onClick={() => setView('presets')}>
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 text-accent">
            <Icon name="wave" size={19} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold">Audio preset</div>
            <div className="truncate text-[11.5px] text-muted">
              {preset.name} · strength {Math.round(presetIntensity * 100)}%
            </div>
          </div>
          <Icon name="chevronRight" size={16} className="text-muted" />
        </button>

      <div className="card p-4">
        <div className="flex items-center gap-2">
          <Icon name="text" size={16} className="text-accent" />
          <div className="text-[13px] font-semibold">Typography</div>
          <span className="ml-auto text-[10.5px] text-muted">{FONT_PAIRS.find((f) => f.id === fontId)?.note}</span>
        </div>
        <div className="no-scrollbar -mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1">
          {FONT_PAIRS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFont(f.id)}
              className={`shrink-0 rounded-xl border px-3 py-2 text-left transition-colors ${
                fontId === f.id ? 'border-accent bg-accent/10' : 'border-line hover:border-white/25'
              }`}
            >
              <div
                className={`text-[15px] leading-none ${fontId === f.id ? 'text-accent' : ''}`}
                style={{ fontFamily: `'${f.display}', sans-serif` }}
              >
                Aa
              </div>
              <div className="mt-1 text-[9.5px] text-muted">{f.name}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-2">
          <Icon name="cloudRain" size={16} className="text-accent" />
          <div className="text-[13px] font-semibold">Stream servers</div>
          <span className="ml-auto text-[10.5px] text-muted">{servers.length}/8</span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-muted">
          Apna Piped / Invidious instance daalo. Direct stream milne ka chance badhta hai —
          usse <b className="text-ink">presets aur screen-off playback dono chalu</b> rehte hain.
        </p>

        <div className="mt-2 flex gap-1.5">
          <input
            value={serverInput}
            onChange={(e) => setServerInput(e.target.value)}
            placeholder="https://pipedapi.example.com"
            className="input flex-1 text-[12px]"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button className="btn px-3" onClick={() => addServer(serverInput)}>
            <Icon name="plus" size={14} />
          </button>
        </div>

        {servers.length > 0 && (
          <div className="mt-2 space-y-1">
            {servers.map((u) => (
              <div key={u} className="flex items-center gap-2 rounded-lg border border-line/70 px-2 py-1.5">
                <span className="min-w-0 flex-1 truncate text-[11px]">{u}</span>
                <button onClick={() => dropServer(u)} className="text-muted hover:text-ink">
                  <Icon name="close" size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1">
          {SUGGESTED_SERVERS.filter((u) => !servers.includes(u)).map((u) => (
            <button
              key={u}
              onClick={() => addServer(u)}
              className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[10.5px] text-muted hover:text-ink"
            >
              + {u.replace('https://', '')}
            </button>
          ))}
        </div>
      </div>
      </div>

      {/* playback */}
      <div className="card divide-y divide-line/60">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Volume</div>
            <div className="text-[11.5px] text-muted">Headphone-friendly default 80%</div>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-36"
          />
        </div>

        <div className="px-4 py-3">
          <div className="text-[13px] font-medium">Playback mode</div>
          <div className="text-[11.5px] leading-relaxed text-muted">
            <b className="text-ink">Auto</b> = pehle direct stream (DSP on), fail ho to YouTube embed.
            <b className="text-ink"> Embed</b> = hamesha YouTube player (DSP off, hamesha chalta hai).
          </div>
          <div className="mt-2 flex gap-1.5">
            {([
              ['auto', 'Auto'],
              ['direct', 'Direct DSP'],
              ['embed', 'Embed'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setPlaybackMode(id)}
                className={`flex-1 rounded-lg border px-3 py-1.5 text-[12px] transition-colors ${
                  playbackMode === id
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-line text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Video dikhao (embed mode)</div>
            <div className="text-[11.5px] leading-relaxed text-muted">
              Off = sirf aawaz + hamara visualizer. On = YouTube ka video card upar.
              Aawaz dono me same chalti hai.
            </div>
          </div>
          <Toggle on={showVideo} onChange={setShowVideo} />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Studio engine</div>
            <div className="text-[11.5px] text-muted">
              Web Audio DSP. Agar kisi stream pe aawaz na aaye to Safe mode try karo.
            </div>
          </div>
          <Toggle
            on={mode === 'studio'}
            onChange={(v) => {
              const m = v ? 'studio' : 'safe';
              setMode(m);
              setAllModes(m);
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Stream cache</div>
            <div className="text-[11.5px] text-muted">
              {cacheMb === null
                ? 'Sirf APK me — mirror fail hone par gaana yahan save hota hai'
                : `${cacheMb} MB · mirror fail ho to yahan se offline chalta hai`}
            </div>
          </div>
          <button
            className="btn px-3 py-1.5 text-[12px]"
            onClick={async () => {
              await purgeStreamCache();
              setCacheMb(0);
            }}
          >
            Clear
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Taste model</div>
            <div className="text-[11.5px] text-muted">
              {(() => {
                const t = tasteSummary();
                return `${t.plays} plays · ${t.artists} artists · top: ${t.top} · sab phone me`;
              })()}
            </div>
          </div>
          <button
            className="btn px-3 py-1.5 text-[12px]"
            onClick={() => {
              if (confirm('Taste model reset? Suggestions phir se shuru se banenge.')) {
                localStorage.removeItem('aw-taste-v1');
                localStorage.removeItem('aw-reco-v2');
                location.reload();
              }
            }}
          >
            Reset
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Backup / Restore</div>
            <div className="text-[11.5px] text-muted">Settings, favourites, notes — JSON export</div>
          </div>
          <button className="btn px-3 py-1.5 text-[12px]" onClick={() => setView('library')}>
            Open
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[13px] font-medium">Local data</div>
            <div className="text-[11.5px] text-muted">{storageKb} KB on this device · nothing leaves it</div>
          </div>
          <button
            className="btn px-3 py-1.5 text-[12px] !border-red-400/40 !text-red-300"
            onClick={() => {
              if (confirm('Sab data (settings, favourites, notes) delete ho jayega. Pakka?')) {
                localStorage.removeItem('ankitwave-09d');
                location.reload();
              }
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* about */}
      <div className="card p-4">
        <div className="flex items-center gap-3">
          <img src="/icons/icon-192.png" alt="AnkitWave 09D" className="h-12 w-12 rounded-xl" />
          <div>
            <div className="text-[14px] font-semibold">AnkitWave 09D</div>
            <div className="text-[11.5px] text-muted">v0.7.2 · YouTube only · no database · ₹0</div>
          </div>
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
          Search + stream free public Piped / Invidious instances se aata hai. Koi account, koi API key,
          koi server nahi — sab kuch browser ke andar.
        </p>
      </div>
    </div>
  );
}
