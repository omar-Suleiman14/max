import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GET as llms } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import { APP_URL } from "@/lib/config";
import { GUIDES } from "@/lib/docs";
import { HOME_METADATA, PUBLIC_PAGES, publicMetadata } from "@/lib/marketing/pages";
import { PRODUCTS } from "@/lib/marketing/products";

describe("public pages", () => {
  it("lists every guide and product once, and only pages that exist", () => {
    const paths = PUBLIC_PAGES.map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const g of GUIDES) expect(paths).toContain(`/docs/${g.slug}`);
    for (const p of PRODUCTS) expect(paths).toContain(`/product/${p.slug}`);
    const dynamic = new Set([...GUIDES.map((g) => `/docs/${g.slug}`), ...PRODUCTS.map((p) => `/product/${p.slug}`)]);
    for (const path of paths.filter((p) => !dynamic.has(p))) expect(existsSync(`app${path}/page.tsx`), path).toBe(true);
  });

  it("gives each page a canonical link and share images for both preview formats", () => {
    for (const page of PUBLIC_PAGES) {
      const meta = publicMetadata(page.path);
      const image = { url: `/api/og?page=${encodeURIComponent(page.path)}`, width: 1200, height: 630, alt: `${page.name} · Max` };
      expect(meta.description).toBe(page.description);
      expect(meta.alternates?.canonical).toBe(`${APP_URL}${page.path}`);
      expect(meta.openGraph?.images).toEqual([image]);
      expect(meta.twitter?.images).toEqual([image]);
    }
    expect(HOME_METADATA.alternates?.canonical).toBe(APP_URL);
    expect(publicMetadata("/not-a-page")).toEqual({});
  });

  it("lets crawlers fetch preview images while the rest of the API stays blocked", () => {
    const [rule] = [robots().rules].flat();
    expect(rule.allow).toContain("/api/og");
    expect(rule.disallow).toContain("/api/");
  });

  it("maps every public page in llms.txt", async () => {
    const response = llms();
    expect(response.headers.get("content-type")).toContain("text/plain");
    const text = await response.text();
    for (const page of PUBLIC_PAGES) expect(text).toContain(`](${APP_URL}${page.path}): `);
  });

  it("draws header, section squiggle, and grain slider waves as continuous wide paths without tile joins", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const extractVar = (name: string) => {
      const match = css.match(new RegExp(`${name}:\\s*url\\("([^"]+)"\\)`));
      expect(match, `${name} should be defined`).not.toBeNull();
      return decodeURIComponent(match![1]);
    };

    const headerSvg = extractVar("--wave-header-mask");
    expect(headerSvg).toContain("width='3840' height='10' viewBox='0 0 3840 10'");
    expect(headerSvg).toContain("d='M-12,5q6,5,12,0" + "t12,0".repeat(321) + "'");
    expect(headerSvg).toContain("stroke-width='1.4'");

    const squiggleSvg = extractVar("--wave-squiggle-mask");
    expect(squiggleSvg).toContain("width='3840' height='10' viewBox='0 0 3840 10'");
    expect(squiggleSvg).toContain("d='M-12,5q6,5,12,0" + "t12,0".repeat(321) + "'");
    expect(squiggleSvg).toContain("stroke-width='1.6'");

    const grainSvg = extractVar("--wave-grain-mask");
    expect(grainSvg).toContain("width='672' height='14' viewBox='0 0 672 14'");
    expect(grainSvg).toContain("d='M-14,7q7,7,14,0" + "t14,0".repeat(49) + "'");
    expect(grainSvg).toContain("stroke-width='3'");

    expect(css).not.toMatch(/width='24' height='10'/);
    expect(css).not.toMatch(/width='28' height='14'/);
    expect(css).toContain("mask-image: var(--wave-header-mask);");
    expect(css).toContain("mask-image: var(--wave-squiggle-mask);");
    expect(css).toContain("mask-image: var(--wave-grain-mask);");
  });
});
