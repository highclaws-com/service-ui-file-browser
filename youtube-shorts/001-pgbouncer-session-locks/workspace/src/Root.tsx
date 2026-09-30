import React from 'react';
import {Composition, staticFile} from 'remotion';
import {PgBouncerLocks} from './Video';
import {FPS, HEIGHT, WIDTH} from './theme';
import {TOTAL_FRAMES} from './timeline';

export const Root: React.FC = () => (
  <Composition
    id="PgBouncerLocks"
    component={PgBouncerLocks}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    defaultProps={{audioSrc: staticFile('narration_full.wav')}}
  />
);
