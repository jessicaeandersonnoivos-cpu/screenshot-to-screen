import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { settingsQuery } from "@/lib/wedding";
import floral from "@/assets/floral-corner.png";
import { Monogram, Ornament } from "./Ornament";

export function SiteFooter() {
  const { data: settings } = useQuery(settingsQuery);
  const text =
    settings?.footer_text ??
    "Estamos preparando tudo com muito amor para viver este dia ao lado das pessoas que fazem parte da nossa história. A sua presença será um presente inesquecível!";

  return (
    <footer className="relative mt-24 overflow-hidden border-t border-border/60 bg-card/60">
      <img
        src={floral}
        alt=""
        aria-hidden="true"
        loading="lazy"
        width={640}
        height={640}
        className="pointer-events-none absolute -bottom-16 -left-16 w-56 -rotate-90 opacity-80 md:w-72"
      />
      <img
        src={floral}
        alt=""
        aria-hidden="true"
        loading="lazy"
        width={640}
        height={640}
        className="pointer-events-none absolute -bottom-16 -right-16 w-56 rotate-180 opacity-80 md:w-72"
      />
      <div className="relative mx-auto max-w-2xl px-6 py-20 text-center">
        <Ornament className="mx-auto" />
        <p className="mt-6 font-serif text-xl italic leading-relaxed text-foreground md:text-2xl">{text}</p>
        <p className="mt-8 font-script text-4xl text-gold">Com amor,</p>
        <p className="mt-1 font-display text-xl text-primary md:text-2xl">
          {settings ? `${settings.bride_name} & ${settings.groom_name}` : "Jéssica & Anderson"}
        </p>
        <div className="mt-10 text-3xl">
          <Monogram />
        </div>
        <Link
          to="/admin"
          className="mt-8 inline-block text-[0.65rem] uppercase tracking-[0.25em] text-muted-foreground/70 hover:text-primary"
        >
          Área dos noivos
        </Link>
      </div>
    </footer>
  );
}
