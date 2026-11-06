import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTimeBR, type Rsvp } from "@/lib/wedding";
import { ExportButtons, StatCard, today } from "./shared";

export const rsvpsQueryKey = ["admin", "rsvps"];

export function GuestsTab() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "yes" | "no">("all");

  const { data: rsvps = [], isLoading } = useQuery({
    queryKey: rsvpsQueryKey,
    queryFn: async (): Promise<Rsvp[]> => {
      const { data, error } = await supabase.from("rsvps").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("rsvps").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Resposta removida");
      qc.invalidateQueries({ queryKey: rsvpsQueryKey });
    },
    onError: () => toast.error("Não foi possível remover"),
  });

  const stats = useMemo(() => {
    const yes = rsvps.filter((r) => r.attending);
    return {
      responses: rsvps.length,
      confirmedPeople: yes.reduce((s, r) => s + r.party_size, 0),
      confirmedResponses: yes.length,
      declined: rsvps.filter((r) => !r.attending).length,
    };
  }, [rsvps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rsvps.filter((r) => {
      if (filter === "yes" && !r.attending) return false;
      if (filter === "no" && r.attending) return false;
      if (!q) return true;
      return [r.full_name, r.phone, r.companions ?? "", r.notes ?? ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [rsvps, search, filter]);

  const getTable = () => ({
    headers: ["Nome", "Telefone/WhatsApp", "Presença", "Pessoas", "Acompanhantes", "Observações", "Enviado em"],
    rows: filtered.map((r) => [
      r.full_name,
      r.phone,
      r.attending ? "Sim" : "Não",
      r.attending ? r.party_size : 0,
      r.companions ?? "",
      r.notes ?? "",
      formatDateTimeBR(r.created_at),
    ]),
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Pessoas confirmadas" value={stats.confirmedPeople} hint="Total incluindo acompanhantes" tone="success" />
        <StatCard label="Confirmações" value={stats.confirmedResponses} hint="Respostas “Sim”" />
        <StatCard label="Não poderão ir" value={stats.declined} tone="muted" />
        <StatCard label="Total de respostas" value={stats.responses} />
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Pesquisar convidado..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
            <TabsList>
              <TabsTrigger value="all">Todos</TabsTrigger>
              <TabsTrigger value="yes">Vão</TabsTrigger>
              <TabsTrigger value="no">Não vão</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ExportButtons getTable={getTable} fileName={`convidados-${today()}`} />
      </div>

      <div className="paper-card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center p-10">
            <Loader2 className="animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="p-10 text-center text-muted-foreground">Nenhuma resposta por aqui ainda.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Contato</TableHead>
                <TableHead>Presença</TableHead>
                <TableHead className="text-center">Pessoas</TableHead>
                <TableHead>Acompanhantes</TableHead>
                <TableHead>Observações</TableHead>
                <TableHead>Data</TableHead>
                <TableHead className="print:hidden" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.full_name}</TableCell>
                  <TableCell>
                    <a
                      href={`https://wa.me/${r.phone.replace(/\D/g, "").replace(/^(?!55)/, "55")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {r.phone}
                    </a>
                  </TableCell>
                  <TableCell>
                    {r.attending ? <Badge className="bg-success text-primary-foreground">Sim</Badge> : <Badge variant="secondary">Não</Badge>}
                  </TableCell>
                  <TableCell className="text-center">{r.attending ? r.party_size : "–"}</TableCell>
                  <TableCell className="max-w-56 whitespace-pre-line text-sm">{r.companions || "–"}</TableCell>
                  <TableCell className="max-w-56 whitespace-pre-line text-sm text-muted-foreground">{r.notes || "–"}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTimeBR(r.created_at)}</TableCell>
                  <TableCell className="print:hidden">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remover resposta"
                      onClick={() => confirm(`Remover a resposta de ${r.full_name}?`) && remove.mutate(r.id)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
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
