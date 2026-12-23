"use client";

import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DraftNotice, focusFirstError, HiddenBadge, moved, MoveButtons, SaveBar } from "@/components/admin/parts";
import { useAdminCatalogue } from "@/components/providers";
import { Button, ButtonLink, Card, EmptyState, IconButton, PageTitle, TextField, Toggle } from "@/components/ui";
import { attempt, useConfirm } from "@/components/ui/feedback";
import { TrashIcon } from "@/components/ui/icons";
import { ShopImage } from "@/components/ui/shop-image";
import { getStore, type HomeSection } from "@/lib/data";
import { LIMITS, validateSection } from "@/lib/data/validate";
import { getSearchIndex } from "@/lib/search";
import { useDraft } from "@/lib/use-draft";

export default function EditSectionPage() {
  const { id } = useParams<{ id: string }>();
  const section = useAdminCatalogue().catalogue.home_sections.find((s) => s.id === id);
  if (id !== "new" && !section)
    return (
      <EmptyState title="This section no longer exists">
        <ButtonLink href="/admin/home">Back to the home page editor</ButtonLink>
      </EmptyState>
    );
  return <SectionForm key={id} section={section} />;
}

function SectionForm({ section }: { section?: HomeSection }) {
  const view = useAdminCatalogue();
  const router = useRouter();
  const confirm = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const draft = useDraft(`section.${section?.id ?? "new"}`, () => ({
    title: section?.title ?? "",
    active: section?.active ?? true,
    products: view.catalogue.home_section_items.filter((i) => i.section_id === section?.id).map((i) => i.product_id),
  }));
  const [query, setQuery] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const { value, update } = draft;
  const products = value.products.map((id) => view.product.get(id)).filter((p) => p !== undefined);
  const input = { id: section?.id, title: value.title, active: value.active };
  const errors = tried ? validateSection(input) : {};
  const found = query.trim()
    ? getSearchIndex(view.catalogue).search(query).products.map((h) => h.product)
    : view.catalogue.products;
  const choices = found.filter((p) => !value.products.includes(p.id)).slice(0, 8);

  const leave = () => {
    draft.clear();
    router.push("/admin/home");
  };
  const save = async () => {
    setTried(true);
    if (Object.keys(validateSection(input)).length > 0) return focusFirstError(form.current);
    setBusy(true);
    const saved = await attempt(async () => {
      const { id } = await getStore().saveHomeSection(input);
      await getStore().setHomeSectionProducts(id, products.map((p) => p.id));
    }, "Section saved");
    setBusy(false);
    if (saved) leave();
  };
  const remove = async () => {
    const yes = await confirm({
      title: `Delete ${section!.title}?`,
      body: "The products stay in the shop. Only this section is removed from the home page.",
      action: "Delete section",
    });
    if (yes && (await attempt(() => getStore().deleteHomeSection(section!.id), "Section deleted"))) leave();
  };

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
      <PageTitle>{section ? "Edit section" : "Add section"}</PageTitle>
      <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
      <Card className="space-y-4">
        <TextField
          label="Section title"
          value={value.title}
          error={errors.title}
          maxLength={LIMITS.title}
          onChange={(e) => update({ title: e.target.value })}
        />
        <Toggle label="Show on the home page" checked={value.active} onChange={(active) => update({ active })} />
      </Card>
      <Card>
        <h2 className="font-semibold">Products in this section ({products.length})</h2>
        {products.length === 0 && <p className="mt-1 text-muted">None yet. Add some below.</p>}
        <ul aria-label="Chosen products" className="divide-y divide-line">
          {products.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2 py-2">
              <ShopImage image={p.image} className="size-10 rounded-lg" />
              <span className="min-w-0 flex-1">
                {p.name} {!p.active && <HiddenBadge />}
              </span>
              <MoveButtons
                name={p.name}
                index={i}
                count={products.length}
                onMove={(by) => update({ products: moved(products.map((x) => x.id), i, by) })}
              />
              <IconButton
                label={`Remove ${p.name}`}
                onClick={() => update((d) => ({ products: d.products.filter((id) => id !== p.id) }))}
              >
                <TrashIcon />
              </IconButton>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="space-y-2">
        <TextField
          label="Add products"
          type="search"
          placeholder="Search by name or code"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Enter here means "search", not "save the section".
            if (e.key === "Enter") e.preventDefault();
          }}
        />
        {choices.length === 0 && <p className="text-muted">No more products match.</p>}
        <ul aria-label="Products to add" className="divide-y divide-line">
          {choices.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <ShopImage image={p.image} className="size-10 rounded-lg" />
              <span className="min-w-0 flex-1">{p.name}</span>
              <Button
                tone="secondary"
                aria-label={`Add ${p.name}`}
                onClick={() => update((d) => ({ products: [...d.products, p.id] }))}
              >
                Add
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      <SaveBar busy={busy} onCancel={leave}>
        {section && (
          <Button tone="danger" onClick={() => void remove()}>
            Delete
          </Button>
        )}
      </SaveBar>
    </form>
  );
}
