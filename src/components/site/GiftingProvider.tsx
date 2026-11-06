import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import { PixDialog, type PixRequest } from "./PixDialog";
import { ContributionPopup } from "./ContributionPopup";

interface GiftingContextValue {
  openPix: (req: PixRequest) => void;
  openPopup: () => void;
}

const GiftingContext = createContext<GiftingContextValue | null>(null);

export function GiftingProvider({ children, enablePopup }: { children: ReactNode; enablePopup: boolean }) {
  const [pixRequest, setPixRequest] = useState<PixRequest | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);

  const openPix = useCallback((req: PixRequest) => {
    setPopupOpen(false);
    setPixRequest(req);
  }, []);
  const openPopup = useCallback(() => setPopupOpen(true), []);

  const value = useMemo(() => ({ openPix, openPopup }), [openPix, openPopup]);

  return (
    <GiftingContext.Provider value={value}>
      {children}
      {enablePopup && <ContributionPopup open={popupOpen} onOpenChange={setPopupOpen} autoOpen />}
      <PixDialog request={pixRequest} onClose={() => setPixRequest(null)} />
    </GiftingContext.Provider>
  );
}

export function useGifting() {
  const ctx = useContext(GiftingContext);
  if (!ctx) throw new Error("useGifting must be used inside GiftingProvider");
  return ctx;
}
