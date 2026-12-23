import sample from "@/data/sample-catalogue.json";
import { sortCatalogue } from "@/lib/data/mutations";
import { buildSample, type SampleFile } from "@/lib/data/sample";
import type { Catalogue } from "@/lib/data/types";

export function sampleCatalogue(): Catalogue {
  return sortCatalogue(buildSample(structuredClone(sample) as SampleFile));
}
