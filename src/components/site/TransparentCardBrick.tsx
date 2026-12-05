import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";

const formSchema = z.object({
  token: z.string().min(8).max(256),
  payment_method_id: z.string().regex(/^[a-z0-9_]{1,40}$/),
  installments: z.number().int().min(1).max(12),
});
export type CardSubmission = { cardToken: string; paymentMethodId: string; installments: number };
type Controller = { unmount(): void | Promise<void> };
type SDK = new (key: string, options: { locale: string }) => {
  bricks(): { create(type: "cardPayment", id: string, settings: {
    initialization: { amount: number };
    customization: { paymentMethods: { maxInstallments: number; types: { excluded: string[] } } };
    callbacks: { onReady(): void; onError(): void; onSubmit(data: unknown): Promise<void> };
  }): Promise<Controller> };
};
function getSDK(): SDK | undefined {
  return (window as unknown as { MercadoPago?: SDK }).MercadoPago;
}
let loading: Promise<SDK> | undefined;
function loadSDK(): Promise<SDK> {
  const existing = getSDK();
  if (existing) return Promise.resolve(existing);
  if (!loading) {
    loading = new Promise<SDK>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.async = true;
      script.onload = () => {
        const sdk = getSDK();
        if (sdk) resolve(sdk);
        else { script.remove(); reject(new Error("SDK indisponível")); }
      };
      script.onerror = () => { script.remove(); reject(new Error("SDK indisponível")); };
      document.head.appendChild(script);
    }).catch((error: unknown) => { loading = undefined; throw error; });
  }
  return loading;
}

export function TransparentCardBrick({ publicKey, amount, onSubmit }: {
  publicKey: string;
  amount: number;
  onSubmit: (data: CardSubmission) => Promise<void>;
}) {
  const id = "mp-card-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const submit = useRef(onSubmit);
  useEffect(() => { submit.current = onSubmit; }, [onSubmit]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const lifecycle = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    let disposed = false;
    let controller: Controller | undefined;
    let submitted = false;
    setReady(false);
    setFailed(false);
    const start = lifecycle.current.catch(() => {}).then(async () => {
      if (disposed) return;
      const MercadoPago = await loadSDK();
      if (disposed) return;
      const mp = new MercadoPago(publicKey, { locale: "pt-BR" });
      controller = await mp.bricks().create("cardPayment", id, {
        initialization: { amount },
        customization: { paymentMethods: { maxInstallments: 12, types: { excluded: ["debit_card", "prepaid_card"] } } } },
        callbacks: {
          onReady: () => { if (!disposed) setReady(true); },
          onError: () => { if (!disposed) setFailed(true); },
          onSubmit: async (raw) => {
            if (disposed || submitted) throw new Error("Envio indisponível.");
            const parsed = formSchema.safeParse(raw);
            if (!parsed.success) throw new Error("Dados de pagamento inválidos.");
            submitted = true;
            await submit.current({
              cardToken: parsed.data.token,
              paymentMethodId: parsed.data.payment_method_id,
              installments: parsed.data.installments,
            });
          },
        },
      });
    }).catch(() => { if (!disposed) setFailed(true); });
    lifecycle.current = start;
    return () => {
      disposed = true;
      lifecycle.current = start.then(async () => { await controller?.unmount(); }).catch(() => {});
    };
  }, [publicKey, amount, id]);
  return <div>
    {!ready && !failed && <p role="status">Carregando formulário seguro...</p>}
    {failed && <p role="alert">Não foi possível carregar ou processar o formulário. Verifique a situação da tentativa antes de repetir.</p>}
    <div id={id} />
  </div>;
}
