"use client";

import Link from "next/link";
import { CartNotices, PriceOnRequestNote } from "@/components/shop/cart-summary";
import { DeliveryNote } from "@/components/shop/delivery-note";
import { QuantityControl } from "@/components/shop/product-card";
import { WeightSlider } from "@/components/shop/weight-slider";
import { useCheckedCart } from "@/components/shop/use-cart";
import { ButtonLink, Card, EmptyState, IconButton, Notice, PageTitle } from "@/components/ui";
import { TrashIcon } from "@/components/ui/icons";
import { ShopImage } from "@/components/ui/shop-image";
import { linePrice, lineTitle, removeLine, setQuantity } from "@/lib/cart";
import { formatPrice, formatRupees } from "@/lib/money";

export default function CartPage() {
  const { resolved, orderable } = useCheckedCart();

  if (resolved.length === 0)
    return (
      <>
        <CartNotices />
        <EmptyState title="Your cart is empty">
          <p className="text-muted">Add a few items and they’ll show up here.</p>
          <ButtonLink href="/">Start shopping</ButtonLink>
        </EmptyState>
      </>
    );

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle>Your cart</PageTitle>
      <CartNotices />
      <Card className="py-0">
        <ul className="divide-y divide-line">
          {resolved.map(({ line, product, variant, available }) => {
            const title = lineTitle(line);
            return (
              <li key={line.variant_id} className="flex gap-3 py-4">
                <ShopImage image={product?.image ?? null} className={`size-16 shrink-0 rounded-lg ${available ? "" : "opacity-50"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {product ? (
                        <Link href={`/p/${product.slug}`} className="-mt-2.5 inline-block pt-2.5 pb-1 font-medium">
                          {line.name}
                        </Link>
                      ) : (
                        <p className="font-medium">{line.name}</p>
                      )}
                      <p className="text-sm text-muted">
                        {[!line.loose && line.label, formatPrice(line.price) + (line.loose && line.price !== null ? " per kg" : "")]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <IconButton label={`Remove ${title}`} className="-mt-2 -mr-2 text-muted" onClick={() => removeLine(line.variant_id)}>
                      <TrashIcon />
                    </IconButton>
                  </div>
                  {available && product && variant ? (
                    <>
                      {line.loose && (
                        <WeightSlider title={title} kg={line.quantity} onChange={(kg) => setQuantity(product, variant, kg)} />
                      )}
                      <div className={`flex items-center justify-between gap-3 ${line.loose ? "" : "mt-2"}`}>
                        <div className="w-36">
                          <QuantityControl
                            title={title}
                            quantity={line.quantity}
                            loose={line.loose}
                            onChange={(q) => setQuantity(product, variant, q)}
                          />
                        </div>
                        {variant.price !== null && (
                          <p className="font-semibold">{formatRupees(linePrice(variant.price, line.quantity))}</p>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="mt-1 text-sm font-medium text-danger">
                      {product ? "Out of stock" : "No longer sold"}. Not included in your order.
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      {orderable.length > 0 ? (
        <>
          <PriceOnRequestNote lines={orderable} />
          <DeliveryNote />
          <ButtonLink href="/checkout" className="w-full">
            Continue to delivery details
          </ButtonLink>
        </>
      ) : (
        <Notice tone="error">Nothing in your cart can be ordered right now. Add another item to continue.</Notice>
      )}
      <ButtonLink href="/" tone="secondary" className="w-full">
        Add more items
      </ButtonLink>
    </div>
  );
}
