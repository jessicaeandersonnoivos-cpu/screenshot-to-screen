import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import QRCode from "qrcode";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/wedding";
import { recoverTransparentPayment } from "@/lib/mercadopago-recovery.functions";
import { verifyMercadoPagoOrder } from "@/lib/mercadopago.functions";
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

export function TransparentPayment({ details, amount, publicKey, onBusyChange }: {
  details: PaymentDetails; amount: number; publicKey: string; onBusyChange: (busy: boolean) => void;
}) {
  const recoverFn = useServerFn(recoverTransparentPayment);
  const storageKey = "wedding:transparent:active-intent";
  const [restoring, setRestoring] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const verifyFn = useServerFn(verifyMercadoPagoOrder);
  const [status, setStatus] = useState<"pending" | "confirmed" | "cancelled">("pending");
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
  useEffect(() => {
    if (!receipt || status !== "pending") return;
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking || !active) return;
      checking = true;
      try {
        const result = await verifyFn({ data: { ref: receipt.txid } });
        if (active && result.found) setStatus(result.status);
      } catch { /* Keep pending when verification is unavailable. */ }
      finally { checking = false; }
    };
    void check();
    const timer = window.setInterval(check, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [receipt, status, verifyFn]);
  async function recover() {
    setRestoring(true);
    try {
      const saved = localStorage.getItem(storageKey);
      if (!saved) { setBlocked(false); return; }
      intent.current = saved;
      setBlocked(true);
      const result = await recoverFn({ data: { intentId: saved } });
      if (result.found) {
        setReceipt({ txid: result.txid, amount: result.amount });
        setStatus(result.status);
      } else {
        setError("Tentativa anterior sem confirmação. Consulte os noivos antes de pagar novamente.");
      }
    } catch {
      setBlocked(true);
      setError("Não foi possível recuperar a tentativa. Não faça outro pagamento.");
    } finally { setRestoring(false); }
  }
  useEffect(() => { void recover(); }, []);
  function reserveIntent() {
    const saved = localStorage.getItem(storageKey);
    if (saved && saved !== intent.current) throw new Error("Existe uma tentativa anterior.");
    const id = intent.current ?? crypto.randomUUID();
    localStorage.setItem(storageKey, id);
    intent.current = id;
    return id;
  }
  function clearTerminal() {
    if (status === "pending" || !receipt) return;
    if (localStorage.getItem(storageKey) === intent.current) localStorage.removeItem(storageKey);
    intent.current = null;
    setReceipt(null); setQr(""); setMethod(null); setStatus("pending"); setBlocked(false); setError("");
  }
  async function pix() {
    if (lock.current || blocked || restoring) return;
    lock.current = true; onBusyChange(true);
    setBusy(true); setError("");
    try {
      const result = await pixFn({ data: { ...details, intentId: reserveIntent() } });
      setReceipt(result);
    } catch {
      setError("Não foi possível gerar o PIX. Repita a mesma solicitação ou verifique a tentativa.");
    } finally { setBusy(false); lock.current = false; onBusyChange(false); }
  }
  async function card(data: CardSubmission) {
    if (lock.current || intent.current || blocked || restoring) throw new Error("Tentativa já iniciada.");
    lock.current = true; onBusyChange(true); setBusy(true); setError("");
    try {
      const result = await cardFn({ data: { ...details, ...data, intentId: reserveIntent() } });
      setReceipt(result);
    } catch {
      setError("Não foi possível verificar o pagamento. Não repita antes de conferir a tentativa.");
      throw new Error("Pagamento não verificado.");
    } finally { setBusy(false); lock.current = false; onBusyChange(false); }
  }
  return <div className="space-y-4">
    <p className="text-center font-display text-xl text-primary">{formatBRL(receipt?.amount ?? amount)}</p>
    {restoring && <p role="status">Verificando tentativa anterior...</p>}
    {blocked && !receipt && !restoring && <Button onClick={recover}>Consultar tentativa anterior</Button>}
    {!method && !blocked && !restoring && !receipt && <div className="grid grid-cols-2 gap-2">
      <Button variant="outline" onClick={() => setMethod("pix")}>PIX</Button>
      <Button variant="outline" onClick={() => setMethod("card")}>Cartão de crédito</Button>
    </div>}
    {method === "pix" && !blocked && !restoring && !receipt && <Button className="w-full" disabled={busy} onClick={pix}>{busy ? "Gerando..." : "Gerar PIX"}</Button>}
    {method === "card" && !blocked && !restoring && !receipt && <TransparentCardBrick publicKey={publicKey} amount={amount} onSubmit={card}/>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {receipt && <div className="space-y-3 text-center">
      {status === "pending" && qr && <img src={qr} alt="QR Code PIX" className="mx-auto w-56"/>}
      {status === "pending" && receipt.qrCode && <><textarea readOnly value={receipt.qrCode} className="w-full rounded border p-2 text-xs"/><Button onClick={() => navigator.clipboard.writeText(receipt.qrCode!)}>Copiar PIX</Button></>}
      <p role="status">{status === "confirmed" ? "Pagamento confirmado! Muito obrigado pelo carinho." : status === "cancelled" ? "Pagamento cancelado ou expirado. Confira a situação antes de tentar novamente." : "Pagamento aguardando confirmação."}</p>
      <p className="text-xs">Referência: {receipt.txid}</p>
      {status !== "pending" && <Button variant="outline" onClick={clearTerminal}>Encerrar tentativa</Button>}
    </div>}
    {method && !intent.current && !busy && <Button variant="ghost" onClick={() => setMethod(null)}>Voltar</Button>}
  </div>;
}
