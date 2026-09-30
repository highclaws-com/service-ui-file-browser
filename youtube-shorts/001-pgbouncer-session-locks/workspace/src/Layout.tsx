import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT_MONO, FONT_SANS, PALETTE} from './theme';

const BrandFrame: React.FC = () => (
  <>
    <div
      style={{
        position: 'absolute',
        top: -300,
        left: -300,
        width: 1100,
        height: 1100,
        borderRadius: '50%',
        opacity: 0.55,
        background: `radial-gradient(circle, ${PALETTE.peach} 0%, rgba(255, 224, 181, 0) 70%)`,
      }}
    />
    <div
      style={{
        position: 'absolute',
        bottom: -250,
        right: -250,
        width: 1100,
        height: 1100,
        borderRadius: '50%',
        opacity: 0.5,
        background: `radial-gradient(circle, rgba(255, 158, 44, 0.55) 0%, rgba(255, 158, 44, 0) 70%)`,
      }}
    />
    <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 20, backgroundColor: PALETTE.primaryOrange}} />
  </>
);

export const Header: React.FC<{badge: string; title: string}> = ({badge, title}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame, fps, config: {damping: 20, stiffness: 170}});
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 18}}>
      <div
        style={{
          fontFamily: FONT_MONO,
          fontSize: 36,
          fontWeight: 700,
          letterSpacing: 2,
          color: PALETTE.rust,
          background: PALETTE.peach,
          borderRadius: 999,
          padding: '8px 26px',
        }}
      >
        {badge}
      </div>
      <div
        style={{
          fontFamily: FONT_SANS,
          fontSize: 84,
          fontWeight: 800,
          lineHeight: 1.06,
          letterSpacing: -1.5,
          color: PALETTE.ink,
          opacity: interpolate(p, [0, 1], [0.4, 1]),
          transform: `translateY(${interpolate(p, [0, 1], [12, 0])}px)`,
        }}
      >
        {title}
      </div>
    </div>
  );
};

export const Page: React.FC<{children: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{background: PALETTE.cream}}>
    <BrandFrame />
    <AbsoluteFill
      style={{
        padding: '64px 56px 60px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {children}
    </AbsoluteFill>
  </AbsoluteFill>
);
