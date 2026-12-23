"use client";

import { useState } from "react";
import { DeliveryNote } from "@/components/shop/delivery-note";
import { Button, ButtonLink, Card, EmptyState, Notice } from "@/components/ui";
import { toast } from "@/components/ui/feedback";
import { cartStore } from "@/lib/cart";
import { cartNotices } from "@/lib/cart-notices";
import { lastOrder, NO_CHOICES, orderChoices, pendingOrder } from "@/lib/checkout";
import { LONG_LINK } from "@/lib/whatsapp";

/** Works on older phones and plain-http test addresses too, where the clipboard API is missing. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  }
}

export default function OrderPage() {
  const order = pendingOrder.use();
  const [sent, setSent] = useState(false);

  if (sent)
    return (
      <EmptyState title="Thank you!">
        <p className="text-muted">The shop will reply on WhatsApp to confirm your order and the final total.</p>
        <ButtonLink href="/">Back to the shop</ButtonLink>
      </EmptyState>
    );
  if (!order)
    return (
      <EmptyState title="There’s no order waiting">
        <ButtonLink href="/">Start shopping</ButtonLink>
      </EmptyState>
    );

  const markSent = () => {
    lastOrder.set(order);
    cartStore.set([]);
    cartNotices.set([]);
    orderChoices.set(NO_CHOICES);
    setSent(true);
    pendingOrder.set(null);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Tap send in WhatsApp to complete your order</h1>
      <p className="text-muted">
        Order {order.id} is written and ready. The shop only gets it once you send the message.
      </p>
      <DeliveryNote />
      {order.url.length > LONG_LINK && (
        <Notice tone="warning">
          This is a long order. If WhatsApp opens without the full message, copy it here and paste it into the chat.
        </Notice>
      )}
      <a
        href={order.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-12 w-full items-center justify-center rounded-lg bg-brand px-4 py-2 text-lg font-medium text-on-brand hover:bg-brand-dark"
      >
        Open WhatsApp again
      </a>
      <Button
        tone="secondary"
        className="w-full"
        onClick={async () => {
          if (await copyText(order.message)) toast("Message copied");
          else toast("Couldn't copy. Press and hold the message below to copy it.", "error");
        }}
      >
        Copy message
      </Button>
      <Card>
        <h2 className="mb-2 font-semibold">Your message</h2>
        <p className="text-sm break-words whitespace-pre-wrap select-text">{order.message}</p>
      </Card>
      <Card className="space-y-3">
        <p>Sent it? This empties your cart and saves the order so you can reorder later.</p>
        <Button className="w-full" onClick={markSent}>
          I’ve sent it
        </Button>
        <ButtonLink href="/cart" tone="secondary" className="w-full">
          Not yet, change my order
        </ButtonLink>
      </Card>
    </div>
  );
}
