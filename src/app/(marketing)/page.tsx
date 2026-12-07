import Image from "next/image";
import type { Metadata } from "next";
import { Flame, QrCode, Receipt, UtensilsCrossed } from "lucide-react";
import { brand } from "@/lib/brand";
import { site, siteImages } from "@/lib/site";
import { getSignatureDishes } from "@/lib/public-menu";
import { formatPrice } from "@/lib/format";
import { Reveal } from "@/components/marketing/Reveal";

// A fictional brand should not appear in search results as if it were real.
export const metadata: Metadata = {
  title: `${brand.name} | ${brand.tagline}`,
  description: site.heroSub,
  robots: { index: false, follow: false },
};

const STEPS = [
  {
    Icon: QrCode,
    title: "Scan",
    text: "Point your phone camera at the code on your table. No app, no sign-up.",
  },
  {
    Icon: UtensilsCrossed,
    title: "Choose",
    text: "See every dish with its ingredients and allergens. Add notes for the kitchen.",
  },
  {
    Icon: Flame,
    title: "Watch it cook",
    text: "Follow your order live, from the moment the kitchen accepts it. Call a waiter any time.",
  },
  {
    Icon: Receipt,
    title: "Pay when ready",
    text: "Ask for the bill at the table and pay by UPI or cash, whenever you like.",
  },
];

export default async function HomePage() {
  const dishes = await getSignatureDishes(3);

  return (
    <main>
      {/* Hero */}
      <section className="relative isolate flex min-h-[88dvh] items-end overflow-hidden">
        {siteImages.hero && (
          <Image
            src={siteImages.hero}
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover"
          />
        )}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_20%,rgba(200,169,106,0.18),transparent_60%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-t from-canvas via-canvas/70 to-canvas/20"
        />

        <div className="mx-auto w-full max-w-6xl px-6 pb-20 pt-40">
          <Reveal>
            <p className="text-sm uppercase tracking-[0.25em] text-brand">
              {site.eyebrow}
            </p>
            <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.05] sm:text-7xl">
              {site.heroLine}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted">{site.heroSub}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <a
                href="#signature"
                className="inline-flex min-h-[var(--tap-min)] items-center rounded-btn bg-brand px-7 font-semibold text-brand-fg"
              >
                See what we cook
              </a>
              <a
                href="#how"
                className="inline-flex min-h-[var(--tap-min)] items-center rounded-btn border border-line bg-canvas/60 px-7 backdrop-blur"
              >
                How ordering works
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Story */}
      <section id="story" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <h2 className="font-display text-4xl leading-tight sm:text-5xl">
              {site.storyTitle}
            </h2>
            <div className="mt-6 space-y-4 text-lg text-muted">
              {site.storyParagraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="relative aspect-[4/3] overflow-hidden rounded-card border border-line bg-surface">
              {siteImages.story ? (
                <Image
                  src={siteImages.story}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
              ) : (
                <div
                  aria-hidden
                  className="flex size-full items-center justify-center bg-[radial-gradient(ellipse_at_50%_40%,rgba(200,169,106,0.22),transparent_65%)] font-display text-8xl text-brand/40"
                >
                  E&amp;O
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Signature dishes */}
      <section
        id="signature"
        className="scroll-mt-20 border-y border-line bg-surface/40 py-24"
      >
        <div className="mx-auto max-w-6xl px-6">
          <Reveal>
            <h2 className="font-display text-4xl sm:text-5xl">Signature dishes</h2>
            <p className="mt-3 max-w-xl text-muted">
              A small selection from tonight&apos;s menu. Every dish lists its
              ingredients and allergens when you order.
            </p>
          </Reveal>

          {dishes.length === 0 ? (
            <p className="mt-10 text-muted">The menu is being updated. Please check back soon.</p>
          ) : (
            <ul className="mt-12 grid gap-6 md:grid-cols-3">
              {dishes.map((dish, i) => (
                <li key={dish.id}>
                  <Reveal delay={i * 0.1}>
                    <article className="overflow-hidden rounded-card border border-line bg-surface">
                      <div className="relative aspect-[4/5] bg-raised">
                        {dish.imageUrl ? (
                          <Image
                            src={dish.imageUrl}
                            alt={dish.name}
                            fill
                            sizes="(min-width: 768px) 33vw, 100vw"
                            className="object-cover"
                          />
                        ) : (
                          <div
                            aria-hidden
                            className="flex size-full items-center justify-center bg-[radial-gradient(ellipse_at_50%_40%,rgba(200,169,106,0.18),transparent_65%)] font-display text-7xl text-brand/50"
                          >
                            {dish.name.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <div className="flex items-baseline justify-between gap-4">
                          <h3 className="font-display text-xl">{dish.name}</h3>
                          <span className="shrink-0 text-brand">
                            {formatPrice(dish.pricePaise)}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-3 text-sm text-muted">
                          {dish.description}
                        </p>
                      </div>
                    </article>
                  </Reveal>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* How ordering works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-24">
        <Reveal>
          <h2 className="font-display text-4xl sm:text-5xl">
            Order from your table
          </h2>
          <p className="mt-3 max-w-xl text-muted">
            Every table has its own code. Here is what happens after you scan
            it.
          </p>
        </Reveal>

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ Icon, title, text }, i) => (
            <li key={title}>
              <Reveal delay={i * 0.08}>
                <div className="h-full rounded-card border border-line bg-surface p-6">
                  <span className="flex size-11 items-center justify-center rounded-full bg-raised text-brand">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h3 className="mt-5 font-display text-xl">
                    {i + 1}. {title}
                  </h3>
                  <p className="mt-2 text-sm text-muted">{text}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      {/* Closing call to action */}
      <section className="border-t border-line">
        <div className="mx-auto max-w-3xl px-6 py-24 text-center">
          <Reveal>
            <h2 className="font-display text-4xl sm:text-5xl">
              Hungry? Scan the code on your table.
            </h2>
            <p className="mt-4 text-muted">
              Your waiter is always a tap away if you would rather talk to a
              person.
            </p>
          </Reveal>
        </div>
      </section>
    </main>
  );
}