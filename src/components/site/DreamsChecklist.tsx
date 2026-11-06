import { CheckCircle2, Circle } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { formatBRL, giftStatus, type Gift, type GiftProgress } from "@/lib/wedding";
import { cn } from "@/lib/utils";

export function progressFor(progress: GiftProgress[], giftId: string) {
  return progress.find((p) => p.gift_id === giftId)?.confirmed_total ?? 0;
}

/** Public checklist of the couple's dreams, with confirmed progress only. */
export function DreamsChecklist({
  gifts,
  progress,
  onChoose,
}: {
  gifts: Gift[];
  progress: GiftProgress[];
  onChoose?: (gift: Gift) => void;
}) {
  const statuses = gifts.map((g) => giftStatus(g, progressFor(progress, g.id)));
  const done = statuses.filter((s) => s.completed).length;
  const pct = gifts.length ? Math.round((done / gifts.length) * 100) : 0;

  return (
    <div className="paper-card p-6 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="font-display text-xs uppercase tracking-[0.3em] text-gold">Checklist dos sonhos</p>
          <h3 className="mt-1 text-2xl text-primary">O que queremos realizar</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          <strong className="text-primary">{done}</strong> de {gifts.length} realizados
        </p>
      </div>
      <Progress value={pct} className="mt-4 h-1.5 bg-secondary" />
      <ul className="mt-6 divide-y divide-border/70">
        {gifts.map((g, i) => {
          const st = statuses[i];
          const total = progressFor(progress, g.id);
          return (
            <li key={g.id} className="flex items-center gap-3 py-3">
              {st.completed ? (
                <CheckCircle2 className="size-5 shrink-0 text-success" strokeWidth={1.5} />
              ) : (
                <Circle className="size-5 shrink-0 text-gold" strokeWidth={1.3} />
              )}
              <div className="min-w-0 flex-1">
                <p className={cn("font-serif text-lg leading-tight", st.completed && "text-muted-foreground line-through decoration-gold/60")}>
                  {g.title}
                </p>
                {st.goal !== null && (
                  <p className="text-xs text-muted-foreground">
                    {formatBRL(total)} de {formatBRL(st.goal)} · {st.percent}%
                  </p>
                )}
              </div>
              {onChoose && !st.completed && (
                <button
                  type="button"
                  onClick={() => onChoose(g)}
                  className="shrink-0 font-display text-[0.65rem] uppercase tracking-[0.2em] text-primary underline-offset-4 hover:underline"
                >
                  Contribuir
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
