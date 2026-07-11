import { SYMBOLS } from '../constants';

type PromoType = 'q' | 'r' | 'b' | 'n';

export function PromotionModal({
  color,
  onPick,
}: {
  color: 'white' | 'black' | null;
  onPick: (type: PromoType) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(36,40,30,0.80)] backdrop-blur-[5px]">
      <div className="rounded-2xl border border-[rgba(238,238,210,0.13)] bg-[#32362c] p-8 text-center">
        <p className="mb-6 mt-0 text-[11px] uppercase tracking-[0.1em] text-[#7a8074]">Promote pawn</p>
        <div className="flex justify-center gap-3.5">
          {(['q', 'r', 'b', 'n'] as const).map(p => {
            const key = color === 'white' ? p.toUpperCase() : p;
            return (
              <button
                key={p}
                className="cursor-pointer rounded-xl border border-[rgba(238,238,210,0.15)] bg-[#1e211b] px-4 py-3.5 transition-colors hover:bg-[#363a2e]"
                onClick={() => onPick(p)}
              >
                <span
                  className="text-[42px] leading-none"
                  style={{
                    color: color === 'white' ? '#fff' : '#1a1a1a',
                    textShadow: color === 'white' ? '0 1px 4px rgba(0,0,0,0.65)' : 'none',
                  }}
                >
                  {SYMBOLS[key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
