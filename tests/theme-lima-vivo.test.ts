import { describe, expect, test } from "bun:test";
import { readFileSync, globSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const light = css.slice(css.indexOf(":root {"), css.indexOf(".dark {"));

describe("Tema Lima Vivo (17/12/2026)", () => {
  test("primary lima com texto escuro; tokens novos registados", () => {
    expect(light).toContain("--primary: oklch(0.724 0.164 129.6);");
    expect(light).toContain("--primary-foreground: oklch(0.236 0.037 131.4);");
    expect(light).toContain("--primary-ink: oklch(0.431 0.096 129.9);");
    expect(light).toContain("--brand: oklch(0.474 0.101 127.3);");
    for (const t of ["primary-dark", "primary-ink", "brand", "brand-foreground", "surface", "surface-muted"]) {
      expect(css).toContain(`--color-${t}: var(--${t});`);
    }
    expect(css).toContain('--font-display: "Inter"');
  });

  test("texto na cor da marca usa a versão escura (nunca lima sobre branco)", () => {
    const files = globSync("src/**/*.tsx", { cwd: new URL("..", import.meta.url).pathname });
    const offenders = files.filter((f: string) =>
      /(?<![\w-])(?:[a-z-]+:)*text-primary(?![\w-])/.test(readFileSync(new URL(`../${f}`, import.meta.url), "utf8")),
    );
    expect(offenders).toEqual([]);
  });
});
