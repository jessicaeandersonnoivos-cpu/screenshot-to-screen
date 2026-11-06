import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DreamsChecklist } from "@/components/site/DreamsChecklist";
import { useGifting } from "@/components/site/GiftingProvider";
import { SectionTitle } from "@/components/site/Ornament";
import { formatBRL, giftsQuery, progressQuery, settingsQuery } from "@/lib/wedding";
import { cn } from "@/lib/utils";
import floral from "@/assets/floral-corner.png";

export const Route = createFileRoute("/contribuir")({
  head: () => ({
    meta: [
      { title: "Contribuição Simbólica · Jéssica & Anderson" },
      {
        name: "description",
        content: "Ajude Jéssica e Anderson a realizar o casamento dos sonhos com uma contribuição simbólica via PIX.",
      },
      { property: "og:title", content: "Contribuição Simbólica · Jéssica & Anderson" },
      {
        property: "og:description",
        content: "Escolha o valor que fizer sentido para você e contribua com amor via PIX.",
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
  component: ContributePage,
});

const GENERAL = "general";

function ContributePage() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: gifts } = useSuspenseQuery(giftsQuery);
  const { data: progress } = useSuspenseQuery(progressQuery);
  const { openPix } = useGifting();

  const amounts = settings.contribution_amounts.map(Number);
  const [selected, setSelected] = useState<number | null>(amounts[1] ?? amounts[0] ?? null);
  const [custom, setCustom] = useState("");
  const [target, setTarget] = useState<string>(GENERAL);

  const customValue = Number(custom.replace(",", "."));
  const value = custom ? customValue : selected;
  const gift = gifts.find((g) => g.id === target);

  return (
    <main className="mx-auto max-w-5xl px-4 py-16">
      <SectionTitle eyebrow="Do fundo do coração" title="Contribuição simbólica" />
      <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-relaxed text-muted-foreground">
        {settings.contribution_intro}
      </p>

      <div className="relative mx-auto mt-12 max-w-xl overflow-hidden paper-card p-8 md:p-10">
        <img
          src={floral}
          alt=""
          aria-hidden="true"
          width={640}
          height={640}
          className="pointer-events-none absolute -left-12 -top-12 w-36 opacity-80"
        />
        <div className="relative">
          <Label className="font-display text-xs uppercase tracking-[0.25em] text-muted-foreground">
            Escolha um valor
          </Label>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {amounts.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setSelected(a);
                  setCustom("");
                }}
                className={cn(
                  "rounded-xl border px-4 py-4 font-display text-lg transition-all",
                  selected === a && !custom
                    ? "border-gold bg-secondary text-primary shadow-soft"
                    : "border-border bg-card text-foreground/80 hover:border-gold-soft",
                )}
              >
                {formatBRL(a)}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-2">
            <Label htmlFor="custom-amount">Ou digite outro valor (R$)</Label>
            <Input
              id="custom-amount"
              inputMode="decimal"
              placeholder="0,00"
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/[^0-9.,]/g, ""))}
              className="h-11 font-display text-lg"
            />
          </div>

          <div className="mt-6 space-y-2">
            <Label>Para onde vai o seu carinho?</Label>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={GENERAL}>Realização do casamento</SelectItem>
                {gifts.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="elegant"
            size="xl"
            className="mt-8 w-full"
            onClick={() =>
              openPix({
                amount: value && Number.isFinite(value) && value > 0 ? value : undefined,
                giftId: gift?.id ?? null,
                giftTitle: gift?.title ?? "Contribuição para o casamento",
                kind: gift ? "gift" : "contribution",
              })
            }
          >
            <Heart /> Contribuir com amor
          </Button>
        </div>
      </div>

      <div className="mx-auto mt-16 max-w-3xl">
        <DreamsChecklist gifts={gifts} progress={progress} onChoose={(g) => setTarget(g.id)} />
      </div>
    </main>
  );
}
