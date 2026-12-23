"use client";

import { useRef, useState } from "react";
import { useAdminCatalogue } from "@/components/providers";
import { Button, Card, Notice, PageTitle } from "@/components/ui";
import { errorText } from "@/components/ui/feedback";
import { getStore } from "@/lib/data";
import { ImageError, prepareImage } from "@/lib/images";
import { codeKey, plural } from "@/lib/text";

interface Report {
  matched: { file: string; product: string }[];
  unmatched: string[];
  failed: { file: string; reason: string }[];
}

export default function BulkImagesPage() {
  const view = useAdminCatalogue();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [report, setReport] = useState<Report | null>(null);

  const upload = async (files: File[]) => {
    setReport(null);
    setProgress({ done: 0, total: files.length });
    const byCode = new Map(view.catalogue.variants.map((v) => [codeKey(v.code), v.product_id]));
    const result: Report = { matched: [], unmatched: [], failed: [] };
    const images = new Map<string, string>();
    // One at a time, so a phone doesn't run out of memory on a big batch.
    for (const [i, file] of files.entries()) {
      const productId = byCode.get(codeKey(file.name.replace(/\.[^.]*$/, "")));
      if (!productId) result.unmatched.push(file.name);
      else {
        try {
          images.set(productId, await getStore().saveImage(await prepareImage(file)));
          result.matched.push({ file: file.name, product: view.product.get(productId)!.name });
        } catch (e) {
          result.failed.push({ file: file.name, reason: e instanceof ImageError ? e.message : errorText(e) });
        }
      }
      setProgress({ done: i + 1, total: files.length });
    }
    try {
      await getStore().setProductImages([...images].map(([product_id, image]) => ({ product_id, image })));
    } catch (e) {
      const reason = errorText(e);
      result.failed.push(...result.matched.map((m) => ({ file: m.file, reason })));
      result.matched = [];
    }
    setProgress(null);
    setReport(result);
  };

  return (
    <div className="space-y-4">
      <PageTitle>Bulk images</PageTitle>
      <Card className="space-y-3">
        <p>
          Name each photo with a product code, like <strong>SOAP01.jpg</strong>, then choose them all at once. Each photo
          replaces the picture of the product that has that code.
        </p>
        <Button className="w-full sm:w-auto" disabled={progress !== null} onClick={() => input.current?.click()}>
          {progress ? `Working… ${progress.done} of ${progress.total}` : "Choose photos"}
        </Button>
        {progress && <progress className="w-full accent-brand" value={progress.done} max={progress.total} />}
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          aria-label="Photos"
          className="hidden"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length > 0) void upload(files);
          }}
        />
      </Card>
      {report && (
        <>
          <Notice tone={report.matched.length > 0 ? "info" : "warning"}>
            {plural(report.matched.length, "photo")} added.{" "}
            {report.unmatched.length > 0 && `${plural(report.unmatched.length, "file")} didn’t match a product code. `}
            {report.failed.length > 0 && `${plural(report.failed.length, "file")} couldn’t be used.`}
          </Notice>
          <ReportList title="Didn’t match a product code" items={report.unmatched.map((f) => [f, "Rename it to a product code and try again"])} />
          <ReportList title="Couldn’t be used" items={report.failed.map((f) => [f.file, f.reason])} />
          <ReportList title="Added" items={report.matched.map((m) => [m.file, m.product])} />
        </>
      )}
    </div>
  );
}

function ReportList({ title, items }: { title: string; items: [string, string][] }) {
  if (items.length === 0) return null;
  return (
    <Card>
      <h2 className="font-semibold">
        {title} ({items.length})
      </h2>
      <ul className="mt-1 divide-y divide-line">
        {items.map(([file, detail], i) => (
          <li key={`${file}-${i}`} className="py-2">
            <span className="font-medium break-all">{file}</span>
            <span className="block text-sm text-muted">{detail}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
