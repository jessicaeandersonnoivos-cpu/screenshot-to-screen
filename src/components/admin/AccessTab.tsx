import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export function AccessTab() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function grant(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.rpc("grant_admin_by_email", { _email: email });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível liberar o acesso.");
      return;
    }
    if (!data) {
      toast.error("Nenhuma conta encontrada com este e-mail. Peça para a pessoa criar o acesso primeiro.");
      return;
    }
    toast.success("Acesso liberado!");
    setEmail("");
  }

  return (
    <div className="paper-card mx-auto max-w-xl space-y-5 p-6 md:p-8">
      <div>
        <h3 className="font-serif text-2xl text-primary">Liberar acesso ao painel</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Para dar acesso ao noivo (ou a quem ajuda na organização): a pessoa cria uma conta em “Área dos noivos ›
          Criar acesso”, confirma o e-mail e depois você digita o e-mail dela aqui.
        </p>
      </div>
      <form onSubmit={grant} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-2">
          <Label htmlFor="grant-email">E-mail</Label>
          <Input id="grant-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <Button type="submit" variant="elegant" disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : <UserPlus />} Liberar
        </Button>
      </form>
    </div>
  );
}
