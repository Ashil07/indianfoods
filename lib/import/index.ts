import { type CheckedFile, FileError } from "./check";
import { MAX_FILE_BYTES } from "./columns";
import type { WorkerReply, WorkerRequest } from "./worker";

/** Reads and checks a chosen file in the background. Throws FileError with a readable message. */
export async function openImportFile(file: File): Promise<CheckedFile> {
  if (file.size > MAX_FILE_BYTES) throw new FileError("This file is over 10 MB. Split it into smaller files.");
  let data: ArrayBuffer;
  try {
    data = await file.arrayBuffer();
  } catch {
    throw new FileError("This file couldn't be opened. If it's open in Excel, close it and choose it again.");
  }
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  try {
    const reply = await new Promise<WorkerReply>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<WorkerReply>) => resolve(e.data);
      worker.onerror = () => reject(new FileError("This file couldn't be read. Reload the page and try again."));
      worker.postMessage({ name: file.name, data } satisfies WorkerRequest, [data]);
    });
    if (!reply.ok) throw new FileError(reply.message);
    return reply.file;
  } finally {
    worker.terminate();
  }
}
