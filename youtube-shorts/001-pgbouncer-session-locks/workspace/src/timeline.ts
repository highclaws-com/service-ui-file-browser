import {FPS, Tone} from './theme';

export type ClientId = 'A' | 'B' | 'C';
export type Pid = '101' | '102';

export type ClientState = {status: string; tone: Tone; focus?: boolean; pulse?: boolean};
export type LockState = {kind: 'session' | 'xact'; granted: boolean} | null;
export type BackendState = {
  client: string | null;
  clientTone?: Tone;
  lock: LockState;
  focus?: 'red' | 'teal' | null;
  clean?: boolean;
};
export type ResultLine = {text: string; tone: 'plain' | 'warn' | 'ok' | 'comment'};
export type SqlState = {label: string; lines: string[]; active: number; results: ResultLine[]};

export type BoardState = {
  clients: Record<ClientId, ClientState>;
  backends: Record<Pid, BackendState>;
  sql: SqlState;
};

export type Beat = {
  at: number; // seconds from scene start
  clients?: Partial<Record<ClientId, ClientState>>;
  backends?: Partial<Record<Pid, BackendState>>;
  sql?: Partial<SqlState>;
};

export type BoardScene = {
  kind: 'board';
  id: string;
  badge: string;
  title: string;
  seconds: number;
  beats: Beat[];
};

export type LimitScene = {
  kind: 'limit';
  id: string;
  badge: string;
  title: string;
  seconds: number;
};

export type SceneDef = BoardScene | LimitScene;

const idle: ClientState = {status: 'idle', tone: 'idle'};
const freeBackend: BackendState = {client: null, lock: null};

export const INITIAL: BoardState = {
  clients: {A: idle, B: idle, C: idle},
  backends: {'101': freeBackend, '102': freeBackend},
  sql: {label: 'APP A', lines: [], active: -1, results: []},
};

const sessionLock: LockState = {kind: 'session', granted: true};
const believes: ClientState = {status: 'believes it holds 123', tone: 'warn'};
const inside: ClientState = {status: '⚠️ in critical section', tone: 'bad', focus: true};

