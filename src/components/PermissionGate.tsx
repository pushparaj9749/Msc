import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import {
  askBattery,
  askNotifications,
  needsAttention,
  openAppSettings,
  openBatterySettings,
  openNotificationSettings,
  permLabel,
  usePerms,
  type PermState,
  type PermStatus,
} from '../lib/perms';

/**
 * Explain, then ask. Android shows a bare system dialog with no context, so we
 * show *why* first — and only for the two permissions playback truly needs.
 */

const WHY = {
  notifications:
    'Screen band hone ke baad bhi gaana chalta rahe, aur lock-screen / notification me play-pause aaye. Android 13+ me iske bina media notification chhup jaata hai.',
  battery:
    'Phone app ko background me sula na de. Doze aur MIUI/Realme ke task-killer bina iske gaana band kar dete hain.',
};

function batteryWhy(state: PermState): string {
  if (state === 'blocked') {
    return `${WHY.battery} Phone ne ise “Restricted” kar diya hai — App info → Battery → Unrestricted.`;
  }
  return WHY.battery;
}

function batteryFix(state: PermState) {
  return state === 'blocked' ? openAppSettings : openBatterySettings;
}

function StatePill({ state }: { state: PermState }) {
  const ok = state === 'granted';
  const bad = state === 'blocked';
  return (
    <span
      className="shrink-0 rounded-full border px-2 py-[2px] text-[9.5px] font-medium"
      style={{
        borderColor: ok ? 'var(--accent)' : bad ? 'rgba(248,113,113,.5)' : 'rgba(255,255,255,.16)',
        color: ok ? 'var(--accent)' : bad ? '#fca5a5' : 'var(--muted)',
      }}
    >
      {ok ? '✓ ' : ''}
      {permLabel(state)}
    </span>
  );
}

