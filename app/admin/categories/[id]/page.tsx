"use client";

import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DraftNotice, focusFirstError, ImageField, SaveBar } from "@/components/admin/parts";
import { useAdminCatalogue } from "@/components/providers";
import { Button, ButtonLink, Card, EmptyState, PageTitle, SelectField, TextField, Toggle } from "@/components/ui";
import { attempt, useConfirm } from "@/components/ui/feedback";
import { type Category, type CategoryInput, getStore } from "@/lib/data";
import { LIMITS, validateCategory } from "@/lib/data/validate";
import { useDraft } from "@/lib/use-draft";

export default function EditCategoryPage() {
  const { id } = useParams<{ id: string }>();
  const category = useAdminCatalogue().category.get(id);
  if (id !== "new" && !category)
    return (
      <EmptyState title="This category no longer exists">
        <ButtonLink href="/admin/categories">Back to categories</ButtonLink>
      </EmptyState>
    );
  return <CategoryForm key={id} category={category} />;
}

function CategoryForm({ category }: { category?: Category }) {
  const view = useAdminCatalogue();
  const router = useRouter();
  const confirm = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const draft = useDraft<Omit<CategoryInput, "id">>(`category.${category?.id ?? "new"}`, () => ({
    name: category?.name ?? "",
    image: category?.image ?? null,
    active: category?.active ?? true,
    parent_id: category?.parent_id ?? null,
  }));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const { value, update } = draft;
  const input = { ...value, id: category?.id };
  const errors = tried ? validateCategory(input, view.catalogue) : {};

  const leave = () => {
    draft.clear();
    router.push("/admin/categories");
  };
  const save = async () => {
    setTried(true);
    if (Object.keys(validateCategory(input, view.catalogue)).length > 0) return focusFirstError(form.current);
    setBusy(true);
    const saved = await attempt(() => getStore().saveCategory(input), "Category saved");
    setBusy(false);
    if (saved) leave();
  };
  const remove = async () => {
    const yes = await confirm({
      title: `Delete ${category!.name}?`,
      body: "This can't be undone. A category that still has products can't be deleted.",
      action: "Delete category",
    });
    if (yes && (await attempt(() => getStore().deleteCategory(category!.id), "Category deleted"))) leave();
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
      <PageTitle>{category ? "Edit category" : "Add category"}</PageTitle>
      <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
      <Card className="space-y-4">
        <TextField
          label="Category name"
          value={value.name}
          error={errors.name}
          maxLength={LIMITS.title}
          onChange={(e) => update({ name: e.target.value })}
        />
        <SelectField
          label="Where it goes"
          value={value.parent_id ?? ""}
          error={errors.parent_id}
          onChange={(e) => update({ parent_id: e.target.value || null })}
        >
          <option value="">Main category</option>
          {view.topCategories
            .filter((c) => c.id !== category?.id)
            .map((c) => (
              <option key={c.id} value={c.id}>
                Inside {c.name}
              </option>
            ))}
        </SelectField>
        <ImageField label="Picture" value={value.image} onChange={(image) => update({ image })} />
        <Toggle label="Show in the shop" checked={value.active} onChange={(active) => update({ active })} />
      </Card>
      <SaveBar busy={busy} onCancel={leave}>
        {category && (
          <Button tone="danger" onClick={() => void remove()}>
            Delete
          </Button>
        )}
      </SaveBar>
    </form>
  );
}
