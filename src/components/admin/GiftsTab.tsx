import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { GIFT_CATEGORIES, GIFT_IMAGES, formatBRL, giftImage, giftStatus, progressQuery, type Gift } from "@/lib/wedding";
import { cn } from "@/lib/utils";
import { StatCard } from "./shared";

type Draft = {
  id?: string;
  title: string;
  category: string;
  description: string;
  image_key: string | null;
  image_url: string;
  suggested_amount: string;
  goal_amount: string;
  is_completed: boolean;
  is_active: boolean;
  sort_order: number;
};

const empty = (order: number): Draft => ({
  title: "",
  category: GIFT_CATEGORIES[0].title,
  description: "",
  image_key: "future",
  image_url: "",
  suggested_amount: "100",
  goal_amount: "",
  is_completed: false,
  is_active: true,
  sort_order: order,
});

function toDraft(g: Gift): Draft {
  return {
    id: g.id,
    title: g.title,
    category: g.category ?? 'Outros',
    description: g.description,
    image_key: g.image_key,
    image_url: g.image_url ?? "",
    suggested_amount: String(Number(g.suggested_amount)),
    goal_amount: g.goal_amount ? String(Number(g.goal_amount)) : "",
    is_completed: g.is_completed,
    is_active: g.is_active,
    sort_order: g.sort_order,
  };
}

