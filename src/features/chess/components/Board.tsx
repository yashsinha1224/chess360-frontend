'use client';
import { BOARD_LIGHT, BOARD_DARK } from '../constants';
import { PieceGlyph } from './PieceGlyph';
import type { BoardSquare } from '../types/classic';

type Props = {
  board: BoardSquare[][];
  flipped?: boolean;
  selected?: string | null;
  legalMoves?: string[];
  interactive?: boolean;
  onSquarePress?: (row: number, col: number) => void;
};

export function Board({
  board,
  flipped = false,
  selected = null,
  legalMoves = [],
  interactive = true,
  onSquarePress,
}: Props) {
  const displayBoard = flipped ? [...board].reverse().map(r => [...r].reverse()) : board;
  const files = flipped ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = flipped ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1'];

  return (
    <div className="flex flex-col">
      <div className="flex">
        <div className="flex flex-col">
          {ranks.map(r => (
            <div
              key={r}
              className="w-[22px] shrink-0 flex items-center justify-center text-[11px] text-[#7a8074]"
              style={{ height: 'var(--sq)' }}
            >
              {r}
            </div>
          ))}
        </div>

        <div
          className="rounded-[7px] overflow-hidden border-[3px] border-[#1a1d18]"
          style={{ boxShadow: '0 16px 60px rgba(0,0,0,0.6), 0 4px 12px rgba(0,0,0,0.35)' }}
        >
          {displayBoard.map((row, i) => (
            <div key={i} className="flex">
              {row.map((square, j) => {
                const isSelected = selected === square.position;
                const isLight = (i + j) % 2 === 0;
                const isLegal = legalMoves.includes(square.position);
                let bg = isLight ? BOARD_LIGHT : BOARD_DARK;
                if (isSelected) bg = isLight ? '#f6f669' : '#baca2b';

                return (
                  <button
                    key={j}
                    type="button"
                    disabled={!interactive}
                    className="chess-sq relative flex items-center justify-center border-none p-0 transition-[filter] duration-75 enabled:cursor-pointer enabled:hover:brightness-[1.08]"
                    style={{ background: bg }}
                    onClick={() => onSquarePress?.(i, j)}
                  >
                    <PieceGlyph piece={square.piece} />
                    {isLegal && !square.piece && (
                      <div className="pointer-events-none absolute h-[30%] w-[30%] rounded-full bg-black/20" />
                    )}
                    {isLegal && square.piece && (
                      <div className="pointer-events-none absolute inset-0 box-border rounded-full border-4 border-black/25" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex pl-[22px]">
        {files.map(f => (
          <span key={f} className="shrink-0 pt-[5px] text-center text-[11px] text-[#7a8074]" style={{ width: 'var(--sq)' }}>
            {f}
          </span>
        ))}
      </div>
    </div>
  );
}
