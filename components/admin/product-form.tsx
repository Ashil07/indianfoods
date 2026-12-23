"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useAdminCatalogue } from "@/components/providers";
import { Button, Card, FieldError, IconButton, PageTitle, SelectField, TextArea, TextField, Toggle } from "@/components/ui";
import { attempt, useConfirm } from "@/components/ui/feedback";
import { TrashIcon } from "@/components/ui/icons";
import { getStore, type ImageRef, type Product, type ProductInput, type Variant } from "@/lib/data";
import { newId } from "@/lib/data/id";
import { type FieldErrors, LIMITS, validateProduct } from "@/lib/data/validate";
import { parsePrice, priceToInput } from "@/lib/money";
import { parseKeywords } from "@/lib/text";
import { useDraft } from "@/lib/use-draft";
import { CategoryOptions, DraftNotice, focusFirstError, ImageField, moved, MoveButtons, SaveBar } from "./parts";

interface VariantDraft {
  /** Tells rows apart on screen; not saved. */
  key: string;
  id?: string;
  label: string;
  code: string;
  price: string;
  in_stock: boolean;
  loose: boolean;
}
interface Draft {
  name: string;
  description: string;
  category_id: string;
  keywords: string;
  image: ImageRef | null;
  active: boolean;
  variants: VariantDraft[];
}

const blankVariant = (): VariantDraft => ({ key: newId("row"), label: "", code: "", price: "", in_stock: true, loose: false });

/** Reads the form. Prices that can't be understood come back as errors, not as a guess. */
function readDraft(draft: Draft, id: string | undefined): { input: ProductInput; priceErrors: FieldErrors } {
  const priceErrors: FieldErrors = {};
  const variants = draft.variants.map((v, i) => {
    const price = parsePrice(v.price);
    if (!price.ok) priceErrors[`variants.${i}.price`] = price.error;
    return { id: v.id, label: v.label, code: v.code, price: price.ok ? price.price : null, in_stock: v.in_stock, loose: v.loose };
  });
  return { input: { ...draft, id, keywords: parseKeywords(draft.keywords), variants }, priceErrors };
}