export function GiftsTab() {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const { data: gifts = [], isLoading } = useQuery({
    queryKey: ["admin", "gifts"],
    queryFn: async (): Promise<Gift[]> => {
      const { data, error } = await supabase.from("gifts").select("*").order("sort_order").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const { data: progress = [] } = useQuery(progressQuery);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "gifts"] });
    qc.invalidateQueries({ queryKey: ["gifts"] });
  };

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const suggested = Number(d.suggested_amount.replace(",", "."));
      const goal = d.goal_amount ? Number(d.goal_amount.replace(",", ".")) : null;
      if (!d.title.trim()) throw new Error("Dê um nome ao presente");
      if (!(suggested > 0)) throw new Error("Valor sugerido inválido");
      if (goal !== null && !(goal > 0)) throw new Error("Meta inválida");
      const row = {
        title: d.title.trim(),
        category: d.category,
        description: d.description.trim(),
        image_key: d.image_url.trim() ? null : d.image_key,
        image_url: d.image_url.trim() || null,
        suggested_amount: suggested,
        goal_amount: goal,
        is_completed: d.is_completed,
        is_active: d.is_active,
        sort_order: d.sort_order,
      };
      const { error } = d.id
        ? await supabase.from("gifts").update(row).eq("id", d.id)
        : await supabase.from("gifts").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Presente salvo");
      setDraft(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível salvar"),
  });

  const toggleDone = useMutation({
    mutationFn: async (g: Gift) => {
      const { error } = await supabase.from("gifts").update({ is_completed: !g.is_completed }).eq("id", g.id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("gifts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Presente removido");
      invalidate();
    },
  });

  const totals = gifts.map((g) => {
    const confirmed = progress.find((p) => p.gift_id === g.id)?.confirmed_total ?? 0;
    return { g, confirmed, st: giftStatus(g, confirmed) };
  });
  const done = totals.filter((t) => t.st.completed && t.g.is_active).length;
  const active = gifts.filter((g) => g.is_active).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Itens no checklist" value={active} />
        <StatCard label="Realizados" value={`${done} / ${active}`} tone="success" />
        <StatCard
          label="Arrecadado em presentes"
          value={formatBRL(totals.reduce((s, t) => s + t.confirmed, 0))}
          hint="Somente pagamentos confirmados"
        />
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Itens marcados como realizados aparecem riscados no checklist dos convidados. Um item também é concluído
          automaticamente quando os pagamentos confirmados atingem a meta.
        </p>
        <Button variant="elegant" onClick={() => setDraft(empty((gifts.at(-1)?.sort_order ?? 0) + 1))}>
          <Plus /> Novo presente
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-10">
          <Loader2 className="animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {totals.map(({ g, confirmed, st }) => (
            <div key={g.id} className={cn("paper-card flex gap-4 p-4", !g.is_active && "opacity-60")}>
              <img src={giftImage(g)} alt="" className="size-24 shrink-0 rounded-lg object-cover" width={96} height={96} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-serif text-xl text-primary">{g.title}</p>
                    <p className="text-xs text-muted-foreground">{g.category ?? "Outros"}</p>
                    <p className="text-xs text-muted-foreground">
                      Sugestão {formatBRL(Number(g.suggested_amount))}
                      {st.goal !== null && ` · Meta ${formatBRL(st.goal)}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button size="icon" variant="ghost" aria-label="Editar" onClick={() => setDraft(toDraft(g))}>
                      <Pencil />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remover"
                      onClick={() => confirm(`Remover “${g.title}”?`) && remove.mutate(g.id)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                </div>
                {st.goal !== null && (
                  <div className="mt-2">
                    <Progress value={st.percent ?? 0} className="h-1.5 bg-secondary" />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatBRL(confirmed)} confirmados · {st.percent}%
                    </p>
                  </div>
                )}
                {st.goal === null && (
                  <p className="mt-2 text-xs text-muted-foreground">{formatBRL(confirmed)} confirmados</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleDone.mutate(g)}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    {g.is_completed ? <CheckCircle2 className="size-4 text-success" /> : <Circle className="size-4 text-gold" />}
                    {g.is_completed ? "Realizado" : "Marcar como realizado"}
                  </button>
                  {!g.is_active && (
                    <Badge variant="secondary">
                      <EyeOff className="mr-1 size-3" /> Oculto
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl text-primary">
              {draft?.id ? "Editar presente" : "Novo presente"}
            </DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Categoria</Label>
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                  {GIFT_CATEGORIES.map((category) => <option key={category.title} value={category.title}>{category.title}</option>)}
                  <option value="Presentes especiais">Presentes especiais</option>
                  <option value="Outros">Outros</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Descrição carinhosa</Label>
                <Textarea rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Valor sugerido (R$)</Label>
                  <Input inputMode="decimal" value={draft.suggested_amount} onChange={(e) => setDraft({ ...draft, suggested_amount: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Meta total (R$, opcional)</Label>
                  <Input inputMode="decimal" value={draft.goal_amount} onChange={(e) => setDraft({ ...draft, goal_amount: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Ilustração</Label>
                <div className="grid grid-cols-6 gap-2">
                  {Object.entries(GIFT_IMAGES).map(([key, img]) => (
                    <button
                      key={key}
                      type="button"
                      title={img.label}
                      onClick={() => setDraft({ ...draft, image_key: key, image_url: "" })}
                      className={cn(
                        "overflow-hidden rounded-md border-2",
                        draft.image_key === key && !draft.image_url ? "border-gold" : "border-transparent",
                      )}
                    >
                      <img src={img.src} alt={img.label} className="aspect-square w-full object-cover" width={80} height={80} />
                    </button>
                  ))}
                </div>
                <div className="space-y-2">
                  <Label>Enviar imagem do computador</Label>
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingImage}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        toast.error("A imagem deve ter no máximo 5 MB");
                        e.target.value = "";
                        return;
                      }
                      setUploadingImage(true);
                      try {
                        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
                        const path = `${crypto.randomUUID()}.${ext}`;
                        const { error } = await supabase.storage.from("gift-images").upload(path, file, {
                          cacheControl: "3600", upsert: false, contentType: file.type,
                        });
                        if (error) throw error;
                        const { data } = supabase.storage.from("gift-images").getPublicUrl(path);
                        setDraft((current) => current ? { ...current, image_url: data.publicUrl, image_key: null } : current);
                        toast.success("Imagem enviada");
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Não foi possível enviar a imagem");
                      } finally {
                        setUploadingImage(false);
                        e.target.value = "";
                      }
                    }}
                  />
                  <p className="text-xs text-muted-foreground">JPG, PNG ou WEBP · até 5 MB</p>
                  <Label>Ou cole o link de uma imagem</Label>
                  <Input
                    placeholder="https://..."
                    value={draft.image_url}
                    onChange={(e) => setDraft({ ...draft, image_url: e.target.value })}
                  />
                  {draft.image_url && <img src={draft.image_url} alt="Prévia do presente" className="h-28 w-40 rounded-lg object-cover" />}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Ordem</Label>
                  <Input type="number" value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="g-active">Visível para os convidados</Label>
                <Switch id="g-active" checked={draft.is_active} onCheckedChange={(v) => setDraft({ ...draft, is_active: v })} />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="g-done">Marcar como realizado</Label>
                <Switch id="g-done" checked={draft.is_completed} onCheckedChange={(v) => setDraft({ ...draft, is_completed: v })} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button variant="elegant" disabled={save.isPending} onClick={() => draft && save.mutate(draft)}>
              {save.isPending && <Loader2 className="animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
