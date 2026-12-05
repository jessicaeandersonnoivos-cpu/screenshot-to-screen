import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { Check, Copy, CreditCard, Heart, Loader2, QrCode } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { createMercadoPagoOrder } from "@/lib/mercadopago.functions";
import { buildPixPayload, generateTxid } from "@/lib/pix";
import { formatBRL, settingsQuery } from "@/lib/wedding";
import { Ornament } from "./Ornament";
import { TransparentPayment, type PaymentDetails } from "./TransparentPayment";
import { getTransparentCheckoutConfig } from "@/lib/mercadopago-transparent-config.functions";

export interface PixRequest {
  amount?: number | undefined;
  giftId?: string | null;
  giftTitle?: string | null;
  giftImage?: string | null;
  kind: "gift" | "contribution";
}

const detailsSchema = z.object({
  name: z.string().trim().min(2, "Conte-nos o seu nome").max(120),
  email: z.string().trim().email("Informe um e-mail válido").max(160),
  message: z.string().trim().max(600).optional(),
  amount: z.number({ invalid_type_error: "Informe um valor" }).min(1, "Valor mínimo de R$ 1,00").max(100000),
});

type Step = "details" | "pay" | "done" | "transparent";

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="text-left">
      <p className="mb-1 text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2 rounded-lg border bg-muted/60 p-2">
        <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{value}</code>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            toast.success("Copiado!");
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copiado" : "Copiar"}
        </Button>
      </div>
    </div>
  );
}