export function ProductForm({ product, variants }: { product?: Product; variants: Variant[] }) {
  const view = useAdminCatalogue();
  const router = useRouter();
  const confirm = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const draft = useDraft<Draft>(`product.${product?.id ?? "new"}`, () => ({
    name: product?.name ?? "",
    description: product?.description ?? "",
    category_id: product?.category_id ?? "",
    keywords: product?.keywords.join(", ") ?? "",
    image: product?.image ?? null,
    active: product?.active ?? true,
    variants:
      variants.length > 0
        ? variants.map((v) => ({ key: v.id, id: v.id, label: v.label, code: v.code, price: priceToInput(v.price), in_stock: v.in_stock, loose: Boolean(v.loose) }))
        : [blankVariant()],
  }));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);

  const { value, update } = draft;
  const { input, priceErrors } = readDraft(value, product?.id);
  const errors: FieldErrors = tried ? { ...validateProduct(input, view.catalogue), ...priceErrors } : {};

  const leave = () => {
    draft.clear();
    router.push("/admin/products");
  };
  const save = async () => {
    setTried(true);
    if (Object.keys({ ...validateProduct(input, view.catalogue), ...priceErrors }).length > 0)
      return focusFirstError(form.current);
    setBusy(true);
    const saved = await attempt(() => getStore().saveProduct(input), "Product saved");
    setBusy(false);
    if (saved) leave();
  };
  const remove = async () => {
    const yes = await confirm({
      title: `Delete ${product!.name}?`,
      body: "It will be removed from the shop and the home page. This can't be undone. To take it off the shop for now, hide it instead.",
      action: "Delete product",
    });
    if (yes && (await attempt(() => getStore().deleteProduct(product!.id), "Product deleted"))) leave();
  };
  const setVariant = (index: number, patch: Partial<VariantDraft>) =>
    update((d) => ({ variants: d.variants.map((v, i) => (i === index ? { ...v, ...patch } : v)) }));

  return (
    <form
      ref={form}
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <PageTitle>{product ? "Edit product" : "Add product"}</PageTitle>
      <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
      <Card className="space-y-4">
        <TextField
          label="Product name"
          value={value.name}
          error={errors.name}
          maxLength={LIMITS.name}
          onChange={(e) => update({ name: e.target.value })}
        />
        <SelectField
          label="Category"
          value={value.category_id}
          error={errors.category_id}
          onChange={(e) => update({ category_id: e.target.value })}
        >
          <option value="">Choose a category</option>
          <CategoryOptions view={view} />
        </SelectField>
        <ImageField label="Photo" value={value.image} onChange={(image) => update({ image })} />
        <TextArea
          label="Description"
          optional
          value={value.description}
          error={errors.description}
          maxLength={LIMITS.description}
          onChange={(e) => update({ description: e.target.value })}
        />
        <TextArea
          label="Search keywords"
          optional
          rows={2}
          hint="Other names people use, separated by commas. For onion: pyaz, kanda, savala"
          value={value.keywords}
          onChange={(e) => update({ keywords: e.target.value })}
        />
        <Toggle label="Show in the shop" checked={value.active} onChange={(active) => update({ active })} />
      </Card>

      <h2 className="pt-2 text-lg font-semibold">Sizes and prices</h2>
      <FieldError>{errors.variants}</FieldError>
      {value.variants.map((v, i) => {
        const name = v.loose ? "loose" : v.label || `size ${i + 1}`;
        return (
          <Card key={v.key} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">Size {i + 1}</h3>
              <div className="flex">
                <MoveButtons
                  name={name}
                  index={i}
                  count={value.variants.length}
                  onMove={(by) => update((d) => ({ variants: moved(d.variants, i, by) }))}
                />
                <IconButton
                  label={`Remove ${name}`}
                  disabled={value.variants.length === 1}
                  onClick={() => update((d) => ({ variants: d.variants.filter((_, j) => j !== i) }))}
                >
                  <TrashIcon />
                </IconButton>
              </div>
            </div>
            <Toggle
              label="Sold loose by weight (kg slider)"
              checked={v.loose}
              onChange={(loose) => setVariant(i, { loose })}
            />
            {v.loose && <FieldError>{errors[`variants.${i}.label`]}</FieldError>}
            <div className="grid gap-3 sm:grid-cols-3">
              {!v.loose && (
                <TextField
                  label="Size"
                  optional={value.variants.length === 1}
                  placeholder="500 g, 5 pcs, Large"
                  value={v.label}
                  error={errors[`variants.${i}.label`]}
                  maxLength={LIMITS.label}
                  onChange={(e) => setVariant(i, { label: e.target.value })}
                />
              )}
              <TextField
                label="Product code"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                value={v.code}
                error={errors[`variants.${i}.code`]}
                maxLength={LIMITS.code}
                onChange={(e) => setVariant(i, { code: e.target.value })}
              />
              <TextField
                label={v.loose ? "Price for 1 kg (₹)" : "Price (₹)"}
                inputMode="decimal"
                autoComplete="off"
                placeholder="Price on request"
                hint="Leave blank for price on request"
                value={v.price}
                error={errors[`variants.${i}.price`]}
                onChange={(e) => setVariant(i, { price: e.target.value })}
              />
            </div>
            <Toggle label="In stock" checked={v.in_stock} onChange={(in_stock) => setVariant(i, { in_stock })} />
          </Card>
        );
      })}
      <Button
        tone="secondary"
        className="w-full"
        onClick={() => update((d) => ({ variants: [...d.variants, blankVariant()] }))}
      >
        Add another size
      </Button>
      <SaveBar busy={busy} onCancel={leave}>
        {product && (
          <Button tone="danger" onClick={() => void remove()}>
            Delete
          </Button>
        )}
      </SaveBar>
    </form>
  );
}
