import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CheckCircle2, HeartHandshake } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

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

const GIFT_CATEGORIES = [
  {
    "title": "Utensílios de cozinha",
    "items": [
      "Jogo de panelas",
      "Frigideira antiaderente",
      "Panela de pressão",
      "Jogo de pratos",
      "Faqueiro completo",
      "Jogo de copos",
      "Jogo de xícaras",
      "Conjunto de facas",
      "Tábua de corte",
      "Escorredor de louças",
      "Potes herméticos",
      "Porta-temperos",
      "Jarra de suco",
      "Travessas",
      "Assadeiras",
      "Formas de bolo",
      "Ralador",
      "Leiteira",
      "Garrafa térmica",
      "Jogo de utensílios de silicone"
    ]
  },
  {
    "title": "Eletrodomésticos",
    "items": [
      "Air fryer",
      "Liquidificador",
      "Batedeira",
      "Cafeteira elétrica",
      "Sanduicheira",
      "Torradeira",
      "Micro-ondas",
      "Mixer",
      "Panela elétrica de arroz",
      "Aspirador de pó",
      "Ventilador",
      "Processador de alimentos",
      "Espremedor de frutas",
      "Chaleira elétrica"
    ]
  },
  {
    "title": "Cama, mesa e banho",
    "items": [
      "Jogo de cama casal",
      "Jogo de cama queen",
      "Edredom de casal",
      "Cobre-leito",
      "Colcha de cama",
      "Travesseiros",
      "Protetor de colchão",
      "Manta de casal",
      "Jogo de toalhas de banho",
      "Toalhas de rosto",
      "Toalhas de lavabo",
      "Roupões de banho",
      "Tapete de banheiro",
      "Toalha de mesa",
      "Jogo americano",
      "Guardanapos de tecido"
    ]
  },
  {
    "title": "Quarto e decoração",
    "items": [
      "Almofadas decorativas",
      "Abajur",
      "Luminária de cabeceira",
      "Porta-retratos",
      "Quadros decorativos",
      "Relógio de parede",
      "Espelho decorativo",
      "Manta decorativa",
      "Organizadores de gaveta",
      "Cabides",
      "Cortinas",
      "Tapete para quarto"
    ]
  },
  {
    "title": "Banheiro e acessórios",
    "items": [
      "Kit de acessórios para banheiro",
      "Porta-sabonete líquido",
      "Porta-escovas de dentes",
      "Lixeira para banheiro",
      "Cesto de roupas",
      "Organizador de banheiro",
      "Dispenser de sabonete",
      "Prateleira para banheiro",
      "Suporte para toalhas",
      "Cortina para box"
    ]
  },
  {
    "title": "Sala de estar",
    "items": [
      "Tapete para sala",
      "Manta para sofá",
      "Almofadas para sofá",
      "Mesa de centro",
      "Bandeja decorativa",
      "Vaso decorativo",
      "Centro de mesa",
      "Luminária de chão",
      "Pufes decorativos",
      "Quadros para sala"
    ]
  },
  {
    "title": "Sala de jantar",
    "items": [
      "Jogo de jantar",
      "Aparelho de jantar",
      "Jogo de taças",
      "Taças de vinho",
      "Taças de sobremesa",
      "Travessa para servir",
      "Saladeira",
      "Petisqueira",
      "Sousplat",
      "Jogo americano",
      "Porta-guardanapos",
      "Bandeja para servir"
    ]
  },
  {
    "title": "Limpeza e organização",
    "items": [
      "Kit de vassoura e rodo",
      "Mop giratório",
      "Balde",
      "Pá de lixo",
      "Varal de chão",
      "Tábua de passar roupa",
      "Ferro de passar",
      "Cesto organizador",
      "Caixa organizadora",
      "Lixeira de cozinha",
      "Kit de panos de limpeza",
      "Organizador multiuso"
    ]
  },
  {
    "title": "Lavanderia e área de serviço",
    "items": [
      "Cesto de roupas sujas",
      "Cesto de roupas limpas",
      "Varal de parede",
      "Varal de chão",
      "Pregadores de roupa",
      "Tábua de passar",
      "Ferro a vapor",
      "Balde multiuso",
      "Organizador de produtos de limpeza",
      "Cabideiro"
    ]
  },
  {
    "title": "Móveis e utilidades domésticas",
    "items": [
      "Mesa lateral",
      "Criado-mudo",
      "Estante organizadora",
      "Sapateira",
      "Prateleira",
      "Banco decorativo",
      "Organizador de cozinha",
      "Carrinho multiuso",
      "Aparador",
      "Nichos decorativos"
    ]
  },
  {
    "title": "Acessórios para churrasco",
    "items": [
      "Kit churrasco",
      "Churrasqueira elétrica",
      "Tábua para churrasco",
      "Faca para carne",
      "Garfo trinchante",
      "Pegador de carne",
      "Avental de churrasco",
      "Espetos",
      "Grelha",
      "Kit de espetinhos"
    ]
  },
  {
    "title": "Bar e bebidas",
    "items": [
      "Jogo de taças de vinho",
      "Jogo de copos para whisky",
      "Kit de copos para drinks",
      "Coqueteleira",
      "Balde de gelo",
      "Abridor de garrafas",
      "Saca-rolhas",
      "Jarra de vidro",
      "Suporte para bebidas",
      "Kit de acessórios para bar"
    ]
  },
  {
    "title": "Café da manhã",
    "items": [
      "Cafeteira",
      "Sanduicheira",
      "Torradeira",
      "Jogo de xícaras",
      "Bule de café",
      "Garrafa térmica",
      "Açucareiro",
      "Manteigueira",
      "Cesta de café da manhã",
      "Bandeja para café na cama"
    ]
  },
  {
    "title": "Jantar e momentos especiais",
    "items": [
      "Aparelho de fondue",
      "Petisqueira",
      "Tábua de frios",
      "Rechaud",
      "Jogo de sobremesa",
      "Travessa especial",
      "Taças para sobremesa",
      "Kit de jantar romântico",
      "Sousplat decorativo",
      "Aparelho de jantar especial"
    ]
  },
  {
    "title": "Decoração e iluminação",
    "items": [
      "Difusor de aromas",
      "Aromatizador de ambiente",
      "Velas decorativas",
      "Vasos decorativos",
      "Quadros",
      "Espelho decorativo",
      "Relógio de parede",
      "Luminária",
      "Abajur",
      "Escultura decorativa"
    ]
  },
  {
    "title": "Ferramentas e manutenção da casa",
    "items": [
      "Caixa de ferramentas",
      "Furadeira",
      "Jogo de chaves de fenda",
      "Martelo",
      "Alicate",
      "Trena",
      "Kit de parafusos",
      "Escada doméstica",
      "Extensão elétrica",
      "Kit de manutenção doméstica"
    ]
  },
  {
    "title": "Viagem e lua de mel",
    "items": [
      "Mala de viagem",
      "Kit de necessaires",
      "Mochila de viagem",
      "Almofada de pescoço",
      "Kit de organizadores de mala",
      "Bolsa de viagem",
      "Porta-passaporte",
      "Kit de viagem para casal"
    ]
  },
  {
    "title": "Presentes românticos para o casal",
    "items": [
      "Kit noite romântica",
      "Jogo de taças para casal",
      "Bandeja de café da manhã",
      "Piquenique para dois",
      "Jogo de fondue",
      "Álbum de fotos",
      "Porta-retrato do casal",
      "Kit de velas aromáticas",
      "Jantar especial",
      "Experiência romântica"
    ]
  },
  {
    "title": "Jardim e área externa",
    "items": [
      "Conjunto de cadeiras para varanda",
      "Mesa dobrável",
      "Vasos para plantas",
      "Regador",
      "Kit de jardinagem",
      "Mangueira",
      "Espreguiçadeira",
      "Rede de descanso",
      "Lanterna decorativa",
      "Luminária externa"
    ]
  },
  {
    "title": "Diversos e outros presentes",
    "items": [
      "Relógio de parede",
      "Ventilador",
      "Espelho de corpo inteiro",
      "Purificador de água",
      "Umidificador de ar",
      "Máquina de costura",
      "Cofre doméstico",
      "Kit de primeiros socorros",
      "Organizadores diversos",
      "Presente surpresa para o casal"
    ]
  }
] as const;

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
            openPix({ amount: Number(gift.suggested_amount), giftId: gift.id, giftTitle: gift.title, kind: "gift" });
          }}>
            Presentear com PIX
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

      <section className="mt-16">
        <SectionTitle eyebrow="Ideias para o nosso lar" title="Mais opções de presentes" />
        <p className="mx-auto mt-5 max-w-2xl text-center text-muted-foreground">
          Organizamos nossas sugestões por categoria para facilitar a escolha. Abra uma seção para ver os itens.
        </p>
        <div className="mx-auto mt-8 max-w-4xl space-y-3">
          {GIFT_CATEGORIES.map((category, index) => (
            <details key={category.title} className="paper-card group overflow-hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 marker:content-none">
                <span className="flex items-center gap-3">
                  <span className="font-display text-xs tracking-widest text-gold">{String(index + 1).padStart(2, "0")}</span>
                  <span className="font-serif text-xl text-primary">{category.title}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{category.items.length} itens</span>
              </summary>
              <div className="border-t border-border/70 px-5 py-4">
                <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {category.items.map((item) => (
                    <li key={item} className="flex items-center gap-3 rounded-lg border border-border/60 bg-background/60 p-2 text-sm text-muted-foreground">
                      <img
                        src={`https://loremflickr.com/160/120/${encodeURIComponent(item)}?lock=${index * 100 + category.items.indexOf(item) + 1}`}
                        alt={item}
                        loading="lazy"
                        width={80}
                        height={60}
                        onError={(event) => {
                          const image = event.currentTarget;
                          image.onerror = null;
                          image.src = "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=160&h=120&q=80";
                        }}
                        className="size-16 shrink-0 rounded-md bg-paper object-cover"
                      />
                      <span className="leading-snug">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          ))}
        </div>
      </section>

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
