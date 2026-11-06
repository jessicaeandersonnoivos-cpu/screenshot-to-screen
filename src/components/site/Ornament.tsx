import { cn } from "@/lib/utils";

/** Gold flourish with a small heart, inspired by the invitation. */
export function Ornament({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 28"
      className={cn("h-6 w-48 text-gold", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M120 20c-3-3-8-6-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-5 7-8 10Z" />
      <path d="M106 14C90 4 70 22 50 14S20 4 6 14" />
      <path d="M134 14c16-10 36 8 56 0s30-10 44 0" />
      <path d="M50 14c-6-6-14-4-14 1s7 6 10 2" />
      <path d="M190 14c6-6 14-4 14 1s-7 6-10 2" />
    </svg>
  );
}

export function Monogram({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1 font-display text-primary", className)}>
      J<span className="font-script text-[1.3em] leading-none text-gold-gradient">&amp;</span>A
    </span>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  className,
}: {
  eyebrow?: string;
  title: string;
  className?: string;
}) {
  return (
    <div className={cn("text-center", className)}>
      {eyebrow && <p className="font-script text-3xl text-gold md:text-4xl">{eyebrow}</p>}
      <h2 className="mt-1 text-3xl text-primary md:text-5xl">{title}</h2>
      <Ornament className="mx-auto mt-4" />
    </div>
  );
}
