"use client";

import { useRef, useState } from "react";
import { DraftNotice, focusFirstError, moved, MoveButtons, SaveBar } from "@/components/admin/parts";
import { useAdminCatalogue, useCatalogueState } from "@/components/providers";
import { Button, Card, FieldError, IconButton, PageTitle, TextArea, TextField } from "@/components/ui";
import { attempt, useConfirm } from "@/components/ui/feedback";
import { TrashIcon } from "@/components/ui/icons";
import { type DeliverySlot, getStore, type Settings } from "@/lib/data";
import { newId } from "@/lib/data/id";
import { LIMITS, validateSettings } from "@/lib/data/validate";
import { useDraft } from "@/lib/use-draft";

export default function SettingsPage() {
  const { settings } = useAdminCatalogue().catalogue;
  const [version, setVersion] = useState(0);
  return <SettingsForm key={version} settings={settings} onDone={() => setVersion((v) => v + 1)} />;
}

function SettingsForm({ settings, onDone }: { settings: Settings; onDone: () => void }) {
  const confirm = useConfirm();
  const { reload } = useCatalogueState();
  const form = useRef<HTMLFormElement>(null);
  const draft = useDraft("settings", () => ({
    shop_name: settings.shop_name,
    whatsapp_number: settings.whatsapp_number && `+${settings.whatsapp_number}`,
    delivery_slots: settings.delivery_slots.map((s) => ({ ...s, key: newId("row") })),
    delivery_disclaimer: settings.delivery_disclaimer,
    booking_days_ahead: String(settings.booking_days_ahead),
  }));
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const { value, update } = draft;
  const input = {
    ...value,
    delivery_slots: value.delivery_slots.map(({ name, start, end }): DeliverySlot => ({ name, start, end })),
    booking_days_ahead: /^\d+$/.test(value.booking_days_ahead.trim()) ? Number(value.booking_days_ahead) : NaN,
  };
  const errors = tried ? validateSettings(input) : {};

  const finish = () => {
    draft.clear();
    onDone();
  };
  const save = async () => {
    setTried(true);
    if (Object.keys(validateSettings(input)).length > 0) return focusFirstError(form.current);
    setBusy(true);
    const saved = await attempt(() => getStore().saveSettings(input), "Settings saved");
    setBusy(false);
    if (saved) {
      draft.clear();
      setTried(false);
    }
  };
  const reset = async () => {
    const yes = await confirm({
      title: "Reset the demo?",
      body: "Every change made on this device will be removed, including products, photos and settings. The original sample data comes back. This can't be undone.",
      action: "Reset demo",
    });
    if (yes && (await attempt(() => getStore().resetToSample(), "The original sample data is back"))) {
      // Load the restored settings first, so the form starts from them.
      await reload();
      finish();
    }
  };
  const setSlot = (index: number, patch: Partial<DeliverySlot>) =>
    update((d) => ({ delivery_slots: d.delivery_slots.map((s, i) => (i === index ? { ...s, ...patch } : s)) }));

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
      <PageTitle>Settings</PageTitle>
      <DraftNotice restored={draft.restored} onDiscard={draft.discard} />
      <Card className="space-y-4">
        <TextField
          label="Shop name"
          value={value.shop_name}
          error={errors.shop_name}
          maxLength={LIMITS.title}
          onChange={(e) => update({ shop_name: e.target.value })}
        />
        <TextField
          label="WhatsApp number"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          hint="Orders go to this number. A 10-digit Indian number is fine."
          value={value.whatsapp_number}
          error={errors.whatsapp_number}
          maxLength={20}
          onChange={(e) => update({ whatsapp_number: e.target.value })}
        />
      </Card>
      <Card className="space-y-4">
        <h2 className="text-lg font-semibold">Delivery</h2>
        <FieldError>{errors.delivery_slots}</FieldError>
        {value.delivery_slots.map((slot, i) => (
          <fieldset key={slot.key} className="space-y-2 rounded-lg border border-line p-3">
            <div className="flex items-center justify-between">
              <legend className="contents font-medium">Slot {i + 1}</legend>
              <div className="flex">
                <MoveButtons
                  name={slot.name || `slot ${i + 1}`}
                  index={i}
                  count={value.delivery_slots.length}
                  onMove={(by) => update((d) => ({ delivery_slots: moved(d.delivery_slots, i, by) }))}
                />
                <IconButton
                  label={`Remove ${slot.name || `slot ${i + 1}`}`}
                  onClick={() => update((d) => ({ delivery_slots: d.delivery_slots.filter((_, j) => j !== i) }))}
                >
                  <TrashIcon />
                </IconButton>
              </div>
            </div>
            <TextField
              label="Name"
              value={slot.name}
              error={errors[`slots.${i}.name`]}
              maxLength={30}
              onChange={(e) => setSlot(i, { name: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Starts"
                type="time"
                value={slot.start}
                aria-invalid={errors[`slots.${i}.time`] ? true : undefined}
                onChange={(e) => setSlot(i, { start: e.target.value })}
              />
              <TextField label="Ends" type="time" value={slot.end} onChange={(e) => setSlot(i, { end: e.target.value })} />
            </div>
            <FieldError>{errors[`slots.${i}.time`]}</FieldError>
          </fieldset>
        ))}
        <Button
          tone="secondary"
          className="w-full"
          onClick={() =>
            update((d) => ({ delivery_slots: [...d.delivery_slots, { key: newId("row"), name: "", start: "", end: "" }] }))
          }
        >
          Add a slot
        </Button>
        <TextField
          label="Days ahead customers can book"
          inputMode="numeric"
          autoComplete="off"
          value={value.booking_days_ahead}
          error={errors.booking_days_ahead}
          maxLength={2}
          onChange={(e) => update({ booking_days_ahead: e.target.value })}
        />
        <TextArea
          label="Note under the delivery times"
          optional
          rows={2}
          value={value.delivery_disclaimer}
          error={errors.delivery_disclaimer}
          maxLength={LIMITS.disclaimer}
          onChange={(e) => update({ delivery_disclaimer: e.target.value })}
        />
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Reset demo</h2>
        <p className="text-muted">Removes every change made on this device and brings back the original sample data.</p>
        <Button tone="danger" onClick={() => void reset()}>
          Reset demo
        </Button>
      </Card>
      <SaveBar busy={busy} onCancel={finish} />
    </form>
  );
}
