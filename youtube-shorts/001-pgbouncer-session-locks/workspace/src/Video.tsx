import React from 'react';
import {AbsoluteFill, Audio, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {ClientsPanel, DownArrow, PgBouncerBar, PostgresPanel, SqlWindow, changedAt} from './Board';
import {LimitScene} from './LimitScene';
import {Header, Page} from './Layout';
import {PALETTE} from './theme';
import {BoardScene, ClientId, LockState, Pid, SCENES, SceneDef, resolveScenes, sceneFrames} from './timeline';

const RESOLVED = resolveScenes();

const BoardSceneView: React.FC<{scene: BoardScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const states = RESOLVED[scene.id];
  const t = frame / fps;
  let idx = 0;
  scene.beats.forEach((b, i) => {
    if (b.at <= t) idx = i;
  });
  const state = states[idx];
  const since = <T,>(sel: (s: typeof state) => T) => changedAt(states, scene.beats, idx, fps, sel);

  const prevLocks = {} as Record<Pid, LockState>;
  for (const pid of ['101', '102'] as Pid[]) {
    let j = idx;
    while (j > 0 && JSON.stringify(states[j].backends[pid].lock) === JSON.stringify(states[j - 1].backends[pid].lock)) j--;
    prevLocks[pid] = j > 0 ? states[j - 1].backends[pid].lock : null;
  }

  return (
    <Page>
      <Header badge={scene.badge} title={scene.title} />
      <ClientsPanel state={state} since={(id: ClientId) => since((s) => s.clients[id])} />
      <div style={{display: 'flex', flexDirection: 'column', gap: 10}}>
        <DownArrow />
        <PgBouncerBar />
        <DownArrow />
      </div>
      <PostgresPanel
        state={state}
        prevLocks={prevLocks}
        since={(pid, field) => since((s) => (field === 'client' ? [s.backends[pid].client, s.backends[pid].clientTone] : s.backends[pid].lock))}
      />
      <SqlWindow sql={state.sql} resultsFrom={since((s) => s.sql.results)} />
    </Page>
  );
};

const SceneView: React.FC<{scene: SceneDef}> = ({scene}) =>
  scene.kind === 'board' ? <BoardSceneView scene={scene} /> : <LimitScene badge={scene.badge} title={scene.title} />;

export const PgBouncerLocks: React.FC<{audioSrc?: string}> = ({audioSrc}) => {
  let from = 0;
  return (
    <AbsoluteFill style={{background: PALETTE.cream}}>
      {audioSrc && <Audio src={audioSrc} />}
      {SCENES.map((scene) => {
        const dur = sceneFrames(scene);
        const seq = (
          <Sequence key={scene.id} from={from} durationInFrames={dur} name={scene.badge}>
            <SceneView scene={scene} />
          </Sequence>
        );
        from += dur;
        return seq;
      })}
    </AbsoluteFill>
  );
};
