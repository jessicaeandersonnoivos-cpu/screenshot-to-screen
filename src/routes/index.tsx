import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarHeart, Clock, Gift, MapPin, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Countdown } from "@/components/site/Countdown";
import { Ornament, SectionTitle } from "@/components/site/Ornament";
import {
  formatDateBR,
  formatWeddingDate,
  formatWeddingDateShort,
  formatWeddingTime,
  mapsUrl,
  mapsUrlFor,
  settingsQuery,
} from "@/lib/wedding";
import heroArch from "@/assets/hero-arch.jpg";
import floral from "@/assets/floral-corner.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Jéssica & Anderson · Nosso Casamento" },
      {
        name: "description",
        content:
          "Guiados por Deus e abençoados por nossas famílias. Celebre conosco o casamento de Jéssica e Anderson na Pousada Saveiro.",
      },
      { property: "og:title", content: "Jéssica & Anderson · Nosso Casamento" },
      {
        property: "og:description",
        content: "Com muita alegria, convidamos você para celebrar conosco o início de uma nova história de amor.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: Index,
});

function Index() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  const hasReception = Boolean(s.reception_venue || s.reception_address || s.reception_details);

  return (
    <main>
      {/* Invitation */}
      <section className="relative overflow-hidden">
        <img
          src={floral}
          alt=""
          aria-hidden="true"
          width={640}
          height={640}
          className="pointer-events-none absolute -left-12 -top-6 w-44 animate-fade opacity-90 md:w-80"
        />
        <img
          src={floral}
          alt=""
          aria-hidden="true"
          width={640}
          height={640}
          className="pointer-events-none absolute -right-12 -top-6 w-44 -scale-x-100 animate-fade opacity-90 md:w-80"
        />

        <div className="relative mx-auto max-w-4xl px-4 pb-16 pt-10 text-center md:pt-16">
          <div className="relative mx-auto w-full max-w-xl animate-rise">
            <img
              src={heroArch}
              alt="Ilustração em aquarela de um arco florido com ciprestes e cadeiras douradas"
              width={1280}
              height={1280}
              className="mx-auto w-full [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_75%)]"
            />
          </div>

          <p className="-mt-6 animate-rise font-serif text-xl italic text-foreground [animation-delay:200ms] md:text-2xl">
            {s.hero_quote}
          </p>

          <h1 className="mt-5 animate-rise font-display text-4xl font-normal leading-tight text-primary [animation-delay:350ms] sm:text-6xl md:text-7xl">
            {s.bride_name.toUpperCase()}
            <span className="mx-2 inline-block font-script text-5xl normal-case text-gold-gradient sm:mx-4 sm:text-7xl md:text-8xl">
              &amp;
            </span>
            {s.groom_name.toUpperCase()}
          </h1>

          <Ornament className="mx-auto mt-6 animate-fade [animation-delay:500ms]" />

          <p className="mx-auto mt-6 max-w-xl animate-rise text-lg leading-relaxed text-foreground/85 [animation-delay:600ms]">
            {s.invite_text}
          </p>

          <div className="mx-auto mt-10 grid max-w-2xl animate-rise grid-cols-1 gap-6 [animation-delay:750ms] sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-gold-soft">
            <div className="px-6">
              <p className="font-display text-2xl tracking-[0.25em] text-primary">
                {formatWeddingDateShort(s.wedding_at)}
              </p>
              <p className="mt-1 text-muted-foreground">às {formatWeddingTime(s.wedding_at)}</p>
            </div>
            <div className="px-6">
              <p className="font-serif text-2xl font-semibold text-primary">{s.ceremony_venue}</p>
              <p className="mt-1 text-muted-foreground">{s.ceremony_address}</p>
            </div>
          </div>

          <div className="mt-12 flex animate-rise justify-center [animation-delay:900ms]">
            <Countdown target={s.wedding_at} />
          </div>

          <div className="mt-10 flex animate-rise flex-col items-center justify-center gap-3 [animation-delay:1000ms] sm:flex-row">
            <Button asChild variant="elegant" size="xl">
              <Link to="/confirmar-presenca">Confirmar presença</Link>
            </Button>
            <Button asChild variant="outline-elegant" size="xl">
              <Link to="/presentes">Lista de presentes</Link>
            </Button>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            Confirme a sua presença até <strong className="text-primary">{formatDateBR(s.rsvp_deadline)}</strong>.
          </p>
        </div>
      </section>

      {/* Location */}
      <section className="mx-auto max-w-5xl px-4 py-20">
        <SectionTitle eyebrow="Venha celebrar" title="Onde será o nosso grande dia?" />
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <article className="paper-card p-8 text-center">
            <p className="font-display text-xs uppercase tracking-[0.3em] text-gold">Cerimônia</p>
            <h3 className="mt-3 text-3xl text-primary">{s.ceremony_venue}</h3>
            <div className="mt-5 space-y-2 text-muted-foreground">
              <p className="flex items-center justify-center gap-2">
                <CalendarHeart className="size-4 text-gold" strokeWidth={1.5} />
                {formatWeddingDate(s.wedding_at)}
              </p>
              <p className="flex items-center justify-center gap-2">
                <Clock className="size-4 text-gold" strokeWidth={1.5} />
                às {formatWeddingTime(s.wedding_at)}
              </p>
              <p className="flex items-center justify-center gap-2">
                <MapPin className="size-4 text-gold" strokeWidth={1.5} />
                {s.ceremony_address}
              </p>
            </div>
            <Button asChild variant="outline-elegant" size="lg" className="mt-7">
              <a href={mapsUrl(s)} target="_blank" rel="noreferrer">
                <MapPin /> Abrir no Google Maps
              </a>
            </Button>
          </article>

          <article className="paper-card p-8 text-center">
            <p className="font-display text-xs uppercase tracking-[0.3em] text-gold">Recepção</p>
            {hasReception ? (
              <>
                <h3 className="mt-3 text-3xl text-primary">{s.reception_venue ?? "Recepção"}</h3>
                <div className="mt-5 space-y-2 text-muted-foreground">
                  {s.reception_address && (
                    <p className="flex items-center justify-center gap-2">
                      <MapPin className="size-4 text-gold" strokeWidth={1.5} />
                      {s.reception_address}
                    </p>
                  )}
                  {s.reception_details && <p className="whitespace-pre-line">{s.reception_details}</p>}
                </div>
                {(s.reception_address || s.reception_venue) && (
                  <Button asChild variant="outline-elegant" size="lg" className="mt-7">
                    <a
                      href={mapsUrlFor([s.reception_venue, s.reception_address].filter(Boolean).join(", "))}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MapPin /> Abrir no Google Maps
                    </a>
                  </Button>
                )}
              </>
            ) : (
              <>
                <h3 className="mt-3 text-3xl text-primary">Em breve</h3>
                <p className="mx-auto mt-5 max-w-xs text-muted-foreground">
                  Estamos preparando os detalhes da recepção com muito carinho. Volte em breve para conferir!
                </p>
                <Sparkles className="mx-auto mt-6 size-6 text-gold" strokeWidth={1.3} />
              </>
            )}
          </article>
        </div>
      </section>

      {/* Gifts teaser */}
      <section className="mx-auto max-w-4xl px-4 py-10">
        <div className="paper-card relative overflow-hidden px-6 py-14 text-center md:px-16">
          <img
            src={floral}
            alt=""
            aria-hidden="true"
            loading="lazy"
            width={640}
            height={640}
            className="pointer-events-none absolute -right-14 -top-14 w-44 -scale-x-100 opacity-70"
          />
          <Gift className="mx-auto size-8 text-gold" strokeWidth={1.2} />
          <h2 className="mt-4 text-3xl text-primary md:text-4xl">Presentes com significado</h2>
          <p className="mx-auto mt-4 max-w-lg leading-relaxed text-muted-foreground">{s.gifts_intro}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild variant="elegant" size="xl">
              <Link to="/presentes">Ver lista de presentes</Link>
            </Button>
            <Button asChild variant="outline-elegant" size="xl">
              <Link to="/contribuir">Contribuir com amor</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
