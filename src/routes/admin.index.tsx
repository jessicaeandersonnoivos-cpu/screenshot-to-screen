import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, LogOut, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Monogram } from "@/components/site/Ornament";
import { GuestsTab } from "@/components/admin/GuestsTab";
import { FinanceTab } from "@/components/admin/FinanceTab";
import { GiftsTab } from "@/components/admin/GiftsTab";
import { ContentTab } from "@/components/admin/ContentTab";
import { AccessTab } from "@/components/admin/AccessTab";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Painel dos noivos · Jéssica & Anderson" },
      { name: "description", content: "Painel administrativo do casamento de Jéssica e Anderson." },
      { property: "og:title", content: "Painel dos noivos · Jéssica & Anderson" },
      { property: "og:description", content: "Painel administrativo do casamento de Jéssica e Anderson." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) throw redirect({ to: "/admin/entrar" });
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" });
    return { email: session.user.email ?? "", isAdmin: Boolean(isAdmin) };
  },
  component: AdminPage,
});

function AdminPage() {
  const { email, isAdmin } = Route.useRouteContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.removeQueries({ queryKey: ["admin"] });
    await supabase.auth.signOut();
    navigate({ to: "/admin/entrar", replace: true });
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">
              <Monogram />
            </span>
            <span className="hidden font-display text-xs uppercase tracking-[0.25em] text-muted-foreground sm:inline">
              Painel dos noivos
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground md:inline">{email}</span>
            <Button asChild variant="ghost" size="sm">
              <Link to="/">
                <ExternalLink /> Ver site
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut /> Sair
            </Button>
          </div>
        </div>
      </header>

      {!isAdmin ? (
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <ShieldAlert className="mx-auto size-10 text-gold" strokeWidth={1.3} />
          <h1 className="mt-4 text-3xl text-primary">Acesso aguardando liberação</h1>
          <p className="mt-3 text-muted-foreground">
            A sua conta ({email}) ainda não tem permissão para o painel. Peça para os noivos liberarem o seu
            e-mail em “Acessos”.
          </p>
        </main>
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-8">
          <Tabs defaultValue="convidados">
            <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-secondary/60 p-1 print:hidden">
              <TabsTrigger value="convidados">Convidados</TabsTrigger>
              <TabsTrigger value="financeiro">Financeiro</TabsTrigger>
              <TabsTrigger value="presentes">Presentes & checklist</TabsTrigger>
              <TabsTrigger value="conteudo">Conteúdo</TabsTrigger>
              <TabsTrigger value="acessos">Acessos</TabsTrigger>
            </TabsList>
            <TabsContent value="convidados" className="mt-6">
              <GuestsTab />
            </TabsContent>
            <TabsContent value="financeiro" className="mt-6">
              <FinanceTab />
            </TabsContent>
            <TabsContent value="presentes" className="mt-6">
              <GiftsTab />
            </TabsContent>
            <TabsContent value="conteudo" className="mt-6">
              <ContentTab />
            </TabsContent>
            <TabsContent value="acessos" className="mt-6">
              <AccessTab />
            </TabsContent>
          </Tabs>
        </main>
      )}
    </div>
  );
}
