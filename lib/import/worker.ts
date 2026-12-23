/// <reference lib="webworker" />
import { type CheckedFile, checkRows, FileError } from "./check";
import { readSpreadsheet } from "./read-file";

/** Reads and checks the file away from the page, so a big import never freezes the screen. */
export type WorkerRequest = { name: string; data: ArrayBuffer };
export type WorkerReply = { ok: true; file: CheckedFile } | { ok: false; message: string };

self.onmessage = async ({ data: request }: MessageEvent<WorkerRequest>) => {
  let reply: WorkerReply;
  try {
    reply = { ok: true, file: checkRows(await readSpreadsheet(request.name, request.data)) };
  } catch (error) {
    if (!(error instanceof FileError)) console.error(error);
    reply = {
      ok: false,
      message: error instanceof FileError ? error.message : "This file couldn't be read. Check it opens in Excel and try again.",
    };
  }
  self.postMessage(reply);
};
