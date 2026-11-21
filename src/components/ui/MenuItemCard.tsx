import Image from "next/image";
import type { ReactNode } from "react";
import { Clock, Ban } from "lucide-react";
import { Card } from "@/components/ui/Card";
import {
  AllergenTag,
  AllergenUnconfirmed,
  type AllergenLevel,
} from "@/components/ui/AllergenTag";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

export function VegMark({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      role="img"
      aria-label={isVeg ? "Vegetarian" : "Non-vegetarian"}
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-[3px] border-2",
        isVeg ? "border-green-500" : "border-orange-600"
      )}
    >
      {isVeg ? (
        <span className="size-1.5 rounded-full bg-green-500" />
      ) : (
        <span className="size-0 border-x-4 border-b-[7px] border-x-transparent border-b-orange-600" />
      )}
    </span>
  );
}

type MenuItemCardProps = {
  name: string;
  description: string;
  pricePaise: number;
  imageUrl?: string | null;
  isVeg: boolean;
  isAvailable: boolean;
  prepMinutes: number;
  ingredients: string[];
  allergens: { name: string; level: AllergenLevel }[];
  allergensConfirmed: boolean;
  action?: ReactNode; // add-to-cart button gets injected here in Phase 1
};

export function MenuItemCard({
  name,
  description,
  pricePaise,
  imageUrl,
  isVeg,
  isAvailable,
  prepMinutes,
  ingredients,
  allergens,
  allergensConfirmed,
  action,
}: MenuItemCardProps) {
  return (
    <Card className={cn("flex gap-4 p-4", !isAvailable && "opacity-60")}>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2">
          <VegMark isVeg={isVeg} />
          <h3 className="font-display text-lg leading-tight">{name}</h3>
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm text-muted">{description}</p>

        <div className="mt-2 flex items-center gap-3 text-sm">
          <span className="font-medium text-brand">{formatPrice(pricePaise)}</span>
          <span className="inline-flex items-center gap-1 text-muted">
            <Clock aria-hidden className="size-3.5" />
            {prepMinutes} min
          </span>
        </div>

        {ingredients.length > 0 && (
          <p className="mt-2 line-clamp-2 text-xs text-muted first-letter:uppercase">
            Ingredients: {ingredients.join(", ")}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {!allergensConfirmed ? (
            <AllergenUnconfirmed />
          ) : allergens.length > 0 ? (
            allergens.map((a) => (
              <AllergenTag key={a.name} name={a.name} level={a.level} />
            ))
          ) : (
            <span className="text-xs text-muted">No declared allergens</span>
          )}
        </div>

        <div className="mt-4">
          {isAvailable ? (
            action
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted">
              <Ban aria-hidden className="size-4" />
              Sold out
            </span>
          )}
        </div>
      </div>

      <div className="relative size-28 shrink-0 self-start overflow-hidden rounded-btn bg-raised">
        {imageUrl ? (
          <Image src={imageUrl} alt={name} fill sizes="112px" className="object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center font-display text-3xl text-brand/60">
            {name.charAt(0)}
          </div>
        )}
      </div>
    </Card>
  );
}