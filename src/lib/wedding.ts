import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import honeymoon from "@/assets/gift-honeymoon.jpg";
import dinner from "@/assets/gift-dinner.jpg";
import experience from "@/assets/gift-experience.jpg";
import decor from "@/assets/gift-decor.jpg";
import home from "@/assets/gift-home.jpg";
import future from "@/assets/gift-future.jpg";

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
  const [y, m, d] = dateOnly.split("-").map(Number);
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
