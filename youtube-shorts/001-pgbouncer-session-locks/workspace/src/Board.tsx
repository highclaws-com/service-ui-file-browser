import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT_MONO, FONT_SANS, PALETTE, TONES} from './theme';
import type {BackendState, BoardState, ClientId, ClientState, LockState, Pid, SqlState} from './timeline';

/** Frame at which `select(state)` last changed, so each element animates only when its own value changes. */
export const changedAt = <T,>(states: BoardState[], beats: {at: number}[], idx: number, fps: number, select: (s: BoardState) => T) => {
  const key = (s: BoardState) => JSON.stringify(select(s));
  for (let j = idx; j > 0; j--) {
    if (key(states[j]) !== key(states[j - 1])) return Math.round(beats[j].at * fps);
  }
  return -1000; // unchanged since scene start: fully settled, no entrance
};

const usePop = (from: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - from, fps, config: {damping: 18, stiffness: 160}});
  return {opacity: interpolate(p, [0, 1], [0.25, 1]), transform: `scale(${interpolate(p, [0, 1], [0.94, 1])})`};
};

const Caption: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div style={{fontFamily: FONT_MONO, fontSize: 34, fontWeight: 700, letterSpacing: 3, color: PALETTE.gray, marginBottom: 16}}>
    {children}
  </div>
);

const Panel: React.FC<{caption: string; children: React.ReactNode}> = ({caption, children}) => (
  <div
    style={{
      background: PALETTE.paper,
      border: `3px solid #EFD7B4`,
      borderRadius: 30,
      padding: '22px 28px 26px',
      boxShadow: '0 8px 24px rgba(158, 62, 24, 0.07)',
    }}
  >
    <Caption>{caption}</Caption>
    <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>{children}</div>
  </div>
);

const Pill: React.FC<{client: ClientState; from: number}> = ({client, from}) => {
  const frame = useCurrentFrame();
  const pop = usePop(from);
  const t = TONES[client.tone];
  const pulse = client.pulse ? 0.72 + 0.28 * Math.cos(((frame - from) / 30) * Math.PI * 1.4) : 1;
  return (
    <div
      style={{
        ...pop,
        opacity: pop.opacity * pulse,
        fontFamily: FONT_SANS,
        fontSize: 40,
        fontWeight: 600,
        color: t.fg,
        background: t.bg,
        border: `3px solid ${t.border}`,
        borderRadius: 999,
        padding: '6px 24px',
        whiteSpace: 'nowrap',
      }}
    >
      {client.status}
    </div>
  );
};

export const ClientsPanel: React.FC<{state: BoardState; since: (id: ClientId) => number}> = ({state, since}) => (
  <Panel caption="CLIENTS">
    {(['A', 'B', 'C'] as ClientId[]).map((id) => {
      const c = state.clients[id];
      const dim = c.tone === 'idle';
      return (
        <div
          key={id}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 68,
            padding: '0 12px 0 22px',
            borderRadius: 20,
            border: `6px solid ${c.focus ? PALETTE.red : 'transparent'}`,
            background: dim ? 'transparent' : PALETTE.cream,
          }}
        >
          <div style={{fontFamily: FONT_MONO, fontSize: 44, fontWeight: 700, color: PALETTE.ink, opacity: dim ? 0.45 : 1}}>
            APP {id}
          </div>
          <Pill client={c} from={since(id)} />
        </div>
      );
    })}
  </Panel>
);

export const DownArrow: React.FC = () => (
  <div style={{display: 'flex', justifyContent: 'center'}}>
    <svg width="60" height="54" viewBox="0 0 60 54">
      <rect x="25" y="0" width="10" height="30" rx="4" fill={PALETTE.primaryOrange} />
      <path d="M8 26 L30 52 L52 26 Z" fill={PALETTE.primaryOrange} />
    </svg>
  </div>
);

export const PgBouncerBar: React.FC = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      background: PALETTE.ink,
      borderRadius: 26,
      padding: '24px 34px',
    }}
  >
    <div style={{fontFamily: FONT_SANS, fontSize: 50, fontWeight: 800, color: PALETTE.cream}}>PgBouncer</div>
    <div style={{fontFamily: FONT_MONO, fontSize: 38, color: PALETTE.tangerine}}>pool_mode = transaction</div>
  </div>
);

const LockChip: React.FC<{lock: NonNullable<LockState>}> = ({lock}) => {
  const waiting = !lock.granted;
  const chip = (
    <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 38,
          fontWeight: 700,
          color: waiting ? PALETTE.red : '#FFFFFF',
          background: waiting ? '#FFF0EC' : lock.kind === 'xact' ? PALETTE.teal : PALETTE.rust,
          border: `3px ${waiting ? 'dashed' : 'solid'} ${waiting ? PALETTE.red : 'transparent'}`,
          borderRadius: 16,
          padding: '6px 18px',
          whiteSpace: 'nowrap',
        }}
      >
        {waiting ? '⏳ advisory 123 · waiting' : '🔒 advisory 123 · granted'}
      </div>
      {!waiting && (
        <div
          style={{
            fontFamily: FONT_MONO,
            fontSize: 34,
            fontWeight: 700,
            letterSpacing: 2,
            color: lock.kind === 'xact' ? PALETTE.teal : PALETTE.rust,
          }}
        >
          {lock.kind === 'xact' ? 'XACT' : 'SESSION'}
        </div>
      )}
    </div>
  );
  if (lock.kind !== 'xact') return chip;
  return (
    <div style={{position: 'relative', border: `4px dashed ${PALETTE.teal}`, borderRadius: 22, padding: '22px 16px 12px'}}>
      <div
        style={{
          position: 'absolute',
          top: -22,
          left: 20,
          background: PALETTE.paper,
          padding: '0 10px',
          fontFamily: FONT_MONO,
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: 3,
          color: PALETTE.teal,
        }}
      >
        TRANSACTION
      </div>
      {chip}
    </div>
  );
};

