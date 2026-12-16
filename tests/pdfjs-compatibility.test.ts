import { describe, expect, test } from "bun:test";
import { pdfjsBuildFor } from "../src/lib/pdfjs";

describe("PDF em Safari sem Promise.try", () => {
  test("usa a build com polyfills quando falta Promise.try", () => {
    expect(pdfjsBuildFor({} as PromiseConstructor)).toBe("legacy");
  });

  test("mantém a build normal nos navegadores atuais", () => {
    const current = { try: () => Promise.resolve() } as unknown as PromiseConstructor;
    expect(pdfjsBuildFor(current)).toBe("modern");
  });
});