export function PixDialog({ request, onClose }: { request: PixRequest | null; onClose: () => void }) {
  const { data: settings } = useQuery(settingsQuery);
  const createOrderFn = useServerFn(createMercadoPagoOrder);
  const configFn = useServerFn(getTransparentCheckoutConfig);
  const { data: transparentConfig } = useQuery({ queryKey: ["transparent-checkout-config"], queryFn: () => configFn() });
  const [transparentDetails, setTransparentDetails] = useState<PaymentDetails | null>(null);
  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [amountText, setAmountText] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [txid, setTxid] = useState("");
  const [qr, setQr] = useState("");
  const [saving, setSaving] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const checkoutLock = useRef(false);
  const transparentLock = useRef(false);
  const intent = useRef<{ fingerprint: string; id: string } | null>(null);

  useEffect(() => {
    if (request) {
      setStep("details");
      setAmountText(request.amount ? String(request.amount) : "");
      setErrors({});
      setTxid("");
      setQr("");
      setRedirecting(false);
    }
  }, [request]);

  const amount = Number(amountText.replace(",", "."));
  const isCatalogGift = Boolean(request?.giftId);

  const payload = useMemo(() => {
    if (!settings || !txid) return "";
    return buildPixPayload({
      key: settings.pix_key,
      receiverName: settings.pix_receiver_name,
      city: settings.pix_city,
      amount,
      txid,
      description: request?.giftTitle ?? "Casamento J e A",
    });
  }, [settings, txid, amount, request?.giftTitle]);

  useEffect(() => {
    if (!payload) return;
    QRCode.toDataURL(payload, { margin: 1, width: 520, color: { dark: "#3d4a2a", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [payload]);

  function goToPayment() {
    const parsed = detailsSchema.safeParse({
      name,
      email,
      message: message || undefined,
      amount: Number.isFinite(amount) ? amount : NaN,
    });
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const issue of parsed.error.issues) e[String(issue.path[0])] = issue.message;
      setErrors(e);
      return;
    }
    setErrors({});
    setTxid(generateTxid());
    setStep("pay");
  }

  async function goToMercadoPago() {
    if (!request || checkoutLock.current) return;
    const parsed = detailsSchema.safeParse({
      name,
      email,
      message: message || undefined,
      amount: Number.isFinite(amount) ? amount : NaN,
    });
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const issue of parsed.error.issues) e[String(issue.path[0])] = issue.message;
      setErrors(e);
      return;
    }
    setErrors({});
    if (transparentConfig?.enabled) {
      setTransparentDetails({ giftId: request.giftId ?? null, customAmount: isCatalogGift ? undefined : parsed.data.amount, kind: request.kind, guestName: parsed.data.name, guestEmail: parsed.data.email, guestMessage: parsed.data.message });
      setStep("transparent");
      return;
    }
    checkoutLock.current = true;
    setRedirecting(true);
    try {
      const fingerprint = JSON.stringify([request.giftId ?? null, request.kind, parsed.data]);
      if (intent.current?.fingerprint !== fingerprint) {
        intent.current = { fingerprint, id: crypto.randomUUID() };
      }
      const res = await createOrderFn({
        data: {
          giftId: request.giftId ?? null,
          customAmount: isCatalogGift ? undefined : parsed.data.amount,
          kind: request.kind,
          guestName: parsed.data.name,
          guestEmail: parsed.data.email,
          guestMessage: parsed.data.message,
          clientOrigin: window.location.origin,
          intentId: intent.current.id,
        },
      });
      window.location.href = res.checkoutUrl;
    } catch (err) {
      checkoutLock.current = false;
      setRedirecting(false);
      toast.error(err instanceof Error ? err.message : "Não foi possível iniciar o pagamento agora.");
    }
  }

  async function confirmSent() {
    if (!request) return;
    setSaving(true);
    const { error } = await supabase.from("contributions").insert({
      txid,
      gift_id: request.giftId ?? null,
      gift_title: request.giftTitle ?? null,
      kind: request.kind,
      guest_name: name.trim(),
      guest_email: email.trim() || null,
      guest_message: message.trim() || null,
      amount,
      provider: "pix_manual",
      payment_method: "pix_manual",
    });
    setSaving(false);
    if (error) {
      toast.error("Não conseguimos registrar agora. Tente novamente em instantes.");
      return;
    }
    setStep("done");
  }

  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && !checkoutLock.current && !transparentLock.current && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto rounded-2xl border-gold-soft bg-card sm:rounded-2xl">
        {step === "details" && (
          <div className="space-y-5">
            {request?.giftImage && (
              <img
                src={request.giftImage}
                alt={request.giftTitle ?? "Presente"}
                className="h-40 w-full rounded-xl object-cover"
              />
            )}
            <div className="text-center">
              <p className="font-script text-3xl text-gold">Com amor</p>
              <DialogTitle className="font-serif text-2xl font-medium text-primary">
                {request?.giftTitle ?? "Contribuição simbólica"}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                {transparentConfig?.enabled ? "Pague com segurança via PIX ou cartão de crédito." : "Pague com segurança via Mercado Pago."}
              </DialogDescription>
            </div>
            {isCatalogGift && request?.amount ? (
              <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-3">
                <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Valor do presente</span>
                <strong className="font-display text-xl text-primary">{formatBRL(request.amount)}</strong>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="pix-amount">Valor (R$)</Label>
                <Input
                  id="pix-amount"
                  inputMode="decimal"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.,]/g, ""))}
                  placeholder="Ex.: 150"
                  className="text-lg"
                />
                {errors["amount"] && <p className="text-xs text-destructive">{errors["amount"]}</p>}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="pix-name">Seu nome</Label>
              <Input id="pix-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="pix-email">Seu e-mail</Label>
              <Input
                id="pix-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                maxLength={160}
              />
              {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="pix-message">Deixe um recado carinhoso (opcional)</Label>
              <Textarea
                id="pix-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={600}
                rows={3}
              />
            </div>
            <div className="space-y-2.5">
              <Button
                variant="elegant"
                size="xl"
                className="w-full"
                onClick={goToMercadoPago}
                disabled={redirecting}
              >
                {redirecting ? <Loader2 className="animate-spin" /> : <CreditCard />}
                {redirecting ? "Redirecionando..." : "Continuar para pagamento"}
              </Button>
              {!transparentConfig?.enabled && <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground"
                onClick={goToPayment}
                disabled={redirecting}
              >
                <QrCode className="size-3.5" /> Ou pagar via PIX direto
              </Button>}
            </div>
          </div>
        )}

        {step === "transparent" && transparentDetails && transparentConfig?.enabled && (
          <div className="space-y-4">
            <DialogTitle>Pagamento do presente</DialogTitle>
            <DialogDescription>Escolha PIX ou cartão de crédito.</DialogDescription>
            <TransparentPayment details={transparentDetails} amount={amount} publicKey={transparentConfig.publicKey} onBusyChange={(busy) => { transparentLock.current = busy; }}/>
          </div>
        )}

        {step === "pay" && (
          <div className="space-y-4 text-center">
            <DialogTitle className="font-serif text-2xl font-medium text-primary">Pague com PIX</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Abra o app do seu banco, escolha <strong>PIX › Ler QR Code</strong> ou{" "}
              <strong>PIX Copia e Cola</strong>.
            </DialogDescription>
            <div className="mx-auto w-56 rounded-xl border border-gold-soft bg-card p-3 shadow-soft">
              {qr ? (
                <img src={qr} alt="QR Code PIX" className="w-full" width={520} height={520} />
              ) : (
                <div className="flex aspect-square items-center justify-center">
                  <Loader2 className="size-6 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/60 p-3 text-left">
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">Valor</p>
                <p className="font-display text-lg text-primary">{formatBRL(amount)}</p>
              </div>
              <div>
                <p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">Identificação</p>
                <p className="font-mono text-sm text-primary">{txid}</p>
              </div>
            </div>
            <CopyField label="PIX Copia e Cola" value={payload} />
            {settings && <CopyField label="Chave PIX" value={settings.pix_key} />}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Depois de pagar, toque no botão abaixo. Os noivos conferem cada PIX no extrato e confirmam o
              seu presente com carinho.
            </p>
            <div className="flex flex-col gap-2">
              <Button variant="elegant" size="xl" onClick={confirmSent} disabled={saving}>
                {saving && <Loader2 className="animate-spin" />}
                Já fiz o PIX
              </Button>
              <Button variant="ghost" onClick={() => setStep("details")}>
                Voltar
              </Button>
            </div>
          </div>
        )}

        {step === "done" && (
          <div className="space-y-4 py-4 text-center">
            <Heart className="mx-auto size-10 text-gold" strokeWidth={1.2} />
            <DialogTitle className="font-script text-4xl font-normal text-primary">Muito obrigado!</DialogTitle>
            <Ornament className="mx-auto" />
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              Recebemos o seu aviso, {name.split(" ")[0]}. Assim que confirmarmos o PIX de{" "}
              <strong>{formatBRL(amount)}</strong> (identificação <strong>{txid}</strong>), o seu presente
              ficará registrado com todo o nosso carinho.
            </DialogDescription>
            <Button variant="outline-elegant" size="xl" onClick={onClose}>
              Voltar ao convite
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