const LockSlot: React.FC<{lock: LockState; prev: LockState; from: number; clean?: boolean}> = ({lock, prev, from, clean}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const pop = usePop(from);
  const since = frame - from;
  const label = (text: string, color: string) => (
    <div style={{fontFamily: FONT_MONO, fontSize: 38, color, ...(from > 0 ? pop : {})}}>{text}</div>
  );
  if (lock) {
    return <div style={pop}>{<LockChip lock={lock} />}</div>;
  }
  // A lock that just disappeared dissolves in place before the empty state appears.
  if (prev && since >= 0 && since < 14) {
    const p = spring({frame: since, fps, config: {damping: 200}, durationInFrames: 14});
    return (
      <div style={{opacity: 1 - p, transform: `scale(${1 - 0.25 * p})`, filter: `blur(${6 * p}px)`, transformOrigin: 'left center'}}>
        <LockChip lock={prev} />
      </div>
    );
  }
  return clean ? label('pg_locks: none ✅', PALETTE.teal) : label('pg_locks: —', '#B3A08F');
};

const BackendCard: React.FC<{pid: Pid; b: BackendState; prevLock: LockState; clientFrom: number; lockFrom: number}> = ({
  pid,
  b,
  prevLock,
  clientFrom,
  lockFrom,
}) => {
  const clientPop = usePop(clientFrom);
  const tone = TONES[b.clientTone ?? 'idle'];
  const border = b.focus === 'red' ? PALETTE.red : b.focus === 'teal' ? PALETTE.teal : '#F1E2CB';
  return (
    <div
      style={{
        background: PALETTE.cream,
        borderRadius: 22,
        border: `6px solid ${border}`,
        boxSizing: 'border-box',
        padding: '16px 24px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        height: 206,
        justifyContent: 'center',
      }}
    >
      <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}>
        <div style={{fontFamily: FONT_MONO, fontSize: 46, fontWeight: 700, color: PALETTE.ink}}>pid {pid}</div>
        <div
          style={{
            ...clientPop,
            fontFamily: FONT_MONO,
            fontSize: 38,
            fontWeight: b.client ? 700 : 400,
            color: b.client ? (b.clientTone === 'bad' ? PALETTE.red : tone.fg) : '#B3A08F',
          }}
        >
          client = {b.client ?? '— (pool)'}
        </div>
      </div>
      <LockSlot lock={b.lock} prev={prevLock} from={lockFrom} clean={b.clean} />
    </div>
  );
};

export const PostgresPanel: React.FC<{
  state: BoardState;
  prevLocks: Record<Pid, LockState>;
  since: (pid: Pid, field: 'client' | 'lock') => number;
}> = ({state, prevLocks, since}) => (
  <Panel caption="POSTGRES BACKENDS">
    {(['101', '102'] as Pid[]).map((pid) => (
      <BackendCard
        key={pid}
        pid={pid}
        b={state.backends[pid]}
        prevLock={prevLocks[pid]}
        clientFrom={since(pid, 'client')}
        lockFrom={since(pid, 'lock')}
      />
    ))}
  </Panel>
);

const RESULT_COLOR = {plain: PALETTE.termText, warn: PALETTE.tangerine, ok: PALETTE.termOk, comment: '#A8998B'};

export const SqlWindow: React.FC<{sql: SqlState; resultsFrom: number}> = ({sql, resultsFrom}) => {
  const pop = usePop(resultsFrom);
  return (
    <div style={{borderRadius: 24, overflow: 'hidden', boxShadow: '0 10px 28px rgba(45, 36, 31, 0.18)'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 12, background: '#3B302A', padding: '16px 24px'}}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => (
          <div key={c} style={{width: 20, height: 20, borderRadius: 10, background: c}} />
        ))}
        <div style={{fontFamily: FONT_MONO, fontSize: 30, color: PALETTE.peach, marginLeft: 16}}>psql · {sql.label}</div>
      </div>
      <div
        style={{
          background: PALETTE.term,
          padding: '20px 0',
          height: 306,
          boxSizing: 'border-box',
          fontFamily: FONT_MONO,
          fontSize: 38,
          lineHeight: 1.4,
          whiteSpace: 'pre-wrap',
          textAlign: 'left',
        }}
      >
        {sql.lines.map((line, i) => {
          const isActive = i === sql.active;
          const done = i < sql.active;
          return (
            <div
              key={i}
              style={{
                padding: '2px 28px 2px 22px',
                borderLeft: `8px solid ${isActive ? PALETTE.primaryOrange : 'transparent'}`,
                background: isActive ? 'rgba(242, 106, 33, 0.22)' : 'transparent',
                color: line.startsWith('--') ? '#A8998B' : PALETTE.termText,
                opacity: isActive || done ? 1 : 0.35,
              }}
            >
              {line}
            </div>
          );
        })}
        <div style={{...pop, padding: '6px 30px 0'}}>
          {sql.results.map((r, i) => (
            <div key={i} style={{color: RESULT_COLOR[r.tone]}}>
              {r.text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
