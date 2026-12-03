import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { usePlayer } from '../store';
import { playTestTone, reportText, runSelfTest, saveWorkingMirrors, type Report } from '../lib/diag';

/**
 * Self-test overlay: "gaana kyun nahi chal raha" ka jawab, screenshot ke saath.
 * Runs every layer separately so we never have to guess again.
 */

function Row({
  label,
  state,
  detail,
}: {
  label: string;
  state: 'ok' | 'bad' | 'wait' | 'idle';
  detail: string;
}) {
  const color =
    state === 'ok' ? '#4ade80' : state === 'bad' ? '#f87171' : state === 'wait' ? 'var(--accent)' : 'var(--muted)';
  return (
    <div className="flex items-start gap-2.5 border-b border-line/50 py-2 last:border-0">
      <span className="mt-1 grid h-4 w-4 shrink-0 place-items-center">
        {state === 'wait' ? (
          <Icon name="spinner" size={13} className="animate-spin" style={{ color }} />
        ) : (
          <span className="h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-medium">{label}</div>
        <div className="break-words text-[11px] leading-snug text-muted">{detail}</div>
      </div>
    </div>
  );
}

export function SelfTest() {
  const { selfTest, setSelfTest } = usePlayer();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [tone, setTone] = useState<'idle' | 'played' | 'heard' | 'silent'>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState<number | null>(null);

  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const id = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(id);
  }, [busy]);

  if (!selfTest) return null;

  const run = async () => {
    setBusy(true);
    setReport(null);
    try {
      setReport(await runSelfTest());
    } finally {
      setBusy(false);
    }
  };

  const toneTest = async () => {
    const ok = await playTestTone();
    setTone(ok ? 'played' : 'silent');
  };

  const copy = async () => {
    if (!report) return;
    const text = reportText(report);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the report is on screen anyway */
    }
  };

  const verdict = (() => {
    if (!report) return null;
    if (report.audioCtx.startsWith('fail')) return { bad: true, text: 'Audio engine hi nahi bana — phone ka WebView audio block kar raha hai.' };
    if (!report.online) return { bad: true, text: 'Internet hi nahi mil raha — Wi-Fi/mobile data check karo.' };
    if (report.direct.ok) return { bad: false, text: 'Direct stream chal raha hai — gaana chalna chahiye. Phir bhi na chale to neeche embed row dekho.' };
    if (report.embed.ok) return { bad: false, text: 'Direct stream nahi mila, par YouTube embed load hua — gaana embed mode me chalega (DSP off).' };
    return { bad: true, text: 'Na direct stream, na YouTube embed — mirror aur network dono band hain. Stream servers change karo.' };
  })();

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-base/95 backdrop-blur-xl">
      <div className="flex items-center gap-2 border-b border-line/70 px-4 py-3">
        <Icon name="target" size={18} className="text-accent" />
        <div className="flex-1">
          <div className="text-[14px] font-semibold">Self-test</div>
          <div className="text-[10.5px] text-muted">Har layer alag check hoti hai — kahan atka, yahan dikhega</div>
        </div>
        <button className="btn-ghost" onClick={() => setSelfTest(false)} aria-label="Close">
          <Icon name="close" size={16} />
        </button>
      </div>

      <div className="no-scrollbar flex-1 overflow-y-auto px-4 py-3">
        {/* tone */}
        <div className="card p-3.5">
          <div className="flex items-center gap-2">
            <Icon name="volume" size={16} className="text-accent" />
            <div className="text-[12.5px] font-semibold">1 · Phone se aawaz aa rahi hai?</div>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-muted">
            Ye chhota beep seedha app ke audio engine se bajta hai — koi internet nahi chahiye.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button className="btn-accent px-3 py-1.5 text-[11.5px]" onClick={() => void toneTest()}>
              <Icon name="play" size={13} /> Beep bajao
            </button>
            {tone === 'played' && (
              <>
                <button className="btn px-2.5 py-1.5 text-[11px]" onClick={() => setTone('heard')}>
                  Aawaz aayi ✓
                </button>
                <button className="btn px-2.5 py-1.5 text-[11px]" onClick={() => setTone('silent')}>
                  Kuch nahi suna
                </button>
              </>
            )}
          </div>
          {tone === 'heard' && (
            <p className="mt-2 text-[11px] leading-snug" style={{ color: '#4ade80' }}>
              Audio engine theek hai — problem streams me hai, phone me nahi. Neeche test chalao.
            </p>
          )}
          {tone === 'silent' && (
            <p className="mt-2 text-[11px] leading-snug" style={{ color: '#fca5a5' }}>
              Beep nahi suni? Media volume, silent mode, aur “Do not disturb” check karo. Earbuds hata ke
              speaker pe bhi try karo.
            </p>
          )}
        </div>

        {/* run */}
        <div className="mt-3 flex items-center gap-2">
          <button className="btn-accent flex-1 justify-center py-2 text-[12.5px]" onClick={() => void run()} disabled={busy}>
            {busy ? <Icon name="spinner" size={14} className="animate-spin" /> : <Icon name="sparkles" size={14} />}
            {busy ? `Check ho raha hai… ${elapsed}s` : '2 · Poora test chalao'}
          </button>
          {report && (
            <button className="btn px-3 py-2 text-[12px]" onClick={() => void copy()}>
              <Icon name={copied ? 'check' : 'upload'} size={14} /> {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>

        {busy && !report && (
          <p className="mt-2 text-[10.5px] leading-snug text-muted">
            Mirrors, direct stream aur YouTube embed — teeno parallel me check ho rahe hain. 20–30 second lag sakte hain.
          </p>
        )}

        {verdict && (
          <div
            className="mt-3 rounded-xl border p-3 text-[11.5px] leading-snug"
            style={{
              borderColor: verdict.bad ? 'rgba(248,113,113,.45)' : 'rgba(74,222,128,.4)',
              background: verdict.bad ? 'rgba(248,113,113,.08)' : 'rgba(74,222,128,.07)',
              color: verdict.bad ? '#fca5a5' : '#86efac',
            }}
          >
            {verdict.text}
          </div>
        )}

        {report && (
          <div className="mt-3 card px-3.5 py-2">
            <Row
              label="Internet"
              state={report.online ? 'ok' : 'bad'}
              detail={report.online ? 'YouTube tak pahunch raha hai' : 'network nahi mila'}
            />
            <Row
              label="Audio engine"
              state={report.audioCtx.startsWith('fail') ? 'bad' : 'ok'}
              detail={`${report.audioCtx}${report.decode ? '' : ' · decode fail'}`}
            />
            <Row
              label="Native stream (no mirror)"
              state={!report.nativeStream.available ? 'idle' : report.nativeStream.ok ? 'ok' : 'bad'}
              detail={
                !report.nativeStream.available
                  ? 'sirf Android APK me — browser me nahi'
                  : `${report.nativeStream.ok ? 'InnerTube OK' : 'fail'} · ${report.nativeStream.ms}ms · ${report.nativeStream.detail}`
              }
            />
            <Row
              label="Native search (no mirror)"
              state={!report.nativeSearch.available ? 'idle' : report.nativeSearch.ok ? 'ok' : 'bad'}
              detail={
                !report.nativeSearch.available
                  ? 'sirf Android APK me'
                  : `${report.nativeSearch.ok ? 'YouTube search OK' : 'fail'} · ${report.nativeSearch.ms}ms · ${report.nativeSearch.detail}`
              }
            />
            <Row
              label="Cobalt tunnel (DSP path)"
              state={report.cobalt.ok ? 'ok' : 'bad'}
              detail={`${report.cobalt.ok ? 'stream mil gaya' : 'nahi mila'} · ${report.cobalt.ms}ms · ${report.cobalt.detail}`}
            />
            <Row
              label="Direct stream (DSP)"
              state={report.direct.ok ? 'ok' : 'bad'}
              detail={`${report.direct.ok ? 'mil gaya' : 'nahi mila'} · ${report.direct.ms}ms · ${report.direct.detail}`}
            />
            <Row
              label="YouTube embed"
              state={report.embed.ok ? 'ok' : 'bad'}
              detail={`${report.embed.ok ? 'load hua' : 'load nahi hua'} · ${report.embed.ms}ms · ${report.embed.detail}`}
            />
            <Row
              label="Embed actually plays"
              state={report.embedPlay.rolling ? 'ok' : 'bad'}
              detail={report.embedPlay.detail}
            />
            {report.cache && (
              <Row
                label="Track cache"
                state={report.cache.files > 0 ? 'ok' : 'idle'}
                detail={`${report.cache.files} files · ${Math.round(report.cache.bytes / 1048576)} MB (offline replay ke liye)`}
              />
            )}
            {report.perms && report.perms.native && (
              <Row
                label="Permissions"
                state={report.perms.notifications === 'granted' && report.perms.battery === 'granted' ? 'ok' : 'bad'}
                detail={`notifications ${report.perms.notifications} · battery ${report.perms.battery}`}
              />
            )}
          </div>
        )}

        {report && (
          <div className="mt-3 card p-3.5">
            <div className="flex items-center gap-2">
              <Icon name="cloudRain" size={15} className="text-accent" />
              <div className="text-[12.5px] font-semibold">Mirrors ({report.mirrors.filter((m) => m.ok).length}/{report.mirrors.length} ok)</div>
            </div>
            <div className="mt-1">
              {report.mirrors.map((m) => (
                <Row
                  key={m.name}
                  label={`${m.name} ${m.kind === 'custom' ? '· custom' : ''}`}
                  state={m.ok ? 'ok' : 'bad'}
                  detail={`${m.ms}ms · ${m.detail}`}
                />
              ))}
            </div>
            <button
              className="btn mt-2 w-full justify-center py-1.5 text-[11.5px]"
              disabled={!report.mirrors.some((m) => m.ok)}
              onClick={() => setAdded(saveWorkingMirrors(report.mirrors).length)}
            >
              <Icon name={added !== null ? 'check' : 'plus'} size={13} />
              {added !== null
                ? `Add ho gaye — ab ${added} server list me`
                : 'Jo mirror chal rahe hain, unhe list me daalo'}
            </button>
            <p className="mt-2 text-[10.5px] leading-snug text-muted">
              Yeh list <b className="text-ink">Settings → Stream servers</b> me save hoti hai aur sabse pehle try hoti hai.
            </p>
          </div>
        )}

        {report && (
          <pre className="mt-3 max-h-64 overflow-auto rounded-xl border border-line/70 bg-black/40 p-3 text-[10px] leading-relaxed text-muted">
            {reportText(report)}
          </pre>
        )}

        <p className="mt-3 pb-4 text-[10px] leading-snug text-muted/70">
          Report copy karke bhej dena — usse pata chal jaayega ki mirror band hai ya phone ka audio.
        </p>
      </div>
    </div>
  );
}
