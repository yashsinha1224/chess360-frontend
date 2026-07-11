// Unicode glyphs and palette are lifted 1:1 from the existing ChessOnline
// component so every mode (offline / online / puzzle) looks identical.

export const SYMBOLS: Record<string, string> = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

export const BOARD_LIGHT = '#eeeed2';
export const BOARD_DARK = '#769656';

export const COLORS = {
  bg: '#2a2d24',
  boardWrapBg: '#9AA0A6',
  panel: 'rgba(26,29,23,0.80)',
  panelBorder: 'rgba(238,238,210,0.09)',
  card: '#32362c',
  cardBorder: 'rgba(238,238,210,0.13)',
  text: '#eeeed2',
  textDim: '#7a8074',
  textFaint: '#5a6254',
  accent: '#769656',
  accentHover: '#86a862',
  danger: '#ff6b6b',
} as const;
