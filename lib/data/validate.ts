import { codeKey, normaliseName, tidy } from "@/lib/text";
import { parseWhatsAppNumber } from "@/lib/phone";
import { PER_KG_LABEL } from "@/lib/weight";
import type {
  BannerInput,
  Catalogue,
  CategoryInput,
  HomeSectionInput,
  ProductInput,
  SettingsInput,
} from "./types";
import { viewOf } from "./view";

/** Field name -> message. Empty when everything is fine. Used by the forms and again by the store. */
export type FieldErrors = Record<string, string>;

export const LIMITS = { name: 120, label: 40, code: 40, description: 1000, title: 60, disclaimer: 300 };

export function validateProduct(input: ProductInput, catalogue: Catalogue): FieldErrors {
  const errors: FieldErrors = {};
  const view = viewOf(catalogue);
  if (!tidy(input.name)) errors.name = "Enter the product name";
  else if (tidy(input.name).length > LIMITS.name) errors.name = `Keep the name under ${LIMITS.name} letters`;
  if (!view.category.has(input.category_id)) errors.category_id = "Choose a category";
  if (input.description.length > LIMITS.description)
    errors.description = `Keep the description under ${LIMITS.description} letters`;
  if (input.variants.length === 0) errors.variants = "Add at least one size";

  const usedElsewhere = new Map(
    catalogue.variants
      .filter((v) => !input.id || v.product_id !== input.id)
      .map((v) => [codeKey(v.code), v.product_id]),
  );
  const codes = new Set<string>();
  const labels = new Set<string>();
  input.variants.forEach((v, i) => {
    const code = codeKey(v.code);
    if (!code) errors[`variants.${i}.code`] = "Enter a product code";
    else if (code.length > LIMITS.code) errors[`variants.${i}.code`] = "This code is too long";
    else if (codes.has(code)) errors[`variants.${i}.code`] = "This code is used twice on this product";
    else if (usedElsewhere.has(code)) {
      const other = view.product.get(usedElsewhere.get(code)!);
      errors[`variants.${i}.code`] = `This code is already used by ${other?.name ?? "another product"}`;
    }
    codes.add(code);

    const label = normaliseName(v.loose ? PER_KG_LABEL : v.label);
    if (!label && input.variants.length > 1) errors[`variants.${i}.label`] = "Enter the size, like 500 g";
    else if (label.length > LIMITS.label) errors[`variants.${i}.label`] = "Keep the size short";
    else if (label && labels.has(label)) errors[`variants.${i}.label`] = "This size is listed twice";
    labels.add(label);

    if (v.price !== null && (!Number.isInteger(v.price) || v.price <= 0))
      errors[`variants.${i}.price`] = "Enter a price above 0, or leave it blank for price on request";
  });
  return errors;
}

export function validateCategory(input: CategoryInput, catalogue: Catalogue): FieldErrors {
  const errors: FieldErrors = {};
  const name = normaliseName(input.name);
  if (!name) errors.name = "Enter the category name";
  else if (name.length > LIMITS.title) errors.name = `Keep the name under ${LIMITS.title} letters`;
  else if (
    catalogue.categories.some(
      (c) => c.id !== input.id && c.parent_id === input.parent_id && normaliseName(c.name) === name,
    )
  )
    errors.name = "There is already a category with this name";

  if (input.parent_id !== null) {
    const view = viewOf(catalogue);
    const parent = view.category.get(input.parent_id);
    if (!parent || parent.parent_id !== null || parent.id === input.id)
      errors.parent_id = "Choose a main category";
    else if (input.id && (view.children.get(input.id)?.length ?? 0) > 0)
      errors.parent_id = "This category has subcategories, so it can't go inside another one";
  }
  return errors;
}

export function validateSection(input: HomeSectionInput): FieldErrors {
  const title = tidy(input.title);
  if (!title) return { title: "Enter a title for the section" };
  if (title.length > LIMITS.title) return { title: `Keep the title under ${LIMITS.title} letters` };
  return {};
}

/** Only pages on this site or secure web addresses, never "javascript:" links. */
export function isSafeLink(link: string): boolean {
  if (/^\/(?![/\\])/.test(link)) return !/\s/.test(link);
  try {
    return new URL(link).protocol === "https:";
  } catch {
    return false;
  }
}

export function validateBanner(input: BannerInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.image) errors.image = "Add a banner image";
  if (input.link && !isSafeLink(input.link))
    errors.link = "Enter a page on this site like /c/frozen, or an address starting with https://";
  return errors;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateSettings(input: SettingsInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!tidy(input.shop_name)) errors.shop_name = "Enter the shop name";
  else if (tidy(input.shop_name).length > LIMITS.title) errors.shop_name = "Keep the shop name short";
  if (!input.whatsapp_number.trim()) errors.whatsapp_number = "Enter the shop's WhatsApp number";
  else if (!parseWhatsAppNumber(input.whatsapp_number))
    errors.whatsapp_number = "Enter a 10-digit Indian mobile number, or a full number with its country code";
  if (input.delivery_slots.length === 0) errors.delivery_slots = "Add at least one delivery slot";
  const names = new Set<string>();
  input.delivery_slots.forEach((slot, i) => {
    const name = normaliseName(slot.name);
    if (!name) errors[`slots.${i}.name`] = "Enter a name, like Morning";
    else if (names.has(name)) errors[`slots.${i}.name`] = "This slot is listed twice";
    names.add(name);
    if (!TIME.test(slot.start) || !TIME.test(slot.end)) errors[`slots.${i}.time`] = "Choose a start and end time";
    else if (slot.end <= slot.start) errors[`slots.${i}.time`] = "The end time must be after the start time";
  });
  if (input.delivery_disclaimer.length > LIMITS.disclaimer)
    errors.delivery_disclaimer = `Keep this under ${LIMITS.disclaimer} letters`;
  if (
    !Number.isInteger(input.booking_days_ahead) ||
    input.booking_days_ahead < 1 ||
    input.booking_days_ahead > 60
  )
    errors.booking_days_ahead = "Enter a number from 1 to 60";
  return errors;
}