function PermRow({
  icon,
  title,
  desc,
  state,
  onAsk,
  onSettings,
  busy,
}: {
  icon: string;
  title: string;
  desc: string;
  state: PermState;
  onAsk: () => void;
  onSettings: () => void;
  busy?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line/70 bg-white/[0.03] p-3">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/12 text-accent">
        <Icon name={icon} size={17} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <div className="text-[13px] font-semibold">{title}</div>
          <StatePill state={state} />
        </div>
        <p className="mt-1 text-[11.5px] leading-snug text-muted">{desc}</p>
        {state !== 'granted' && (
          <button
            className="btn mt-2 px-3 py-1.5 text-[11.5px]"
            onClick={state === 'blocked' ? onSettings : onAsk}
            disabled={busy}
          >
            {busy ? <Icon name="spinner" size={13} className="animate-spin" /> : <Icon name="check" size={13} />}
            {state === 'blocked' ? 'Phone settings kholo' : 'Allow karo'}
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── launch sheet ───────────────────────── */

export function PermissionSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const perms = usePerms();
  const [busy, setBusy] = useState<'notifications' | 'battery' | 'both' | null>(null);

  // Close by itself once both are green.
  useEffect(() => {
    if (open && perms && perms.native && !needsAttention(perms) && !busy) {
      const id = setTimeout(onClose, 500);
      return () => clearTimeout(id);
    }
  }, [open, perms, busy, onClose]);

  if (!open) return null;

  const state = (k: 'notifications' | 'battery'): PermState => perms?.[k] ?? 'unsupported';

  const askOne = async (k: 'notifications' | 'battery') => {
    setBusy(k);
    try {
      if (k === 'notifications') await askNotifications();
      else await askBattery();
    } finally {
      setBusy(null);
    }
  };

  const askBoth = async () => {
    setBusy('both');
    try {
      if (state('notifications') !== 'granted') await askNotifications();
      if (state('battery') !== 'granted') await askBattery();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 px-3 pb-3 backdrop-blur-sm sm:items-center sm:pb-0">
      <div
        className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-line bg-panel shadow-soft"
        style={{ animation: 'sheet-in .26s cubic-bezier(.2,.9,.2,1)' }}
      >
        <div className="flex items-start gap-3 border-b border-line/70 px-4 py-3.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
            <Icon name="shield" size={19} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold">2 permission chahiye</div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
              Sirf screen-off playback ke liye. Iske bina app band hote hi gaana ruk sakta hai.
            </p>
          </div>
          <button className="btn-ghost shrink-0" onClick={onClose} aria-label="Close">
            <Icon name="close" size={15} />
          </button>
        </div>

        <div className="space-y-2 p-3">
          <PermRow
            icon="bell"
            title="Notifications"
            desc={WHY.notifications}
            state={state('notifications')}
            busy={busy === 'notifications' || busy === 'both'}
            onAsk={() => void askOne('notifications')}
            onSettings={() => void openNotificationSettings()}
          />
          <PermRow
            icon="battery"
            title="Battery — bina restriction"
            desc={batteryWhy(state('battery'))}
            state={state('battery')}
            busy={busy === 'battery' || busy === 'both'}
            onAsk={() => void askOne('battery')}
            onSettings={() => void batteryFix(state('battery'))()}
          />
        </div>

        <div className="flex items-center gap-2 border-t border-line/70 px-3 py-3">
          <button className="btn flex-1 justify-center py-2 text-[12px]" onClick={onClose}>
            Baad me
          </button>
          <button className="btn-accent flex-[2] justify-center py-2 text-[12.5px]" onClick={() => void askBoth()} disabled={busy === 'both'}>
            {busy === 'both' ? <Icon name="spinner" size={14} className="animate-spin" /> : <Icon name="check" size={14} />}
            Dono allow karo
          </button>
        </div>
        <p className="px-4 pb-3 text-[10px] leading-snug text-muted/70">
          Baaki koi permission nahi maangte — na storage, na mic, na location.
        </p>
      </div>
    </div>
  );
}

/* ───────────────────────── settings card ───────────────────────── */

export function PermissionsCard() {
  const perms = usePerms();
  const [busy, setBusy] = useState<'notifications' | 'battery' | null>(null);

  if (!perms || !perms.native) {
    return (
      <div className="card p-4">
        <div className="flex items-center gap-2">
          <Icon name="shield" size={16} className="text-accent" />
          <div className="text-[13px] font-semibold">Permissions</div>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-muted">
          Browser me koi Android permission nahi chahiye. Phone ke APK me yahan notifications aur
          battery ki status dikhegi.
        </p>
      </div>
    );
  }

  const state = (k: 'notifications' | 'battery'): PermState => (perms as PermStatus)[k];

  const ask = async (k: 'notifications' | 'battery') => {
    setBusy(k);
    try {
      if (k === 'notifications') await askNotifications();
      else await askBattery();
    } finally {
      setBusy(null);
    }
  };

  const ok = !needsAttention(perms);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line/70 px-4 py-3">
        <Icon name="shield" size={16} className="text-accent" />
        <div className="text-[13px] font-semibold">Permissions</div>
        <span
          className="ml-auto rounded-full border px-2 py-[2px] text-[9.5px]"
          style={{
            borderColor: ok ? 'var(--accent)' : 'rgba(248,113,113,.45)',
            color: ok ? 'var(--accent)' : '#fca5a5',
          }}
        >
          {ok ? 'sab theek' : 'dhyan do'}
        </span>
      </div>

      <div className="space-y-2 p-3">
        <PermRow
          icon="bell"
          title="Notifications"
          desc={WHY.notifications}
          state={state('notifications')}
          busy={busy === 'notifications'}
          onAsk={() => void ask('notifications')}
          onSettings={() => void openNotificationSettings()}
        />
        <PermRow
          icon="battery"
          title="Battery — bina restriction"
          desc={batteryWhy(state('battery'))}
          state={state('battery')}
          busy={busy === 'battery'}
          onAsk={() => void ask('battery')}
          onSettings={() => void batteryFix(state('battery'))()}
        />
      </div>

      <p className="border-t border-line/60 px-4 py-2.5 text-[10.5px] leading-snug text-muted/80">
        Xiaomi / Realme / Vivo: upar wale button ke baad phone settings me “Autostart” bhi on kar dena —
        warna app band hone par system use maar deta hai.
      </p>
    </div>
  );
}