export const SCENES: SceneDef[] = [
  {
    kind: 'board',
    id: 'pool',
    badge: 'STEP 1 · THE POOL',
    title: 'One transaction, one backend 🔁',
    seconds: 12.5,
    beats: [
      {at: 0, sql: {label: 'APP A', lines: ['BEGIN;', "UPDATE jobs SET state = 'run';", 'COMMIT;'], active: -1}},
      {
        at: 6.4,
        sql: {active: 0},
        clients: {A: {status: 'txn → pid 101', tone: 'active'}},
        backends: {'101': {client: 'APP A', clientTone: 'active', lock: null, focus: 'teal'}},
      },
      {at: 8.6, sql: {active: 1}},
      {
        at: 10.8,
        sql: {active: 2},
        clients: {A: idle},
        backends: {'101': {client: null, lock: null, focus: 'teal'}},
      },
    ],
  },
  {
    kind: 'board',
    id: 'session-lock',
    badge: 'STEP 2 · SESSION LOCK',
    title: 'The lock belongs to the backend 🔒',
    seconds: 13.8,
    beats: [
      {at: 0, sql: {label: 'APP A', lines: ['BEGIN;', 'SELECT pg_advisory_lock(123);', 'COMMIT;'], active: -1, results: []}},
      {
        at: 0.4,
        sql: {active: 0},
        clients: {A: {status: 'txn → pid 101', tone: 'active'}},
        backends: {'101': {client: 'APP A', clientTone: 'active', lock: null}},
      },
      {
        at: 1.6,
        sql: {active: 1},
        backends: {'101': {client: 'APP A', clientTone: 'active', lock: sessionLock, focus: 'red'}},
      },
      {
        at: 10.0,
        sql: {active: 2, results: [{text: '-- lock still held by pid 101', tone: 'warn'}]},
        clients: {A: believes},
        backends: {'101': {client: null, lock: sessionLock, focus: 'red'}},
      },
    ],
  },
  {
    kind: 'board',
    id: 'mutex-broken',
    badge: 'STEP 3 · MUTEX BROKEN',
    title: 'Another client walks right in 🚨',
    seconds: 19.7,
    beats: [
      {at: 0, sql: {label: 'APP B', lines: ['BEGIN;', 'SELECT pg_advisory_lock(123);', 'COMMIT;'], active: -1, results: []}},
      {
        at: 3.4,
        sql: {active: 0},
        clients: {B: {status: 'txn → pid 101', tone: 'active'}},
        backends: {'101': {client: 'APP B', clientTone: 'active', lock: sessionLock, focus: 'red'}},
      },
      {at: 6.3, sql: {active: 1}},
      {
        at: 8.8,
        sql: {results: [{text: '-- same session: re-entrant, no wait', tone: 'warn'}]},
      },
      {at: 12.3, clients: {B: {status: '🔒 granted instantly', tone: 'warn'}}},
      {
        at: 15.6,
        clients: {A: inside, B: inside},
      },
      {
        at: 18.2,
        sql: {active: 2},
        backends: {'101': {client: null, lock: sessionLock, focus: 'red'}},
      },
    ],
  },
  {
    kind: 'board',
    id: 'unlock-misses',
    badge: 'STEP 4 · UNLOCK MISSES',
    title: 'Your unlock lands elsewhere ⚠️',
    seconds: 18.1,
    beats: [
      {
        at: 0,
        clients: {A: believes, B: believes},
        sql: {label: 'APP A', lines: ['SELECT pg_advisory_unlock(123);'], active: -1, results: []},
      },
      {at: 0.6, sql: {active: 0}},
      {
        at: 3.5,
        clients: {A: {status: 'txn → pid 102', tone: 'active'}},
        backends: {
          '101': {client: null, lock: sessionLock},
          '102': {client: 'APP A', clientTone: 'active', lock: null, focus: 'teal'},
        },
      },
      {
        at: 11.5,
        sql: {
          results: [
            {text: '→ false', tone: 'warn'},
            {text: "WARNING: you don't own a lock of type ExclusiveLock", tone: 'warn'},
          ],
        },
      },
      {
        at: 15.0,
        clients: {A: {status: 'thinks it unlocked', tone: 'idle'}},
        backends: {
          '101': {client: 'none · orphaned', clientTone: 'bad', lock: sessionLock, focus: 'red'},
          '102': {client: null, lock: null},
        },
      },
    ],
  },
  {
    kind: 'board',
    id: 'stuck',
    badge: 'STEP 5 · STUCK',
    title: 'Everyone else waits ⏳',
    seconds: 22.3,
    beats: [
      {
        at: 0,
        sql: {label: 'APP C', lines: ['SELECT pg_advisory_lock(123);'], active: -1, results: []},
      },
      {
        at: 1.5,
        sql: {active: 0},
        clients: {C: {status: 'txn → pid 102', tone: 'active'}},
        backends: {'102': {client: 'APP C', clientTone: 'active', lock: null}},
      },
      {
        at: 5.5,
        clients: {C: {status: '⏳ waiting', tone: 'bad', focus: true, pulse: true}},
        backends: {'102': {client: 'APP C', clientTone: 'active', lock: {kind: 'session', granted: false}}},
        sql: {results: [{text: '-- blocked…', tone: 'comment'}]},
      },
      {
        at: 9.2,
        sql: {
          results: [
            {text: '-- blocked…', tone: 'comment'},
            {text: '-- no wait cycle: not a deadlock', tone: 'warn'},
          ],
        },
      },
      {
        at: 14.5,
        sql: {
          results: [
            {text: '-- blocked…', tone: 'comment'},
            {text: '-- no wait cycle: not a deadlock', tone: 'warn'},
            {text: '-- until pid 101 unlocks or closes', tone: 'warn'},
          ],
        },
      },
    ],
  },
  {
    kind: 'board',
    id: 'fix',
    badge: 'STEP 6 · THE FIX',
    title: 'Lock per transaction 🛡️',
    seconds: 18.6,
    beats: [
      {
        at: 0,
        clients: {A: idle, B: idle, C: idle},
        backends: {'101': freeBackend, '102': freeBackend},
        sql: {
          label: 'APP A',
          lines: ['BEGIN;', 'SELECT pg_advisory_xact_lock(123);', '-- critical section', 'COMMIT;'],
          active: -1,
          results: [],
        },
      },
      {
        at: 0.6,
        sql: {active: 0},
        clients: {A: {status: 'txn → pid 101', tone: 'active'}},
        backends: {'101': {client: 'APP A', clientTone: 'active', lock: null}},
      },
      {
        at: 2.2,
        sql: {active: 1},
        backends: {'101': {client: 'APP A', clientTone: 'active', lock: {kind: 'xact', granted: true}, focus: 'teal'}},
      },
      {at: 5.0, sql: {active: 2}},
      {
        at: 8.4,
        sql: {active: 3, results: [{text: '-- lock released at COMMIT / ROLLBACK', tone: 'ok'}]},
        clients: {A: {status: '✅ done', tone: 'ok'}},
        backends: {'101': {client: null, lock: null, focus: 'teal', clean: true}},
      },
    ],
  },
  {
    kind: 'limit',
    id: 'limit',
    badge: 'STEP 7 · THE LIMIT',
    title: 'One transaction, one lock 📏',
    seconds: 16.5,
  },
];

export const sceneFrames = (s: SceneDef) => Math.round(s.seconds * FPS);
export const TOTAL_FRAMES = SCENES.reduce((n, s) => n + sceneFrames(s), 0);

/** Fully resolved board state after each beat (beats are cumulative across scenes). */
export const resolveScenes = (): Record<string, BoardState[]> => {
  const out: Record<string, BoardState[]> = {};
  let state = INITIAL;
  for (const scene of SCENES) {
    if (scene.kind !== 'board') continue;
    const states: BoardState[] = [];
    for (const beat of scene.beats) {
      state = {
        clients: {...state.clients, ...beat.clients} as BoardState['clients'],
        backends: {...state.backends, ...beat.backends} as BoardState['backends'],
        sql: {...state.sql, ...beat.sql},
      };
      states.push(state);
    }
    out[scene.id] = states;
  }
  return out;
};
