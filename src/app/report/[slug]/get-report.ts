import { cache } from "react";
import { getPublicReportBySlug } from "@/lib/reports/repository";

/**
 * Deduplicates report fetches within a single request between generateMetadata and page render.
 */
export const getCachedPublicReport = cache(async (slug: string) => {
  return getPublicReportBySlug(slug);
});
