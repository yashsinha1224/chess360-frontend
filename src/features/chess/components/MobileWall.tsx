export function MobileWall() {
  return (
    <div className="chess-mobile-wall hidden min-h-screen flex-col items-center justify-center gap-[18px] bg-[#2a2d24] p-8 text-center">
      <div className="text-[60px]">♟</div>
      <p className="m-0 font-['Georgia',serif] text-xl text-[#eeeed2]">Chess</p>
      <p className="m-0 max-w-[280px] font-['Georgia',serif] text-sm leading-relaxed text-[#7a8074]">
        This game is designed for tablet and desktop. Please open it on a larger screen.
      </p>
    </div>
  );
}
