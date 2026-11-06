import { useEffect, useState } from "react";

function diff(target: number, now: number) {
  const ms = Math.max(0, target - now);
  return {
    dias: Math.floor(ms / 86_400_000),
    horas: Math.floor((ms / 3_600_000) % 24),
    minutos: Math.floor((ms / 60_000) % 60),
    segundos: Math.floor((ms / 1000) % 60),
    done: ms === 0,
  };
}

export function Countdown({ target }: { target: string }) {
  const targetMs = new Date(target).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const d = now === null ? null : diff(targetMs, now);

  if (d?.done) {
    return <p className="font-script text-4xl text-gold">Chegou o grande dia!</p>;
  }

  const items: [string, number | undefined][] = [
    ["Dias", d?.dias],
    ["Horas", d?.horas],
    ["Minutos", d?.minutos],
    ["Segundos", d?.segundos],
  ];

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-4" role="timer" aria-label="Contagem regressiva para o casamento">
      {items.map(([label, value]) => (
        <div
          key={label}
          className="paper-card flex min-w-[4.25rem] flex-col items-center px-2 py-3 sm:min-w-24 sm:px-4 sm:py-5"
        >
          <span className="font-display text-2xl tabular-nums text-primary sm:text-4xl">
            {value === undefined ? "––" : String(value).padStart(2, "0")}
          </span>
          <span className="mt-1 text-[0.62rem] uppercase tracking-[0.25em] text-muted-foreground sm:text-xs">
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
