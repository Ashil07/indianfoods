"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useAdminCatalogue } from "@/components/providers";
import { Button, Card, Notice, PageTitle } from "@/components/ui";
import { errorText, toast } from "@/components/ui/feedback";
import { getStore, type ImportSummary } from "@/lib/data";
import { openImportFile } from "@/lib/import";
import { type CheckedFile, FileError } from "@/lib/import/check";
import { planImport } from "@/lib/import/plan";
import { downloadTemplate } from "@/lib/import/template";
import { plural } from "@/lib/text";

type Step =
  | { name: "choose"; problem?: string }
  | { name: "reading" }
  | { name: "preview"; fileName: string; file: CheckedFile; problem?: string }
  | { name: "saving"; fileName: string; file: CheckedFile }
  | { name: "done"; summary: ImportSummary; skipped: number };

const SHOWN_ERRORS = 100;

export default function ImportPage() {
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>({ name: "choose" });

  const read = async (file: File) => {
    setStep({ name: "reading" });
    try {
      setStep({ name: "preview", fileName: file.name, file: await openImportFile(file) });
    } catch (e) {
      if (!(e instanceof FileError)) console.error(e);
      setStep({ name: "choose", problem: e instanceof FileError ? e.message : "This file couldn't be read. Try again." });
    }
  };
  const save = async (fileName: string, file: CheckedFile) => {
    setStep({ name: "saving", fileName, file });
    try {
      const summary = await getStore().importRows(file.rows);
      setStep({ name: "done", summary, skipped: file.errors.length });
    } catch (e) {
      setStep({ name: "preview", fileName, file, problem: errorText(e) });
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle>Excel import</PageTitle>
      <input
        ref={input}
        type="file"
        accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        aria-label="Excel or CSV file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }}
      />

      {(step.name === "choose" || step.name === "reading") && (
        <>
          <Card className="space-y-3">
            <p>
              Add or update many products from an Excel (.xlsx) or CSV file. You’ll see what will change before anything is
              saved.
            </p>
            <Button className="w-full sm:w-auto" disabled={step.name === "reading"} onClick={() => input.current?.click()}>
              {step.name === "reading" ? "Reading the file…" : "Choose a file"}
            </Button>
            {step.name === "choose" && step.problem && <Notice tone="error">{step.problem}</Notice>}
          </Card>
          <Card className="space-y-2">
            <h2 className="font-semibold">Need a file to start from?</h2>
            <div className="flex flex-wrap gap-x-6">
              <Button
                tone="plain"
                onClick={() => {
                  downloadTemplate().catch((e) => {
                    console.error(e);
                    toast("The template couldn't be made. Try again.", "error");
                  });
                }}
              >
                Download the empty template
              </Button>
              <a href="/sample-import.xlsx" download className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
                Download a sample file to try
              </a>
            </div>
            <p className="text-sm text-muted">
              Products are matched by code: known codes are updated, new ones are added. Products that aren’t in the file are left
              alone.
            </p>
          </Card>
        </>
      )}

      {(step.name === "preview" || step.name === "saving") && (
        <Preview
          fileName={step.fileName}
          file={step.file}
          saving={step.name === "saving"}
          problem={step.name === "preview" ? step.problem : undefined}
          onConfirm={() => void save(step.fileName, step.file)}
          onCancel={() => setStep({ name: "choose" })}
        />
      )}

      {step.name === "done" && (
        <Card className="space-y-3">
          <h2 role="status" className="text-lg font-semibold">
            Import finished
          </h2>
          <Counts summary={step.summary} errors={step.skipped} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button onClick={() => setStep({ name: "choose" })}>Import another file</Button>
            <Link href="/admin/products" className="inline-flex min-h-11 items-center text-brand underline underline-offset-4">
              See products
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}

function Counts({ summary, errors }: { summary: ImportSummary; errors: number }) {
  const items: [string, number][] = [
    ["New", summary.created],
    ["Updated", summary.updated],
    ["No change", summary.unchanged],
    ["Skipped with errors", errors],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, count]) => (
          <div key={label} className="flex flex-col-reverse rounded-lg bg-page p-3">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-semibold">{count}</dd>
          </div>
        ))}
      </dl>
      {summary.new_categories.length > 0 && (
        <p className="text-sm">
          <span className="font-medium">New categories:</span> {summary.new_categories.join(", ")}
        </p>
      )}
    </>
  );
}

function Preview({
  fileName,
  file,
  saving,
  problem,
  onConfirm,
  onCancel,
}: {
  fileName: string;
  file: CheckedFile;
  saving: boolean;
  problem?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { catalogue } = useAdminCatalogue();
  const { summary } = useMemo(() => planImport(file.rows, catalogue), [file, catalogue]);
  const changes = summary.created + summary.updated;
  return (
    <>
      <Card className="space-y-3">
        <h2 className="font-semibold break-all">Check before saving: {fileName}</h2>
        <Counts summary={summary} errors={file.errors.length} />
        {problem && <Notice tone="error">{problem}</Notice>}
        {changes === 0 && (
          <Notice>
            {file.rows.length > 0 ? "Everything in this file is already in the shop." : "No row in this file can be imported."}
          </Notice>
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={saving || changes === 0} onClick={onConfirm}>
            {saving ? "Saving…" : `Import ${plural(changes, "row")}`}
          </Button>
          <Button tone="secondary" disabled={saving} onClick={onCancel}>
            Choose a different file
          </Button>
        </div>
      </Card>
      {file.errors.length > 0 && (
        <Card>
          <h2 className="font-semibold">{plural(file.errors.length, "row")} will be skipped</h2>
          <ul aria-label="Rows with errors" className="divide-y divide-line">
            {file.errors.slice(0, SHOWN_ERRORS).map((e) => (
              <li key={e.row} className="py-2">
                <span className="font-medium">Row {e.row}:</span> {e.item}
                <span className="block text-sm text-danger">{e.reason}</span>
              </li>
            ))}
          </ul>
          {file.errors.length > SHOWN_ERRORS && (
            <p className="text-sm text-muted">And {file.errors.length - SHOWN_ERRORS} more.</p>
          )}
        </Card>
      )}
    </>
  );
}
