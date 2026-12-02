import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import honeymoon from "@/assets/gift-honeymoon.jpg";
import dinner from "@/assets/gift-dinner.jpg";
import experience from "@/assets/gift-experience.jpg";
import decor from "@/assets/gift-decor.jpg";
import home from "@/assets/gift-home.jpg";
import future from "@/assets/gift-future.jpg";

export const GIFT_CATEGORIES = [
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

export type WeddingSettings = Tables<"wedding_settings">;
export type Gift = Tables<"gifts">;
export type Contribution = Tables<"contributions">;
export type Rsvp = Tables<"rsvps">;

export const GIFT_IMAGES: Record<string, { src: string; label: string }> = {
  honeymoon: { src: honeymoon, label: "Lua de mel" },
  dinner: { src: dinner, label: "Jantar" },
  experience: { src: experience, label: "Experiência" },
  decor: { src: decor, label: "Decoração" },
  home: { src: home, label: "Lar" },
  future: { src: future, label: "Futuro" },
};

export function giftImage(gift: Pick<Gift, "image_url" | "image_key">): string {
  if (gift.image_url) return gift.image_url;
  return GIFT_IMAGES[gift.image_key ?? ""]?.src ?? future;
}

export const settingsQuery = queryOptions({
  queryKey: ["wedding-settings"],
  queryFn: async (): Promise<WeddingSettings> => {
    const { data, error } = await supabase.from("wedding_settings").select("*").eq("id", 1).single();
    if (error) throw error;
    // Wedding details override: date, time and ceremony venue in Bahia.
    return {
      ...data,
      wedding_at: "2027-03-07T18:00:00.000Z",
      ceremony_venue: "Espaço Festa Saveiro Clube",
      ceremony_address: "Av. Taquary - Guaibim, Valença - BA, 45400-000",
      ceremony_maps_url: null,
    };
  },
});

export const giftsQuery = queryOptions({
  queryKey: ["gifts"],
  queryFn: async (): Promise<Gift[]> => {
    const { data, error } = await supabase
      .from("gifts")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .order("created_at");
    if (error) throw error;
    return data;
  },
});

export interface GiftProgress {
  gift_id: string | null;
  confirmed_total: number;
  confirmed_count: number;
}

export const progressQuery = queryOptions({
  queryKey: ["gift-progress"],
  queryFn: async (): Promise<GiftProgress[]> => {
    const { data, error } = await supabase.rpc("gift_progress");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      gift_id: r.gift_id,
      confirmed_total: Number(r.confirmed_total),
      confirmed_count: Number(r.confirmed_count),
    }));
  },
});

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatBRL = (value: number) => brl.format(value);

const TZ = "America/Bahia";

export function formatWeddingDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  }).format(new Date(iso));
}

export function formatWeddingDateShort(iso: string) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: TZ,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} · ${get("month")} · ${get("year")}`;
}

export function formatWeddingTime(iso: string) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).formatToParts(new Date(iso));
  const h = parts.find((p) => p.type === "hour")?.value ?? "";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

export function formatDateBR(dateOnly: string) {
  const [y = 2027, m = 3, d = 1] = dateOnly.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export function formatDateTimeBR(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso));
}

export function mapsUrl(settings: Pick<WeddingSettings, "ceremony_maps_url" | "ceremony_venue" | "ceremony_address">) {
  if (settings.ceremony_maps_url) return settings.ceremony_maps_url;
  const q = encodeURIComponent(`${settings.ceremony_venue}, ${settings.ceremony_address}`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function mapsUrlFor(place: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

/** A goal is complete when the couple marks it, or when confirmed payments reach its goal. */
export function giftStatus(gift: Pick<Gift, "goal_amount" | "is_completed">, confirmedTotal: number) {
  const goal = gift.goal_amount ? Number(gift.goal_amount) : null;
  const percent = goal ? Math.min(100, Math.round((confirmedTotal / goal) * 100)) : null;
  const completed = gift.is_completed || (goal !== null && confirmedTotal >= goal);
  return { goal, percent, completed };
}
