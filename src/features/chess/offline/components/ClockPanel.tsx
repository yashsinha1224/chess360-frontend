function formatTime(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function ClockPanel({ seconds, active, label }: { seconds: number; active: boolean; label: string }) {
  return (
    <div
      className="flex w-[100px] flex-col items-center justify-center rounded-[10px] py-2.5 transition-colors"
      style={{ background: active ? '#eeeed2' : '#4a4f42' }}
    >
      <span className="mb-1 text-[11px] font-bold text-[#333]">{label}</span>
      <span
        className="font-mono text-[15px] font-bold"
        style={{ color: seconds <= 30 ? '#c0392b' : '#333' }}
      >
        {formatTime(seconds)}
      </span>
    </div>
  );
}
