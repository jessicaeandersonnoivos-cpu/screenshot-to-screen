import { Gift } from "lucide-react";

import { useGifting } from "./GiftingProvider";

/** Lets guests reopen the contribution invitation at any time. */
export function FloatingGiftButton() {
  const { openPopup } = useGifting();
  return (
    <button
      type="button"
      onClick={openPopup}
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-gold-soft bg-card/95 px-4 py-3 font-display text-[0.65rem] uppercase tracking-[0.2em] text-primary shadow-soft backdrop-blur transition hover:-translate-y-0.5"
    >
      <Gift className="size-4 text-gold" strokeWidth={1.5} />
      Presentear
    </button>
  );
}
