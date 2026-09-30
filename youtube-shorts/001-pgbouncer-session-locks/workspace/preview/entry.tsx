import React from 'react';
import {createRoot} from 'react-dom/client';
import {Player, PlayerRef} from '@remotion/player';
import {PgBouncerLocks} from '../src/Video';
import {FPS, HEIGHT, WIDTH} from '../src/theme';
import {SCENES, TOTAL_FRAMES, sceneFrames} from '../src/timeline';

const starts = SCENES.reduce<number[]>((acc, s, i) => [...acc, i === 0 ? 0 : acc[i - 1] + sceneFrames(SCENES[i - 1])], []);

const App: React.FC = () => {
  const ref = React.useRef<PlayerRef>(null);
  return (
    <div className="wrap">
      <Player
        ref={ref}
        component={PgBouncerLocks}
        inputProps={{audioSrc: 'narration_full.wav'}}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        compositionWidth={WIDTH}
        compositionHeight={HEIGHT}
        controls
        loop
        acknowledgeRemotionLicense
        style={{width: '100%', aspectRatio: '9 / 16', maxWidth: '100%'}}
      />
      <nav className="scenes" aria-label="Jump to scene">
        {SCENES.map((s, i) => (
          <button key={s.id} type="button" onClick={() => { ref.current?.seekTo(starts[i]); ref.current?.play(); }}>
            <span className="n">{i + 1}</span>
            <span>{s.badge.split('· ')[1]}</span>
            <span className="t">{(starts[i] / FPS).toFixed(1)}s</span>
          </button>
        ))}
      </nav>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
