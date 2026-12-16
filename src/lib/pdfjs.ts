type PdfjsModule = typeof import("pdfjs-dist");
type PdfjsBuild = "modern" | "legacy";

/** Promise.try é o requisito mais recente do pdf.js 5 (Safari 18.2). */
export function pdfjsBuildFor(promiseConstructor: PromiseConstructor = Promise): PdfjsBuild {
  return typeof (promiseConstructor as PromiseConstructor & { try?: unknown }).try === "function"
    ? "modern"
    : "legacy";
}

let pdfjsLoading: Promise<PdfjsModule> | null = null;

/** Em browsers antigos, a build e o worker legacy incluem os polyfills nos dois contextos. */
export function loadPdfjs(): Promise<PdfjsModule> {
  if (pdfjsLoading) return pdfjsLoading;

  const legacy = pdfjsBuildFor() === "legacy";
  const pdfjsPromise: Promise<PdfjsModule> = legacy
    ? import("pdfjs-dist/legacy/build/pdf.mjs")
    : import("pdfjs-dist");
  const workerPromise: Promise<{ default: string }> = legacy
    ? import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")
    : import("pdfjs-dist/build/pdf.worker.min.mjs?url");

  const loading = Promise.all([pdfjsPromise, workerPromise])
    .then(([pdfjs, worker]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
      return pdfjs;
    })
    .catch((error: unknown) => {
      pdfjsLoading = null;
      throw error;
    });
  pdfjsLoading = loading;
  return loading;
}
