import { useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Monogram, Ornament } from "@/components/site/Ornament";
import { supabase } from "@/integrations/supabase/client";
import floral from "@/assets/floral-corner.png";

export const Route = createFileRoute("/admin/entrar")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Área dos noivos · Entrar" },
      { name: "description", content: "Acesso restrito ao painel de Jéssica e Anderson." },
      { property: "og:title", content: "Área dos noivos · Entrar" },
      { property: "og:description", content: "Acesso restrito ao painel de Jéssica e Anderson." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/admin" });
  },
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      toast.error(
        error.message.includes("Email not confirmed")
          ? "Confirme o seu e-mail pelo link que enviamos antes de entrar."
          : "E-mail ou senha incorretos.",
      );
      return;
    }
    navigate({ to: "/admin", replace: true });
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/admin` },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message.includes("registered") ? "Este e-mail já tem cadastro. Use Entrar." : "Não foi possível criar a conta.");
      return;
    }
    if (data.session) {
      navigate({ to: "/admin", replace: true });
    } else {
      toast.success("Conta criada! Enviamos um link de confirmação para o seu e-mail.");
    }
  }

  const fields = (
    <>
      <div className="space-y-2">
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Senha</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
    </>
  );

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16">
      <img src={floral} alt="" aria-hidden="true" width={640} height={640} className="pointer-events-none absolute -left-16 -top-16 w-64 opacity-80" />
      <img src={floral} alt="" aria-hidden="true" width={640} height={640} className="pointer-events-none absolute -bottom-16 -right-16 w-64 rotate-180 opacity-80" />
      <div className="paper-card relative w-full max-w-md p-8 md:p-10">
        <div className="text-center">
          <Link to="/" className="text-4xl">
            <Monogram />
          </Link>
          <h1 className="mt-4 text-3xl text-primary">Área dos noivos</h1>
          <Ornament className="mx-auto mt-3" />
        </div>
        <Tabs defaultValue="entrar" className="mt-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="entrar">Entrar</TabsTrigger>
            <TabsTrigger value="criar">Criar acesso</TabsTrigger>
          </TabsList>
          <TabsContent value="entrar">
            <form onSubmit={signIn} className="mt-4 space-y-4">
              {fields}
              <Button type="submit" variant="elegant" size="xl" className="w-full" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />} Entrar
              </Button>
            </form>
          </TabsContent>
          <TabsContent value="criar">
            <form onSubmit={signUp} className="mt-4 space-y-4">
              <p className="rounded-lg bg-secondary/70 p-3 text-xs leading-relaxed text-secondary-foreground">
                O primeiro acesso criado se torna o administrador. Os demais acessos só entram no painel depois
                de liberados pelos noivos em “Acessos”.
              </p>
              {fields}
              <Button type="submit" variant="elegant" size="xl" className="w-full" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />} Criar acesso
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
