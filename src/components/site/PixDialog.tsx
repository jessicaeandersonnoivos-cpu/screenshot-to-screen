import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { Check, Copy, Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { buildPixPayload, generateTxid } from "@/lib/pix";
import { formatBRL, settingsQuery } from "@/lib/wedding";
import { Ornament } from "./Ornament";

export interface PixRequest {
  amount?: number | undefined;
  giftId?: string | null;
  giftTitle?: string | null;
  kind: "gift" | "contribution";
}

const detailsSchema = z.object({
  name: z.string().trim().min(2, "Conte-nos o seu nome").max(120),
  message: z.string().trim().max(600).optional(),
  amount: z.number({ invalid_type_error: "Informe um valor" }).min(1, "Valor mínimo de R$ 1,00").max(100000),
});

type Step = "details" | "pay" | "done";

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
  const [step, setStep] = useState<Step>("details");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [amountText, setAmountText] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [txid, setTxid] = useState("");
  const [qr, setQr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (request) {
      setStep("details");
      setAmountText(request.amount ? String(request.amount) : "");
      setErrors({});
      setTxid("");
      setQr("");
    }
  }, [request]);

  const amount = Number(amountText.replace(",", "."));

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
    const parsed = detailsSchema.safeParse({ name, message: message || undefined, amount: Number.isFinite(amount) ? amount : NaN });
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

  async function confirmSent() {
    if (!request) return;
    setSaving(true);
    const { error } = await supabase.from("contributions").insert({
      txid,
      gift_id: request.giftId ?? null,
      gift_title: request.giftTitle ?? null,
      kind: request.kind,
      guest_name: name.trim(),
      guest_message: message.trim() || null,
      amount,
    });
    setSaving(false);
    if (error) {
      toast.error("Não conseguimos registrar agora. Tente novamente em instantes.");
      return;
    }
    setStep("done");
  }

  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-md overflow-y-auto rounded-2xl border-gold-soft bg-card sm:rounded-2xl">
        {step === "details" && (
          <div className="space-y-5">
            <div className="text-center">
              <p className="font-script text-3xl text-gold">Com amor</p>
              <DialogTitle className="font-serif text-2xl font-medium text-primary">
                {request?.giftTitle ?? "Contribuição simbólica"}
              </DialogTitle>
              <DialogDescription className="mt-1 text-sm text-muted-foreground">
                O pagamento é feito via PIX, direto para os noivos.
              </DialogDescription>
            </div>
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
            <div className="space-y-2">
              <Label htmlFor="pix-name">Seu nome</Label>
              <Input id="pix-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
              {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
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
            <Button variant="elegant" size="xl" className="w-full" onClick={goToPayment}>
              Gerar PIX
            </Button>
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
