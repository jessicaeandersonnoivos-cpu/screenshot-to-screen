import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Heart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { settingsQuery } from "@/lib/wedding";
import floral from "@/assets/floral-corner.png";
import { Ornament } from "./Ornament";

const SEEN_KEY = "ja-popup-seen";

export function ContributionPopup({
  open,
  onOpenChange,
  autoOpen,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  autoOpen?: boolean;
}) {
  const navigate = useNavigate();
  const { data: settings } = useQuery(settingsQuery);

  useEffect(() => {
    if (!autoOpen) return;
    if (sessionStorage.getItem(SEEN_KEY)) return;
    const t = setTimeout(() => {
      sessionStorage.setItem(SEEN_KEY, "1");
      onOpenChange(true);
    }, 1400);
    return () => clearTimeout(t);
  }, [autoOpen, onOpenChange]);

  const text =
    settings?.popup_text ??
    "Nosso maior presente é ter você conosco neste dia tão especial! Mas, se desejar contribuir simbolicamente para a realização do nosso sonho, ficaremos muito felizes com o seu carinho e apoio. Toda contribuição será recebida com muito amor e gratidão!";

  // Split into sentences-groups for a gentle rhythm
  const [first, ...rest] = text.split(/(?<=!)\s+/);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md overflow-hidden rounded-2xl border-gold-soft bg-card p-0 sm:rounded-2xl">
        <img
          src={floral}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 w-40 opacity-90"
          width={640}
          height={640}
        />
        <img
          src={floral}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -right-10 w-40 rotate-180 opacity-90"
          width={640}
          height={640}
        />
        <div className="relative px-8 pb-8 pt-14 text-center">
          <Heart className="mx-auto size-6 text-gold" strokeWidth={1.3} />
          <DialogTitle className="mt-3 font-serif text-2xl font-medium leading-snug text-primary">
            {first}
          </DialogTitle>
          <Ornament className="mx-auto my-4 w-36" />
          <DialogDescription asChild>
            <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              {rest.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </DialogDescription>
          <div className="mt-7 flex flex-col gap-3">
            <Button
              variant="elegant"
              size="xl"
              onClick={() => {
                onOpenChange(false);
                navigate({ to: "/presentes" });
              }}
            >
              Quero ajudar
            </Button>
            <Button variant="outline-elegant" size="xl" onClick={() => onOpenChange(false)}>
              Continuar para o convite
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
