import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Ornament, SectionTitle } from "@/components/site/Ornament";
import { supabase } from "@/integrations/supabase/client";
import { formatDateBR, settingsQuery } from "@/lib/wedding";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/confirmar-presenca")({
  head: () => ({
    meta: [
      { title: "Confirme a sua presença · Jéssica & Anderson" },
      {
        name: "description",
        content: "Confirme a sua presença no casamento de Jéssica e Anderson até 01 de março de 2027.",
      },
      { property: "og:title", content: "Confirme a sua presença · Jéssica & Anderson" },
      {
        property: "og:description",
        content: "Sua presença é o nosso maior presente. Confirme até 01 de março de 2027.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: RsvpPage,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Informe o seu nome completo").max(120),
  phone: z
    .string()
    .trim()
    .min(8, "Informe um telefone/WhatsApp válido")
    .max(30)
    .regex(/^[0-9()+\-\s]+$/, "Use apenas números"),
  party_size: z.coerce.number().int().min(1, "Mínimo 1 pessoa").max(20, "Máximo 20 pessoas"),
  companions: z.string().trim().max(600).optional(),
  attending: z.enum(["yes", "no"], { required_error: "Escolha uma opção" }),
  notes: z.string().trim().max(1000).optional(),
});
type FormValues = z.infer<typeof schema>;

function RsvpPage() {
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [sent, setSent] = useState<null | { name: string; attending: boolean }>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { party_size: 1 },
  });

  const attending = watch("attending");

  async function onSubmit(values: FormValues) {
    const isAttending = values.attending === "yes";
    const { error } = await supabase.from("rsvps").insert({
      full_name: values.full_name,
      phone: values.phone,
      party_size: isAttending ? values.party_size : 1,
      companions: isAttending ? values.companions || null : null,
      attending: isAttending,
      notes: values.notes || null,
    });
    if (error) {
      toast.error("Não foi possível enviar agora. Tente novamente em instantes.");
      return;
    }
    setSent({ name: values.full_name.split(" ")[0] ?? values.full_name, attending: isAttending });
    reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (sent) {
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <Heart className="mx-auto size-12 animate-float text-gold" strokeWidth={1} />
        <h1 className="mt-6 font-script text-5xl font-normal text-primary md:text-6xl">
          {sent.attending ? "Que alegria!" : "Sentiremos a sua falta"}
        </h1>
        <Ornament className="mx-auto mt-6" />
        <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
          {sent.attending
            ? `Obrigado, ${sent.name}! Sua presença foi confirmada e o nosso coração já está em festa. Mal podemos esperar para celebrar este dia ao seu lado.`
            : `Obrigado por nos avisar, ${sent.name}. Você estará em nossos pensamentos e no nosso coração neste dia tão especial.`}
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild variant="elegant" size="xl">
            <Link to="/">Voltar ao convite</Link>
          </Button>
          <Button asChild variant="outline-elegant" size="xl">
            <Link to="/presentes">Ver lista de presentes</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <SectionTitle eyebrow="Esperamos por você" title="Confirme a sua presença" />
      <p className="mt-6 text-center text-lg text-muted-foreground">
        Confirme a sua presença até{" "}
        <strong className="font-semibold text-primary">{formatDateBR(settings.rsvp_deadline)}</strong>.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="paper-card mt-10 space-y-6 p-6 md:p-10" noValidate>
        <div className="space-y-2">
          <Label htmlFor="full_name">Nome completo</Label>
          <Input id="full_name" autoComplete="name" {...register("full_name")} />
          {errors.full_name && <p className="text-xs text-destructive">{errors.full_name.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Telefone / WhatsApp</Label>
          <Input id="phone" type="tel" autoComplete="tel" placeholder="(75) 9 0000-0000" {...register("phone")} />
          {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="space-y-3">
          <Label>Você poderá comparecer?</Label>
          <Controller
            control={control}
            name="attending"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3 sm:grid-cols-2">
                {[
                  { v: "yes", label: "Sim, estarei presente" },
                  { v: "no", label: "Não poderei comparecer" },
                ].map((o) => (
                  <Label
                    key={o.v}
                    htmlFor={`att-${o.v}`}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border p-4 font-normal transition-colors",
                      field.value === o.v ? "border-gold bg-secondary" : "border-border hover:border-gold-soft",
                    )}
                  >
                    <RadioGroupItem id={`att-${o.v}`} value={o.v} />
                    {o.label}
                  </Label>
                ))}
              </RadioGroup>
            )}
          />
          {errors.attending && <p className="text-xs text-destructive">{errors.attending.message}</p>}
        </div>

        {attending !== "no" && (
          <>
            <div className="space-y-2">
              <Label htmlFor="party_size">Quantidade de pessoas (incluindo você)</Label>
              <Input id="party_size" type="number" min={1} max={20} {...register("party_size")} className="max-w-32" />
              {errors.party_size && <p className="text-xs text-destructive">{errors.party_size.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="companions">Nome dos acompanhantes</Label>
              <Textarea id="companions" rows={3} placeholder="Um nome por linha" {...register("companions")} />
            </div>
          </>
        )}

        <div className="space-y-2">
          <Label htmlFor="notes">Observações</Label>
          <Textarea
            id="notes"
            rows={3}
            placeholder="Restrição alimentar, recado para os noivos..."
            {...register("notes")}
          />
        </div>

        <Button type="submit" variant="elegant" size="xl" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Enviar confirmação
        </Button>
      </form>
    </main>
  );
}
