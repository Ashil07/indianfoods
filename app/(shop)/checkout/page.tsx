"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShop } from "@/components/providers";
import { CartNotices, PriceOnRequestNote } from "@/components/shop/cart-summary";
import { DeliveryNote } from "@/components/shop/delivery-note";
import { LocationButton } from "@/components/shop/location-button";
import { useCheckedCart } from "@/components/shop/use-cart";
import { useShopTime } from "@/components/shop/use-shop-time";
import { Button, ButtonLink, Card, EmptyState, FieldError, Notice, PageTitle, SelectField, TextArea, TextField } from "@/components/ui";
import { cartStore, linePrice, lineText, recheckCart, resolveCart } from "@/lib/cart";
import { addCartNotices, cartNotices } from "@/lib/cart-notices";
import {
  ADDRESS_LIMIT,
  CHECKOUT_FIELDS,
  type CheckoutField,
  NOTE_LIMIT,
  orderChoices,
  pendingOrder,
  type SavedDetails,
  savedDetails,
  validateCheckout,
} from "@/lib/checkout";
import { bookableDates, clockLabel, dateLabel, openSlots, shopTime } from "@/lib/dates";
import { formatPrice } from "@/lib/money";
import { parseIndianMobile } from "@/lib/phone";
import { buildOrderMessage, newOrderId, whatsAppUrl } from "@/lib/whatsapp";

