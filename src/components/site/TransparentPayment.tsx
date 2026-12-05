import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/wedding";
import { createTransparentPix } from "@/lib/mercadopago-pix.functions";
import { createTransparentCard } from "@/lib/mercadopago-card.functions";
import { TransparentCardBrick, type CardSubmission } from "./TransparentCardBrick";

export type PaymentDetails = {
  giftId: string | null;
  customAmount?: number | undefined;
  kind: "gift" | "contribution";
  guestName: string;
  guestEmail: string;
  guestMessage?: string | undefined;
};

export function TransparentPayment({ details, amount, publicKey }: {
  details: PaymentDetails; amount: number; publicKey: string;
}) {
  const pixFn = useServerFn(createTransparentPix);
  const cardFn = useServerFn(createTransparentCard);
  const [method, setMethod] = useState<"pix" | "card" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ txid: string; amount: number; qrCode?: string } | null>(null);
  const [qr, setQr] = useState("");
  const lock = useRef(false);
  const intent = useRef<string | null>(null);
  useEffect(() => {
    if (!receipt?.qrCode) return;
    let active = true;
    QRCode.toDataURL(receipt.qrCode, { width: 320, margin: 2 })
      .then(value => { if (active) setQr(value); })
      .catch(() => {});
    return () => { active = false; };
  }, [receipt]);
  async function pix() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError("");
    intent.current ??= crypto.randomUUID();
    try {
      const result = await pixFn({ data: { ...details, intentId: intent.current } });
      setReceipt(result);
    } catch {
      setError("Não foi possível gerar o PIX. Repita a mesma solicitação ou verifique a tentativa.");
    } finally { setBusy(false); lock.current = false; }
  }
  async function card(data: CardSubmission) {
    if (lock.current || intent.current) throw new Error("Tentativa já iniciada.");
    lock.current = true; setBusy(true); setError("");
    intent.current = crypto.randomUUID();
    try {
      const result = await cardFn({ data: { ...details, ...data, intentId: intent.current } });
      setReceipt(result);
    } catch {
      setError("Não foi possível verificar o pagamento. Não repita antes de conferir a tentativa.");
      throw new Error("Pagamento não verificado.");
    } finally { setBusy(false); lock.current = false; }
  }
  return <div className="space-y-4">
    <p className="text-center font-display text-xl text-primary">{formatBRL(amount)}</p>
    {!method && <div className="grid grid-cols-2 gap-2">
      <Button variant="outline" onClick={() => setMethod("pix")}>PIX</Button>
      <Button variant="outline" onClick={() => setMethod("card")}>Cartão de crédito</Button>
    </div>}
    {method === "pix" && !receipt && <Button className="w-full" disabled={busy} onClick={pix}>{busy ? "Gerando..." : "Gerar PIX"}</Button>}
    {method === "card" && !receipt && <TransparentCardBrick publicKey={publicKey} amount={amount} onSubmit={card}/>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {receipt && <div className="space-y-3 text-center">
      {qr && <img src={qr} alt="QR Code PIX" className="mx-auto w-56"/>}
      {receipt.qrCode && <><textarea readOnly value={receipt.qrCode} className="w-full rounded border p-2 text-xs"/><Button onClick={() => navigator.clipboard.writeText(receipt.qrCode!)}>Copiar PIX</Button></>}
      <p>Pagamento aguardando confirmação.</p>
      <p className="text-xs">Referência: {receipt.txid}</p>
    </div>}
    {method && !intent.current && !busy && <Button variant="ghost" onClick={() => setMethod(null)}>Voltar</Button>}
  </div>;
}
