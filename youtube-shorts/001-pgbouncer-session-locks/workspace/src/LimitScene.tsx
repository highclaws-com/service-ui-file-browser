import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Header, Page} from './Layout';
import {FONT_MONO, FONT_SANS, PALETTE} from './theme';

const useEnter = (atSec: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - Math.round(atSec * fps), fps, config: {damping: 20, stiffness: 150}});
  return {opacity: p, transform: `translateY(${interpolate(p, [0, 1], [30, 0])}px)`};
};

const Span: React.FC<{label: string; color: string; segments: number; delay: number}> = ({label, color, segments, delay}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - Math.round(delay * fps), fps, config: {damping: 200}, durationInFrames: 24});
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
      <div style={{fontFamily: FONT_MONO, fontSize: 36, fontWeight: 700, color}}>{label}</div>
      <div style={{position: 'relative', height: 28, borderRadius: 14, background: '#F3E6D2', overflow: 'hidden'}}>
        <div style={{height: 28, borderRadius: 14, background: color, width: `${100 * p}%`}} />
        {/* Gaps split the bar into separate transactions. */}
        {Array.from({length: segments - 1}, (_, i) => (
          <div
            key={i}
            style={{position: 'absolute', top: 0, bottom: 0, left: `${((i + 1) / segments) * 100}%`, width: 18, marginLeft: -9, background: PALETTE.paper}}
          />
        ))}
      </div>
    </div>
  );
};

const Card: React.FC<{
  n: string;
  heading: string;
  answer: string;
  color: string;
  enter: React.CSSProperties;
  children?: React.ReactNode;
}> = ({n, heading, answer, color, enter, children}) => (
  <div
    style={{
      ...enter,
      background: PALETTE.paper,
      border: `5px solid ${color}`,
      borderRadius: 30,
      padding: '34px 38px',
      display: 'flex',
      flexDirection: 'column',
      gap: 26,
      boxShadow: '0 8px 24px rgba(158, 62, 24, 0.07)',
    }}
  >
    <div style={{fontFamily: FONT_MONO, fontSize: 40, fontWeight: 700, color}}>{n}</div>
    <div style={{fontFamily: FONT_SANS, fontSize: 58, fontWeight: 800, lineHeight: 1.12, color: PALETTE.ink}}>{heading}</div>
    {children}
    <div
      style={{
        fontFamily: FONT_MONO,
        fontSize: 40,
        fontWeight: 700,
        color,
        background: PALETTE.cream,
        borderRadius: 16,
        padding: '14px 22px',
      }}
    >
      {answer}
    </div>
  </div>
);

export const LimitScene: React.FC<{badge: string; title: string}> = ({badge, title}) => {
  const first = useEnter(0.4);
  const second = useEnter(5.6);
  return (
    <Page>
      <Header badge={badge} title={title} />
      <Card
        n="01"
        heading="Critical section fits in one BEGIN … COMMIT"
        answer="→ pg_advisory_xact_lock(123)"
        color={PALETTE.teal}
        enter={first}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
          <Span label="transaction" color={PALETTE.ink} segments={1} delay={2.4} />
          <Span label="xact lock ✅" color={PALETTE.teal} segments={1} delay={3.2} />
        </div>
      </Card>
      <Card
        n="02"
        heading="Lock must outlive the transaction"
        answer="→ session-mode pool or a direct connection"
        color={PALETTE.primaryOrange}
        enter={second}
      >
        <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
          <Span label="txn 1   ·   txn 2" color={PALETTE.ink} segments={2} delay={6.6} />
          <Span label="lock needed across both ⚠️" color={PALETTE.primaryOrange} segments={1} delay={7.6} />
        </div>
      </Card>
    </Page>
  );
};
