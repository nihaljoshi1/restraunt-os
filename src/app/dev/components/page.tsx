import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatusBadge, type BadgeStatus } from "@/components/ui/StatusBadge";
import {
  AllergenTag,
  AllergenUnconfirmed,
} from "@/components/ui/AllergenTag";
import { MenuItemCard } from "@/components/ui/MenuItemCard";
import { DemoTimer } from "./DemoTimer";

const statuses: BadgeStatus[] = [
  "new",
  "preparing",
  "ready",
  "late",
  "served",
  "cancelled",
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-2xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="font-display text-4xl text-brand">Component kit</h1>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button size="lg">Large</Button>
        </div>
      </Section>

      <Section title="Status badges">
        <div className="flex flex-wrap gap-3">
          {statuses.map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </Section>

      <Section title="Allergen tags">
        <div className="flex flex-wrap gap-2">
          <AllergenTag name="Milk" />
          <AllergenTag name="Tree nuts" />
          <AllergenTag name="Sesame" level="may_contain" />
          <AllergenUnconfirmed />
        </div>
      </Section>

      <Section title="Timers (3, 12 and 25 minutes ago)">
        <div className="flex flex-wrap gap-8">
          <DemoTimer minutesAgo={3} size="lg" />
          <DemoTimer minutesAgo={12} size="lg" />
          <DemoTimer minutesAgo={25} size="lg" />
        </div>
      </Section>

      <Section title="Menu item cards">
        <div className="space-y-4">
          <MenuItemCard
            name="Butter Chicken Royale"
            description="Tandoor-roasted chicken in a slow-cooked tomato and cream gravy."
            pricePaise={52900}
            isVeg={false}
            isAvailable
            prepMinutes={20}
            ingredients={["chicken", "tomato", "cream", "butter", "cashew"]}
            allergens={[
              { name: "Milk", level: "contains" },
              { name: "Tree nuts", level: "contains" },
              { name: "Sesame", level: "may_contain" },
            ]}
            allergensConfirmed
            action={<Button>Add</Button>}
          />
          <MenuItemCard
            name="Slow Dal Makhani"
            description="Black lentils simmered for twelve hours with butter and cream."
            pricePaise={36900}
            isVeg
            isAvailable={false}
            prepMinutes={10}
            ingredients={["black lentils", "butter", "cream"]}
            allergens={[{ name: "Milk", level: "contains" }]}
            allergensConfirmed
          />
          <MenuItemCard
            name="Chef's Special"
            description="Changes daily."
            pricePaise={45900}
            isVeg
            isAvailable
            prepMinutes={15}
            ingredients={[]}
            allergens={[]}
            allergensConfirmed={false}
            action={<Button>Add</Button>}
          />
        </div>
      </Section>

      <Section title="Kitchen surface preview">
        <div
          data-surface="kitchen"
          className="rounded-card border border-line bg-canvas p-5 text-ink"
        >
          <Card className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-muted">Order</p>
                <p className="text-5xl font-semibold tabular-nums">#142</p>
                <p className="mt-1 text-xl">Table 7</p>
              </div>
              <div className="flex flex-col items-end gap-3">
                <StatusBadge status="preparing" size="lg" />
                <DemoTimer minutesAgo={12} size="lg" />
              </div>
            </div>
            <ul className="mt-5 space-y-2 text-xl">
              <li>2x Butter Chicken Royale</li>
              <li>3x Butter Naan</li>
              <li>1x Dark Chocolate Fondant (no nuts)</li>
            </ul>
            <Button size="lg" className="mt-6 w-full">
              Mark ready
            </Button>
          </Card>
        </div>
      </Section>
    </main>
  );
}