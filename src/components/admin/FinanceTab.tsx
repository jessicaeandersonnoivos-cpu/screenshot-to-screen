import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Search, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL, formatDateTimeBR, type Contribution } from "@/lib/wedding";
import { ExportButtons, StatCard, today } from "./shared";

const STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando confirmação",
  confirmed: "Confirmado",
  cancelled: "Não recebido",
};

export function FinanceTab() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "pending" | "confirmed" | "cancelled">("all");
  const [search, setSearch] = useState("");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["admin", "contributions"],
    queryFn: async (): Promise<Contribution[]> => {
      const { data, error } = await supabase
        .from("contributions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "pending" | "confirmed" | "cancelled" }) => {
      const { error } = await supabase
        .from("contributions")
        .update({ status, confirmed_at: status === "confirmed" ? new Date().toISOString() : null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.status === "confirmed" ? "Pagamento confirmado 💚" : "Status atualizado");
      qc.invalidateQueries({ queryKey: ["admin", "contributions"] });
      qc.invalidateQueries({ queryKey: ["gift-progress"] });
    },
    onError: () => toast.error("Não foi possível atualizar"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("contributions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Registro removido");
      qc.invalidateQueries({ queryKey: ["admin", "contributions"] });
      qc.invalidateQueries({ queryKey: ["gift-progress"] });
    },
  });

  const stats = useMemo(() => {
    const sum = (s: string) => items.filter((i) => i.status === s).reduce((t, i) => t + Number(i.amount), 0);
    return {
      confirmed: sum("confirmed"),
      pending: sum("pending"),
      confirmedCount: items.filter((i) => i.status === "confirmed").length,
      pendingCount: items.filter((i) => i.status === "pending").length,
    };
  }, [items]);

  const byGift = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const i of items.filter((x) => x.status === "confirmed")) {
      const key = i.gift_title ?? "Contribuição para o casamento";
      const cur = map.get(key) ?? { total: 0, count: 0 };
      map.set(key, { total: cur.total + Number(i.amount), count: cur.count + 1 });
    }
    return [...map.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (filter !== "all" && i.status !== filter) return false;
      if (!q) return true;
      return [
        i.guest_name,
        i.guest_email ?? "",
        i.txid,
        i.mp_order_id ?? "",
        i.gift_title ?? "",
        i.guest_message ?? "",
      ].some((v) => v.toLowerCase().includes(q));
    });
  }, [items, filter, search]);

  const getTable = () => ({
    headers: [
      "Data",
      "Identificação",
      "Ordem MP",
      "Convidado",
      "E-mail",
      "Presente",
      "Forma de pagamento",
      "Valor (R$)",
      "Status",
      "Confirmado em",
      "Recado",
    ],
    rows: filtered.map((i) => [
      formatDateTimeBR(i.created_at),
      i.txid,
      i.mp_order_id ?? "",
      i.guest_name,
      i.guest_email ?? "",
      i.gift_title ?? "",
      i.provider === "mercadopago" ? `Mercado Pago (${i.payment_method})` : "PIX direto",
      Number(i.amount),
      STATUS_LABEL[i.status],
      i.confirmed_at ? formatDateTimeBR(i.confirmed_at) : "",
      i.guest_message ?? "",
    ]),
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Recebido (confirmado)" value={formatBRL(stats.confirmed)} hint={`${stats.confirmedCount} pagamentos`} tone="success" />
        <StatCard label="Aguardando confirmação" value={formatBRL(stats.pending)} hint={`${stats.pendingCount} avisos de PIX`} tone="warning" />
        <StatCard label="Presentes escolhidos" value={items.filter((i) => i.kind === "gift" && i.status !== "cancelled").length} />
        <StatCard label="Total de registros" value={items.length} />
      </div>

      <div className="rounded-xl border border-gold-soft bg-secondary/50 p-4 text-sm leading-relaxed text-secondary-foreground print:hidden">
        <strong>Como confirmar:</strong> quando um convidado toca em “Já fiz o PIX”, o registro aparece aqui como
        “Aguardando confirmação”. Confira no extrato do banco o valor e a identificação (ex.: JA7K2M…) e só então
        toque em <Check className="inline size-3.5" /> para confirmar. Apenas pagamentos confirmados contam no
        progresso da lista de presentes.
      </div>

      {byGift.length > 0 && (
        <div className="paper-card p-5">
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">Recebido por presente</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {byGift.map(([title, v]) => (
              <li key={title} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-sm">
                <span className="truncate">{title}</span>
                <span className="ml-2 shrink-0 font-medium text-primary">
                  {formatBRL(v.total)} <span className="text-xs text-muted-foreground">({v.count})</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Nome, identificação..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <TabsList>
              <TabsTrigger value="all">Todos</TabsTrigger>
              <TabsTrigger value="pending">Pendentes</TabsTrigger>
              <TabsTrigger value="confirmed">Confirmados</TabsTrigger>
              <TabsTrigger value="cancelled">Não recebidos</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ExportButtons getTable={getTable} fileName={`financeiro-${today()}`} />
      </div>

      <div className="paper-card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center p-10">
            <Loader2 className="animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="p-10 text-center text-muted-foreground">Nenhuma contribuição por aqui ainda.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Identificação</TableHead>
                <TableHead>Convidado</TableHead>
                <TableHead>Presente</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="print:hidden" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((i) => (
                <TableRow key={i.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTimeBR(i.created_at)}</TableCell>
                  <TableCell className="font-mono text-xs">
                    <div>{i.txid}</div>
                    {i.mp_order_id && <div className="text-[10px] text-muted-foreground">{i.mp_order_id}</div>}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{i.guest_name}</p>
                    {i.guest_email && <p className="text-xs text-muted-foreground">{i.guest_email}</p>}
                    {i.guest_message && <p className="max-w-64 text-xs italic text-muted-foreground">“{i.guest_message}”</p>}
                  </TableCell>
                  <TableCell className="text-sm">{i.gift_title ?? "–"}</TableCell>
                  <TableCell className="text-xs">
                    {i.provider === "mercadopago" ? (
                      <Badge variant="outline">Mercado Pago</Badge>
                    ) : (
                      <Badge variant="secondary">PIX direto</Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right font-medium">{formatBRL(Number(i.amount))}</TableCell>
                  <TableCell>
                    {i.status === "confirmed" && <Badge className="bg-success text-primary-foreground">Confirmado</Badge>}
                    {i.status === "pending" && <Badge className="bg-warning text-foreground">Aguardando</Badge>}
                    {i.status === "cancelled" && <Badge variant="secondary">Não recebido</Badge>}
                  </TableCell>
                  <TableCell className="print:hidden">
                    <div className="flex justify-end gap-1">
                      {i.status !== "confirmed" && (
                        <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: i.id, status: "confirmed" })}>
                          <Check className="text-success" /> Confirmar
                        </Button>
                      )}
                      {i.status === "pending" && (
                        <Button size="icon" variant="ghost" aria-label="Marcar como não recebido" onClick={() => setStatus.mutate({ id: i.id, status: "cancelled" })}>
                          <X />
                        </Button>
                      )}
                      {i.status === "confirmed" && (
                        <Button size="icon" variant="ghost" aria-label="Voltar para pendente" onClick={() => setStatus.mutate({ id: i.id, status: "pending" })}>
                          <Undo2 />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Remover"
                        onClick={() => confirm("Remover este registro?") && remove.mutate(i.id)}
                      >
                        <Trash2 className="text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
