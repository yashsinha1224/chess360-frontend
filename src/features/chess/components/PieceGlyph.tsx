import { SYMBOLS } from '../constants';
import type { Piece } from '../types/classic';

export function PieceGlyph({ piece, scale = 0.63 }: { piece: Piece | null; scale?: number }) {
  if (!piece) return null;
  const key = piece.color === 'white' ? piece.type.toUpperCase() : piece.type;
  return (
    <span
      className="leading-none select-none pointer-events-none"
      style={{
        fontSize: `calc(var(--sq) * ${scale})`,
        color: piece.color === 'white' ? '#ffffff' : '#1a1a1a',
        textShadow:
          piece.color === 'white'
            ? '0 1px 3px rgba(0,0,0,0.6), 0 0 1px rgba(0,0,0,0.4)'
            : '0 1px 2px rgba(255,255,255,0.1)',
        filter: piece.color === 'white' ? 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))' : 'none',
      }}
    >
      {SYMBOLS[key] ?? piece.type}
    </span>
  );
}
