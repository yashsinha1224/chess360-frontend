import { MenuTile } from './MenuTile';

export function MainMenu() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-10 bg-[#2a2d24] p-8 font-['Georgia',serif]">
      <div className="text-center">
        <div className="mb-3 text-[56px] leading-none">♟</div>
        <h1 className="m-0 text-2xl font-normal tracking-wide text-[#eeeed2]">Chess</h1>
        <p className="mt-1.5 text-[13px] text-[#7a8074]">Choose how you want to play</p>
      </div>

      <div className="grid w-full max-w-[720px] grid-cols-1 gap-4 sm:grid-cols-3">
        <MenuTile
          href="/offline"
          glyph="♞"
          title="Offline"
          description="Two players, one device. No sign-in needed."
        />
        <MenuTile
          href="/online"
          glyph="♚"
          title="Online"
          description="Find a live opponent and play in real time."
        />
        <MenuTile
          href="/puzzle"
          glyph="♝"
          title="Puzzles"
          description="Sharpen your tactics against your puzzle rating."
        />
      </div>
    </div>
  );
}
