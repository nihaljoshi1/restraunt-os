"use server";

import { z } from "zod";
import { getStaff } from "@/lib/staff";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SaveResult =
  | { ok: true; id: string }
  | { ok: false; message: string };

const ItemSchema = z.object({
  id: z.string().regex(UUID_RE).nullable(),
  categoryId: z.string().regex(UUID_RE, "Choose a category"),
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  description: z.string().trim().max(400, "Description is too long"),
  priceRupees: z
    .string()
    .trim()
    .regex(/^\d{1,5}(\.\d{1,2})?$/, "Price must look like 349 or 349.50"),
  isVeg: z.boolean(),
  prepMinutes: z
    .number()
    .int("Prep time must be a whole number")
    .min(1, "Prep time must be at least 1 minute")
    .max(180, "Prep time is too long"),
  ingredients: z
    .array(z.string().trim().min(1).max(40, "An ingredient name is too long"))
    .max(30, "Too many ingredients"),
  isActive: z.boolean(),
  isAvailable: z.boolean(),
  sortOrder: z.number().int().min(0).max(999),
  allergensConfirmed: z.boolean(),
  allergens: z
    .array(
      z.object({
        allergenId: z.string().regex(UUID_RE),
        level: z.enum(["contains", "may_contain"]),
      })
    )
    .max(20),
});

export async function saveMenuItem(raw: unknown): Promise<SaveResult> {
  const staff = await getStaff();
  if (!staff || staff.role !== "owner") {
    return { ok: false, message: "Only the owner can do that." };
  }

  const parsed = ItemSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the form.",
    };
  }

  const d = parsed.data;
  const pricePaise = Math.round(parseFloat(d.priceRupees) * 100);
  if (pricePaise <= 0) return { ok: false, message: "Price must be above zero" };

  const allergenIds = d.allergens.map((a) => a.allergenId);
  if (new Set(allergenIds).size !== allergenIds.length) {
    return { ok: false, message: "An allergen was listed twice." };
  }

  const ingredients = Array.from(
    new Map(d.ingredients.map((i) => [i.toLowerCase(), i])).values()
  );

  const db = createAdminClient();
  const { data, error } = await db.rpc("owner_save_menu_item", {
    p_id: d.id,
    p_data: {
      category_id: d.categoryId,
      name: d.name,
      description: d.description,
      price_paise: pricePaise,
      ingredients,
      is_veg: d.isVeg,
      allergens_confirmed: d.allergensConfirmed,
      is_available: d.isAvailable,
      is_active: d.isActive,
      prep_minutes: d.prepMinutes,
      sort_order: d.sortOrder,
    },
    p_allergens: d.allergens.map((a) => ({
      allergen_id: a.allergenId,
      level: a.level,
    })),
  });

  if (error || !data) {
    console.error("owner_save_menu_item failed", error);
    return { ok: false, message: "Something went wrong. Try again." };
  }

  const result = data as { ok: boolean; id?: string; code?: string };
  if (!result.ok || !result.id) {
    return { ok: false, message: "That item no longer exists." };
  }

  return { ok: true, id: result.id };
}

const CategorySchema = z.object({
  id: z.string().regex(UUID_RE).nullable(),
  name: z.string().trim().min(1, "Name is required").max(40, "Name is too long"),
  sortOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "category";
}

export async function saveCategory(raw: unknown): Promise<SaveResult> {
  const staff = await getStaff();
  if (!staff || staff.role !== "owner") {
    return { ok: false, message: "Only the owner can do that." };
  }

  const parsed = CategorySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Please check the form.",
    };
  }

  const d = parsed.data;
  const db = createAdminClient();

  if (d.id) {
    const { error } = await db
      .from("categories")
      .update({ name: d.name, sort_order: d.sortOrder, is_active: d.isActive })
      .eq("id", d.id);

    if (error) {
      console.error("saveCategory update failed", error);
      return { ok: false, message: "Something went wrong. Try again." };
    }
    return { ok: true, id: d.id };
  }

  // New category: retry once with a random suffix if the slug is taken
  for (const slug of [
    slugify(d.name),
    `${slugify(d.name)}-${Math.random().toString(36).slice(2, 6)}`,
  ]) {
    const { data, error } = await db
      .from("categories")
      .insert({
        name: d.name,
        slug,
        sort_order: d.sortOrder,
        is_active: d.isActive,
      })
      .select("id")
      .single();

    if (!error && data) return { ok: true, id: (data as { id: string }).id };
    if (error && error.code !== "23505") {
      console.error("saveCategory insert failed", error);
      break;
    }
  }

  return { ok: false, message: "Something went wrong. Try again." };
}