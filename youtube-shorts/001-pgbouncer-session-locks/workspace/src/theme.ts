import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/800.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';

export const PALETTE = {
  cream: '#FFF6E6',
  paper: '#FFFDF8',
  ink: '#2D241F',
  primaryOrange: '#F26A21',
  tangerine: '#FF9E2C',
  peach: '#FFE0B5',
  rust: '#9E3E18',
  teal: '#156B67',
  gray: '#75665B',
  // Reserved for the "item under discussion" border and failure states.
  red: '#D12E1F',
  // Terminal body and light-on-dark accents.
  term: '#231C18',
  termText: '#FFF1DC',
  termOk: '#7FD3C9',
};

export const FONT_SANS = "'Inter', 'Noto Color Emoji', sans-serif";
export const FONT_MONO = "'JetBrains Mono', 'Noto Color Emoji', monospace";

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export type Tone = 'idle' | 'active' | 'warn' | 'bad' | 'ok';

export const TONES: Record<Tone, {fg: string; bg: string; border: string}> = {
  idle: {fg: PALETTE.gray, bg: 'transparent', border: '#E9D9C2'},
  active: {fg: PALETTE.teal, bg: '#DDF0EC', border: PALETTE.teal},
  warn: {fg: PALETTE.rust, bg: PALETTE.peach, border: PALETTE.primaryOrange},
  bad: {fg: '#FFFFFF', bg: PALETTE.red, border: PALETTE.red},
  ok: {fg: '#FFFFFF', bg: PALETTE.teal, border: PALETTE.teal},
};
