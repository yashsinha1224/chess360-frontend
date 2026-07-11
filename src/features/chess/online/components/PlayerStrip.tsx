import { BOARD_LIGHT } from '../../constants';
import { CapturedTray } from '../../components/CapturedTray';
import type { CapturedPieceDTO } from '../../types';

export function PlayerStrip({
  name,
  color,
  captured,
  isOpponent,
  isMyTurn,
  isConnected,
}: {
  name: string;
  color: 'white' | 'black' | null;
  captured: CapturedPieceDTO[];
  isOpponent: boolean;
  isMyTurn: boolean;
  isConnected: boolean;
}) {
  const avatarBg = color === 'white' ? BOARD_LIGHT : '#1a1a1a';
  const myActive = !isOpponent && isMyTurn;
  const oppActive = isOpponent && !isMyTurn && isConnected;

  return (
    <div
      className="flex items-center gap-3.5 rounded-xl px-[18px] py-3 transition-colors duration-300"
      style={{
        width: 'calc(8 * var(--sq) + 22px)',
        background: 'rgba(26,29,23,0.80)',
        border: `1px solid ${myActive ? 'rgba(118,150,86,0.5)' : 'rgba(238,238,210,0.09)'}`,
      }}
    >
      <div
        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full text-[22px] transition-shadow duration-300"
        style={{
          background: avatarBg,
          boxShadow: myActive ? '0 0 0 2.5px #769656, 0 0 10px rgba(118,150,86,0.35)' : 'none',
        }}
      >
        {color === 'white' ? '♔' : '♚'}
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1 truncate text-sm font-semibold text-[#e8e4d8]">
          {name}
          {color ? ` (${color})` : ''}
        </div>
        <CapturedTray pieces={captured} />
      </div>

      {(myActive || oppActive) && (
        <div
          className="shrink-0 rounded-md px-3 py-1 text-[11px] font-bold tracking-wide"
          style={{
            background: myActive ? 'rgba(118,150,86,0.22)' : 'rgba(80,90,72,0.2)',
            border: `1px solid ${myActive ? 'rgba(118,150,86,0.5)' : 'rgba(140,155,128,0.25)'}`,
            color: myActive ? '#9ecb72' : '#7a8a72',
          }}
        >
          {myActive ? 'YOUR TURN' : 'thinking...'}
        </div>
      )}
    </div>
  );
}
