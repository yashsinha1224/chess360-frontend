import { SYMBOLS } from '../constants';
import type { CapturedPieceDTO } from '../types';

export function CapturedTray({ pieces }: { pieces: CapturedPieceDTO[] }) {
  return (
    <div className="flex min-h-[18px] flex-wrap gap-px">
      {pieces.length === 0 ? (
        <span className="text-xs italic text-[#4a5244]">—</span>
      ) : (
        pieces.map((p, i) => {
          const key = p.color === 'white' ? p.type.toUpperCase() : p.type;
          return (
            <span
              key={i}
              className="text-[15px] leading-none"
              style={{
                color: p.color === 'white' ? '#fff' : '#1a1a1a',
                textShadow: p.color === 'white' ? '0 1px 2px rgba(0,0,0,0.6)' : 'none',
              }}
            >
              {SYMBOLS[key]}
            </span>
          );
        })
      )}
    </div>
  );
}
