import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { settingsQuery, type WeddingSettings } from "@/lib/wedding";

/** The wedding happens in Bahia (UTC-3, no daylight saving). */
function toLocalInput(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600_000);
  return d.toISOString().slice(0, 16);
}
function fromLocalInput(v: string) {
  return new Date(`${v}:00-03:00`).toISOString();
}

type Form = Omit<WeddingSettings, "id" | "updated_at" | "contribution_amounts"> & { amounts: string };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="paper-card space-y-4 p-6">
      <h3 className="font-serif text-2xl text-primary">{title}</h3>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline,
  placeholder,
  type,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {multiline ? (
        <Textarea rows={4} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export function ContentTab() {
  const qc = useQueryClient();
  const { data: settings, isLoading } = useQuery(settingsQuery);
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => {
    if (settings && !form) {
      const { id: _id, updated_at: _u, contribution_amounts, ...rest } = settings;
      setForm({ ...rest, amounts: contribution_amounts.map(Number).join(", ") });
    }
  }, [settings, form]);

  const save = useMutation({
    mutationFn: async (f: Form) => {
      const amounts = f.amounts
        .split(/[,;\s]+/)
        .map((v) => Number(v.replace(",", ".")))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (!amounts.length) throw new Error("Informe ao menos um valor sugerido");
      const { amounts: _a, ...rest } = f;
      const blankToNull = (v: string | null) => (v && v.trim() ? v.trim() : null);
      const { error } = await supabase
        .from("wedding_settings")
        .update({
          ...rest,
          ceremony_maps_url: blankToNull(rest.ceremony_maps_url),
          reception_venue: blankToNull(rest.reception_venue),
          reception_address: blankToNull(rest.reception_address),
          reception_details: blankToNull(rest.reception_details),
          contribution_amounts: amounts,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Informações atualizadas no site");
      qc.invalidateQueries({ queryKey: settingsQuery.queryKey });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível salvar"),
  });

  if (isLoading || !form) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const set = <K extends keyof Form>(key: K) => (v: Form[K]) => setForm({ ...form, [key]: v });

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(form);
      }}
    >
      <div className="sticky top-16 z-20 flex justify-end bg-background/80 py-2 backdrop-blur">
        <Button type="submit" variant="elegant" disabled={save.isPending}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Salvar alterações
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Casamento">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Noiva" value={form.bride_name} onChange={set("bride_name")} />
            <Field label="Noivo" value={form.groom_name} onChange={set("groom_name")} />
          </div>
          <div className="space-y-2">
            <Label>Data e horário (horário da Bahia)</Label>
            <Input
              type="datetime-local"
              value={toLocalInput(form.wedding_at)}
              onChange={(e) => e.target.value && set("wedding_at")(fromLocalInput(e.target.value))}
            />
          </div>
          <Field label="Prazo para confirmar presença" type="date" value={form.rsvp_deadline} onChange={set("rsvp_deadline")} />
        </Section>

        <Section title="Cerimônia">
          <Field label="Local" value={form.ceremony_venue} onChange={set("ceremony_venue")} />
          <Field label="Endereço" value={form.ceremony_address} onChange={set("ceremony_address")} />
          <Field
            label="Link do Google Maps (opcional)"
            placeholder="Se vazio, usamos o endereço acima"
            value={form.ceremony_maps_url ?? ""}
            onChange={set("ceremony_maps_url")}
          />
        </Section>

        <Section title="Recepção">
          <p className="text-sm text-muted-foreground">Enquanto estiver vazio, o site mostra “Em breve”.</p>
          <Field label="Local" value={form.reception_venue ?? ""} onChange={set("reception_venue")} />
          <Field label="Endereço" value={form.reception_address ?? ""} onChange={set("reception_address")} />
          <Field label="Detalhes" multiline value={form.reception_details ?? ""} onChange={set("reception_details")} />
        </Section>

        <Section title="PIX">
          <Field label="Chave PIX" value={form.pix_key} onChange={set("pix_key")} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nome do recebedor" value={form.pix_receiver_name} onChange={set("pix_receiver_name")} />
            <Field label="Cidade" value={form.pix_city} onChange={set("pix_city")} />
          </div>
          <Field
            label="Valores sugeridos para contribuição (separados por vírgula)"
            value={form.amounts}
            onChange={set("amounts")}
          />
        </Section>

        <Section title="Textos do convite">
          <Field label="Frase de abertura" value={form.hero_quote} onChange={set("hero_quote")} />
          <Field label="Convite" multiline value={form.invite_text} onChange={set("invite_text")} />
          <Field label="Mensagem do rodapé" multiline value={form.footer_text} onChange={set("footer_text")} />
        </Section>

        <Section title="Textos de presentes">
          <Field label="Mensagem do pop-up de boas-vindas" multiline value={form.popup_text} onChange={set("popup_text")} />
          <Field label="Introdução da lista de presentes" multiline value={form.gifts_intro} onChange={set("gifts_intro")} />
          <Field label="Introdução da contribuição" multiline value={form.contribution_intro} onChange={set("contribution_intro")} />
        </Section>
      </div>
    </form>
  );
}
