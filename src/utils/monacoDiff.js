// Monaco ships no `diff` language, so .diff/.patch files would otherwise render
// as plain text. This is a small Monarch grammar for unified diffs (git diff,
// diff -u, git format-patch) plus a vs-dark based theme that colours its tokens.

export const DIFF_THEME = 'vs-dark-diff';

const diffLanguage = {
  defaultToken: '',
  tokenPostfix: '.diff',
  tokenizer: {
    root: [
      // File headers must come before the generic +/- line rules.
      [/^(?:---|\+\+\+)(?: .*)?$/, 'meta.file'],
      [/^(?:diff|index|similarity index|dissimilarity index|rename from|rename to|copy from|copy to|new file mode|deleted file mode|old mode|new mode|Binary files|Only in) .*$/, 'meta.header'],
      [/^(@@@? [^@]* @@@?)(.*)$/, ['meta.hunk', 'comment']],
      [/^\+.*$/, 'inserted'],
      [/^-.*$/, 'deleted'],
      [/^\\.*$/, 'comment'],
      [/^(?:From [0-9a-f]{7,40}|From:|Date:|Subject:).*$/, 'meta.commit'],
      [/.+/, '']
    ]
  }
};

const diffTheme = {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'inserted.diff', foreground: '89d185' },
    { token: 'deleted.diff', foreground: 'f48771' },
    { token: 'meta.hunk.diff', foreground: '569cd6' },
    { token: 'meta.file.diff', foreground: 'dcdcaa', fontStyle: 'bold' },
    { token: 'meta.header.diff', foreground: 'c586c0', fontStyle: 'bold' },
    { token: 'meta.commit.diff', foreground: 'ce9178' },
    { token: 'comment.diff', foreground: '6a9955', fontStyle: 'italic' }
  ],
  colors: {}
};

export const registerDiffLanguage = (monaco) => {
  if (!monaco.languages.getLanguages().some((lang) => lang.id === 'diff')) {
    monaco.languages.register({ id: 'diff', extensions: ['.diff', '.patch'] });
  }
  monaco.languages.setMonarchTokensProvider('diff', diffLanguage);
  monaco.editor.defineTheme(DIFF_THEME, diffTheme);
};
