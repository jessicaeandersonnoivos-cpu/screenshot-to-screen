import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CheckCircle2, HeartHandshake } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { DreamsChecklist, progressFor } from "@/components/site/DreamsChecklist";
import { useGifting } from "@/components/site/GiftingProvider";
import { SectionTitle } from "@/components/site/Ornament";
import {
  formatBRL,
  giftImage,
  giftStatus,
  giftsQuery,
  progressQuery,
  settingsQuery,
  type Gift,
} from "@/lib/wedding";

export const Route = createFileRoute("/presentes")({
  head: () => ({
    meta: [
      { title: "Lista de Presentes · Jéssica & Anderson" },
      {
        name: "description",
        content: "Escolha um presente simbólico e contribua via PIX para os sonhos de Jéssica e Anderson.",
      },
      { property: "og:title", content: "Lista de Presentes · Jéssica & Anderson" },
      {
        property: "og:description",
        content: "Presentes simbólicos convertidos em carinho: lua de mel, jantar romântico, nosso lar e muito mais.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureQueryData(giftsQuery),
      context.queryClient.ensureQueryData(progressQuery),
    ]),
  component: GiftsPage,
});

function GiftCard({ gift, confirmed }: { gift: Gift; confirmed: number }) {
  const { openPix } = useGifting();
  const [amount, setAmount] = useState(String(Number(gift.suggested_amount)));
  const st = giftStatus(gift, confirmed);
  const value = Number(amount.replace(",", "."));

  return (
    <article className="paper-card group flex flex-col overflow-hidden transition-transform duration-500 hover:-translate-y-1">
      <div className="relative aspect-[5/4] overflow-hidden bg-paper">
        <img
          src={giftImage(gift)}
          alt={gift.title}
          loading="lazy"
          width={912}
          height={736}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        {st.completed && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-card/95 px-3 py-1 text-xs text-success shadow-soft">
            <CheckCircle2 className="size-3.5" /> Realizado
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-2xl text-primary">{gift.title}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{gift.description}</p>
        {st.goal !== null && (
          <div className="mt-4">
            <Progress value={st.percent ?? 0} className="h-1.5 bg-secondary" />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {formatBRL(confirmed)} de {formatBRL(st.goal)}
            </p>
          </div>
        )}
        <div className="mt-5 flex items-center gap-2">
          <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">R$</span>
          <Input
            aria-label={`Valor para ${gift.title}`}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
            className="h-10 font-display text-lg text-primary"
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Sugestão: {formatBRL(Number(gift.suggested_amount))}</p>
        <Button
          variant="elegant"
          size="xl"
          className="mt-5 w-full"
          onClick={() =>
            openPix({
              amount: Number.isFinite(value) && value > 0 ? value : undefined,
              giftId: gift.id,
              giftTitle: gift.title,
              kind: "gift",
            })
          }
        >
          Presentear
        </Button>
      </div>
    </article>
  );
}

function CustomGiftCard() {
  const { openPix } = useGifting();
  const [amount, setAmount] = useState("");
  const value = Number(amount.replace(",", "."));
  return (
    <article className="paper-card flex flex-col items-center justify-center border-dashed border-gold-soft p-8 text-center">
      <HeartHandshake className="size-10 text-gold" strokeWidth={1.1} />
      <h3 className="mt-4 text-2xl text-primary">Valor personalizado</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Prefere escolher o valor? Presenteie com a quantia que o seu coração mandar.
      </p>
      <div className="mt-6 flex w-full items-center gap-2">
        <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">R$</span>
        <Input
          aria-label="Valor personalizado"
          inputMode="decimal"
          placeholder="0,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ""))}
          className="h-10 font-display text-lg text-primary"
        />
      </div>
      <Button
        variant="gold"
        size="xl"
        className="mt-5 w-full"
        onClick={() =>
          openPix({
            amount: Number.isFinite(value) && value > 0 ? value : undefined,
            giftTitle: "Presente com valor personalizado",
            kind: "gift",
          })
        }
      >
        Presentear
      </Button>
    </article>
  );
}

function GiftsPage() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: gifts } = useSuspenseQuery(giftsQuery);
  const { data: progress } = useSuspenseQuery(progressQuery);
  const { openPix } = useGifting();

  return (
    <main className="mx-auto max-w-6xl px-4 py-16">
      <SectionTitle eyebrow="Com carinho" title="Lista de Presentes" />
      <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-relaxed text-muted-foreground">
        {settings.gifts_intro}
      </p>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {gifts.map((g) => (
          <GiftCard key={g.id} gift={g} confirmed={progressFor(progress, g.id)} />
        ))}
        <CustomGiftCard />
      </div>

      <div className="mx-auto mt-16 max-w-3xl">
        <DreamsChecklist
          gifts={gifts}
          progress={progress}
          onChoose={(g) =>
            openPix({ amount: Number(g.suggested_amount), giftId: g.id, giftTitle: g.title, kind: "gift" })
          }
        />
      </div>
    </main>
  );
}
