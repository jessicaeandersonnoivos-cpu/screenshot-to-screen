import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, HeartHandshake } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { DreamsChecklist, progressFor } from "@/components/site/DreamsChecklist";
import { useGifting } from "@/components/site/GiftingProvider";
import { SectionTitle } from "@/components/site/Ornament";
import { verifyMercadoPagoOrder } from "@/lib/mercadopago.functions";
import {
  formatBRL,
  giftImage,
  giftStatus,
  giftsQuery,
  progressQuery,
  settingsQuery,
  type Gift,
  GIFT_CATEGORIES,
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  const st = giftStatus(gift, confirmed);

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
        <div className="mt-5 flex items-center justify-between">
          <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Valor do presente</span>
          <strong className="font-display text-xl text-primary">{formatBRL(Number(gift.suggested_amount))}</strong>
        </div>
        <Button variant="elegant" size="xl" className="mt-5 w-full" onClick={() => setDetailsOpen(true)}>
          Ver presente
        </Button>
      </div>
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto rounded-2xl">
          <img src={giftImage(gift)} alt={gift.title} className="h-52 w-full rounded-xl object-cover" />
          <DialogTitle className="font-serif text-2xl text-primary">{gift.title}</DialogTitle>
          <DialogDescription className="leading-relaxed">{gift.description}</DialogDescription>
          <div className="flex items-center justify-between rounded-lg bg-secondary/60 p-4">
            <span className="text-sm text-muted-foreground">Valor</span>
            <strong className="font-display text-2xl text-primary">{formatBRL(Number(gift.suggested_amount))}</strong>
          </div>
          <Button variant="elegant" size="xl" className="w-full" onClick={() => {
            setDetailsOpen(false);
            openPix({
              amount: Number(gift.suggested_amount),
              giftId: gift.id,
              giftTitle: gift.title,
              giftImage: giftImage(gift),
              kind: "gift",
            });
          }}>
            Presentear
          </Button>
        </DialogContent>
      </Dialog>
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
  const queryClient = useQueryClient();
  const verifyOrderFn = useServerFn(verifyMercadoPagoOrder);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (params.get("mp_return") !== "1" || !ref) return;

    verifyOrderFn({ data: { ref } })
      .then((res) => {
        if (!res.found) return;
        if (res.status === "confirmed") {
          toast.success("Pagamento confirmado com sucesso! Muito obrigado pelo carinho 💚");
          queryClient.invalidateQueries({ queryKey: ["gift-progress"] });
        } else if (res.status === "cancelled") {
          toast.error("O pagamento não foi concluído. Você pode tentar novamente quando desejar.");
        } else {
          toast.info("Recebemos o seu pedido! Assim que o Mercado Pago confirmar o pagamento, ele será atualizado automaticamente.");
        }
      })
      .catch(() => {
        toast.info("Recebemos o seu retorno. A confirmação será atualizada automaticamente pelo Mercado Pago.");
      });
  }, [verifyOrderFn, queryClient]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-16">
      <SectionTitle eyebrow="Com carinho" title="Lista de Presentes" />
      <p className="mx-auto mt-6 max-w-2xl text-center text-lg leading-relaxed text-muted-foreground">
        {settings.gifts_intro}
      </p>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {gifts.filter((g) => (g.category ?? "Presentes especiais") === "Presentes especiais").map((g) => (
          <GiftCard key={g.id} gift={g} confirmed={progressFor(progress, g.id)} />
        ))}
        <CustomGiftCard />
      </div>

      <section className="mt-16">
        <SectionTitle eyebrow="Ideias para o nosso lar" title="Mais opções de presentes" />
        <p className="mx-auto mt-5 max-w-2xl text-center text-muted-foreground">
          Organizamos nossas sugestões por categoria para facilitar a escolha.
        </p>
        <div className="mx-auto mt-8 max-w-4xl space-y-3">
          {GIFT_CATEGORIES.map((category, index) => {
            const categoryGifts = gifts.filter((gift) => gift.category === category.title);
            if (!categoryGifts.length) return null;
            return (
              <details key={category.title} className="paper-card group overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 marker:content-none">
                  <span className="flex items-center gap-3">
                    <span className="font-display text-xs tracking-widest text-gold">{String(index + 1).padStart(2, "0")}</span>
                    <span className="font-serif text-xl text-primary">{category.title}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{categoryGifts.length} itens</span>
                </summary>
                <div className="border-t border-border/70 p-5">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {categoryGifts.map((gift) => (
                      <GiftCard key={gift.id} gift={gift} confirmed={progressFor(progress, gift.id)} />
                    ))}
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <div className="mx-auto mt-16 max-w-3xl">
        <DreamsChecklist
          gifts={gifts}
          progress={progress}
          onChoose={(g) =>
            openPix({
              amount: Number(g.suggested_amount),
              giftId: g.id,
              giftTitle: g.title,
              giftImage: giftImage(g),
              kind: "gift",
            })
          }
        />
      </div>
    </main>
  );
}
