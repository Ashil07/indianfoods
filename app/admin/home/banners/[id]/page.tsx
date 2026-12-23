"use client";

import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DraftNotice, focusFirstError, ImageField, SaveBar } from "@/components/admin/parts";
import { useAdminCatalogue } from "@/components/providers";
import { Button, ButtonLink, Card, EmptyState, PageTitle, SelectField, TextField, Toggle } from "@/components/ui";
import { attempt, useConfirm } from "@/components/ui/feedback";
import { type Banner, getStore } from "@/lib/data";
import { validateBanner } from "@/lib/data/validate";
import { useDraft } from "@/lib/use-draft";

const OTHER = "other";

export default function EditBannerPage() {
  const { id } = useParams<{ id: string }>();
  const banner = useAdminCatalogue().catalogue.banners.find((b) => b.id === id);
  if (id !== "new" && !banner)
    return (
      <EmptyState title="This banner no longer exists">
        <ButtonLink href="/admin/home">Back to the home page editor</ButtonLink>
      </EmptyState>
    );
  return <BannerForm key={id} banner={banner} />;
}

function BannerForm({ banner }: { banner?: Banner }) {
  const view = useAdminCatalogue();
  const router = useRouter();
  const confirm = useConfirm();
  const form = useRef<HTMLFormElement>(null);
  const categoryLinks = view.catalogue.categories.map((c) => ({ link: `/c/${c.slug}`, name: c.name }));
  const draft = useDraft(`banner.${banner?.id ?? "new"}`, () => {
    const link = banner?.link ?? "";
    const known = link === "" || categoryLinks.some((c) => c.link === link);
    return {
      image: banner?.image ?? (null as string | null),
      active: banner?.active ?? true,
      target: known ? link : OTHER,
      other: known ? "" : link,
    };
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const { value, update } = draft;
  const link = (value.target === OTHER ? value.other.trim() : value.target) || null;
  const input = { id: banner?.id, image: value.image ?? "", link, active: value.active };
  const check = () => ({
    ...(value.target === OTHER && !link ? { link: "Enter the address the banner should open" } : {}),
    ...validateBanner(input),
  });
  const errors: { image?: string; link?: string } = tried ? check() : {};

  const leave = () => {
    draft.clear();
    router.push("/admin/home");
  };
  const save = async () => {
    setTried(true);
    if (Object.keys(check()).length > 0) return focusFirstError(form.current);
    setBusy(true);
    const saved = await attempt(() => getStore().saveBanner(input), "Banner saved");
    setBusy(false);
    if (saved) leave();
  };
  const remove = async () => {
    if (
      (await confirm({ title: "Delete this banner?", body: "This can't be undone.", action: "Delete banner" })) &&
      (await attempt(() => getStore().deleteBanner(banner!.id), "Banner deleted"))
    )
      leave();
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
      <PageTitle>{banner ? "Edit banner" : "Add banner"}</PageTitle>
      <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
      <Card className="space-y-4">
        <ImageField
          wide
          label="Banner image"
          hint="A wide picture works best, about 1000 × 400."
          value={value.image}
          error={errors.image}
          onChange={(image) => update({ image })}
        />
        <SelectField
          label="When tapped, open"
          value={value.target}
          onChange={(e) => update({ target: e.target.value })}
        >
          <option value="">Nothing</option>
          {categoryLinks.map((c) => (
            <option key={c.link} value={c.link}>
              {c.name}
            </option>
          ))}
          <option value={OTHER}>Another address…</option>
        </SelectField>
        {value.target === OTHER && (
          <TextField
            label="Address"
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="/p/paneer or https://…"
            value={value.other}
            error={errors.link}
            onChange={(e) => update({ other: e.target.value })}
          />
        )}
        <Toggle label="Show on the home page" checked={value.active} onChange={(active) => update({ active })} />
      </Card>
      <SaveBar busy={busy} onCancel={leave}>
        {banner && (
          <Button tone="danger" onClick={() => void remove()}>
            Delete
          </Button>
        )}
      </SaveBar>
    </form>
  );
}