export default function CheckoutPage() {
  const router = useRouter();
  const { catalogue } = useShop();
  const { settings } = catalogue;
  const { orderable } = useCheckedCart();
  const now = useShopTime();

  // Everything typed is saved as it is typed, so a refresh or a mistake loses nothing.
  const saved = savedDetails.use();
  const choices = orderChoices.use();
  const [touched, setTouched] = useState<ReadonlySet<CheckoutField>>(new Set());
  const [tried, setTried] = useState(false);
  const [problem, setProblem] = useState("");

  const dates = bookableDates(settings, now);
  const date = choices.date || (dates[0] ?? "");
  const slots = openSlots(settings.delivery_slots, date, now);
  const details = { ...saved, ...choices, date };
  const allErrors = validateCheckout(details, settings, now);
  const errorFor = (field: CheckoutField) => (tried || touched.has(field) ? allErrors[field] : undefined);

  if (orderable.length === 0)
    return (
      <>
        <CartNotices />
        <EmptyState title="Your cart is empty">
          <p className="text-muted">Add at least one item that’s in stock before placing an order.</p>
          <ButtonLink href="/">Start shopping</ButtonLink>
        </EmptyState>
      </>
    );

  const saveDetail = (field: keyof SavedDetails, value: string) => savedDetails.set({ ...savedDetails.get(), [field]: value });
  const saveChoice = (field: "date" | "slot" | "note", value: string) =>
    orderChoices.set({ ...orderChoices.get(), date, [field]: value });
  const leave = (field: CheckoutField) => {
    // Shown just after the tap that left the field, so the page doesn't move under the finger.
    if (details[field]) setTimeout(() => setTouched((t) => new Set(t).add(field)), 250);
  };
  const text = (field: keyof SavedDetails) => ({
    id: `checkout-${field}`,
    name: field,
    value: saved[field],
    error: errorFor(field),
    onChange: (e: { target: { value: string } }) => saveDetail(field, e.target.value),
    onBlur: () => leave(field),
  });

  const placeOrder = () => {
    setTried(true);
    setProblem("");
    const errors = validateCheckout(details, settings, shopTime());
    const first = CHECKOUT_FIELDS.find((f) => errors[f]);
    if (first) {
      setProblem("Please fix the details marked in red.");
      const el = document.getElementById(`checkout-${first}`);
      el?.focus();
      el?.scrollIntoView({ block: "center" });
      return;
    }
    if (!settings.whatsapp_number) {
      setProblem("The shop hasn't added its WhatsApp number yet, so orders can't be sent.");
      return;
    }
    // One last check, so the message never carries an old price.
    const checked = recheckCart(cartStore.get(), catalogue);
    if (checked.notices.length > 0) {
      cartStore.set(checked.lines);
      addCartNotices(checked.notices);
      setProblem("Your cart has just changed. Check it, then place the order again.");
      return;
    }
    const id = newOrderId();
    const lines = resolveCart(checked.lines, catalogue).filter((l) => l.available);
    const message = buildOrderMessage(id, lines, { ...details, phone: parseIndianMobile(details.phone)! });
    const url = whatsAppUrl(settings.whatsapp_number, message);
    // Opened straight from the tap, with nothing awaited before it, so it isn't blocked as a pop-up.
    const opened = window.open(url, "_blank");
    if (opened) opened.opener = null;
    pendingOrder.set({ id, message, url, lines: lines.map((l) => l.line) });
    cartNotices.set([]);
    router.push("/order");
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        placeOrder();
      }}
      className="mx-auto max-w-2xl space-y-4"
    >
      <PageTitle>Delivery details</PageTitle>
      <CartNotices />

      <Card className="space-y-4">
        <TextField label="Name" autoComplete="name" autoCapitalize="words" maxLength={80} {...text("name")} />
        <TextField
          label="Mobile number"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={16}
          placeholder="10-digit number"
          {...text("phone")}
        />
        <TextArea
          label="Address"
          autoComplete="street-address"
          maxLength={ADDRESS_LIMIT}
          placeholder="House or flat, street, area"
          {...text("address")}
        />
        <TextField label="Landmark" optional maxLength={100} {...text("landmark")} />
        <TextField
          label="Pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          {...text("pincode")}
          onChange={(e) => saveDetail("pincode", e.target.value.replace(/\D/g, ""))}
        />
        <LocationButton value={saved.location} onChange={(link) => saveDetail("location", link)} />
      </Card>

      <Card className="space-y-4">
        <SelectField
          id="checkout-date"
          label="Delivery date"
          value={dates.includes(date) ? date : ""}
          error={errorFor("date")}
          onChange={(e) => saveChoice("date", e.target.value)}
        >
          {!dates.includes(date) && <option value="">Choose a date</option>}
          {dates.map((d) => (
            <option key={d} value={d}>
              {dateLabel(d, now.date)}
            </option>
          ))}
        </SelectField>
        <fieldset id="checkout-slot" tabIndex={-1} aria-describedby="slot-note" className="outline-none">
          <legend className="mb-1 font-medium">Delivery time</legend>
          {slots.length === 0 && <p className="text-muted">No times are open on this date. Choose another date.</p>}
          <div className="grid gap-2 sm:grid-cols-3">
            {slots.map((slot) => (
              <label
                key={slot.name}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${
                  choices.slot === slot.name ? "border-brand bg-brand-soft" : errorFor("slot") ? "border-danger" : "border-line"
                }`}
              >
                <input
                  type="radio"
                  name="slot"
                  value={slot.name}
                  checked={choices.slot === slot.name}
                  onChange={() => saveChoice("slot", slot.name)}
                  className="size-5 accent-brand"
                />
                <span>
                  {slot.name}
                  <span className="block text-sm text-muted">
                    {clockLabel(slot.start)} – {clockLabel(slot.end)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <DeliveryNote id="slot-note" className="mt-3" />
          <FieldError>{errorFor("slot")}</FieldError>
        </fieldset>
        <TextArea
          id="checkout-note"
          label="Note to the shop"
          optional
          rows={2}
          maxLength={NOTE_LIMIT}
          value={choices.note}
          onChange={(e) => saveChoice("note", e.target.value)}
        />
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Your order</h2>
          <Link href="/cart" className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">
            Change
          </Link>
        </div>
        <ul className="space-y-1.5">
          {orderable.map(({ line, variant }) => (
            <li key={line.variant_id} className="flex justify-between gap-4">
              <span>
                {lineText(line)}
              </span>
              <span className={variant!.price === null ? "text-sm text-muted" : ""}>
                {formatPrice(variant!.price === null ? null : linePrice(variant!.price, line.quantity))}
              </span>
            </li>
          ))}
        </ul>
        <PriceOnRequestNote lines={orderable} />
      </Card>

      {problem && <Notice tone="error">{problem}</Notice>}
      <Button type="submit" className="w-full text-lg">
        Place order on WhatsApp
      </Button>
    </form>
  );
}
