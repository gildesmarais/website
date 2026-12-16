import { describe, expect, it, vi } from "vitest"
import { spawnSync } from "node:child_process"
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { parse } from "yaml"

// Runs the real generator (scripts/gen-og-image.mjs) as the build does. Set OG_STRESS_DIR to keep renders.
const script = join(process.cwd(), "scripts/gen-og-image.mjs")
const outDir = process.env.OG_STRESS_DIR
const MAX = 1120 - 80
const LAST_BASELINE = 480

type Layout = { lines: string[]; size: number; last: number; widths: number[] }
const run = (specs: object, ...flags: string[]) =>
  spawnSync(process.execPath, [script, "--stdin", ...flags], {
    input: JSON.stringify(specs),
    maxBuffer: 64 * 1024 * 1024,
  })
const post = (title: string) => ({ kind: "post", title, date: "2026-01-01" })
const words = (n: number) => {
  const base =
    "Shipping small changes safely through a pipeline that checks every single step before release and "
  let out = ""
  while (out.length < n) out += base
  return out.slice(0, n).trimEnd().replace(/ \S*$/, "")
}
function expectFits(l: Layout) {
  expect(l.lines.length).toBeLessThanOrEqual(3)
  for (const w of l.widths) expect(w).toBeLessThanOrEqual(MAX)
  expect(l.last).toBeLessThanOrEqual(LAST_BASELINE)
}

const synthetic: Record<string, string> = {
  "words-60": words(60),
  "words-83": words(83),
  "words-110": words(110),
  "words-140": words(140),
  "german-compound": "Donaudampfschifffahrtsgesellschaftskapitänsmütze und Kaffeefilter",
  identifier: "NET::ERR_CERT_AUTHORITY_INVALID_EXTREMELY_LONG_IDENTIFIER_NAME",
  "long-url": "Reading https://example.com/some/very/long/path/to/a/resource-with-a-long-slug.html today",
  "german-umlauts": "Über größere Änderungen: Müßige Gedanken zu Prüfungen, Bücherregalen und Lösungswegen",
  unbreakable: "Pneumonoultramicroscopicsilicovolcanoconiosisandotherextremelylongunbreakablewords",
}

// Each case spawns the generator, which measures text by rendering it.
vi.setConfig({ testTimeout: 120_000 })

describe("og post title fit", () => {
  for (const [name, title] of Object.entries(synthetic)) {
    it(`${name} fits or throws the helpful error`, () => {
      const layout = run({ [name]: post(title) }, "--layout")
      if (layout.status === 0) {
        expectFits((JSON.parse(layout.stdout.toString()) as Record<string, Layout>)[name]!)
        const png = run({ [name]: post(title) })
        expect(png.status).toBe(0)
        if (outDir) {
          mkdirSync(outDir, { recursive: true })
          const b64 = (JSON.parse(png.stdout.toString()) as Record<string, string>)[name]!
          writeFileSync(join(outDir, `${name}.png`), Buffer.from(b64, "base64"))
        }
      } else {
        const err = layout.stderr.toString()
        expect(err).toContain(name)
        expect(err).toContain("ogTitle")
      }
    })
  }

  it("rejects unbreakable words and titles that need more than 3 lines", () => {
    for (const name of ["unbreakable", "words-140"]) {
      const r = run({ [name]: post(synthetic[name]!) })
      expect(r.status, name).not.toBe(0)
      expect(r.stderr.toString(), name).toContain("ogTitle")
    }
  })

  it("breaks an over-wide identifier at _ and :: instead of overflowing", () => {
    const r = run({ id: post(synthetic.identifier!) }, "--layout")
    expect(r.status).toBe(0)
    expect((JSON.parse(r.stdout.toString()) as Record<string, Layout>).id!.lines.length).toBeGreaterThan(1)
  })

  it("fits every real post title", () => {
    const dir = join(process.cwd(), "src/content/blog")
    const specs: Record<string, object> = {}
    for (const f of readdirSync(dir).filter((f) => /\.mdx?$/.test(f))) {
      const fm = parse(readFileSync(join(dir, f), "utf8").split(/^---$/m)[1]!) as {
        title: string
        ogTitle?: string
        draft?: boolean
      }
      if (!fm.draft) specs[f.replace(/\.mdx?$/, "")] = post(fm.ogTitle ?? fm.title)
    }
    expect(Object.keys(specs).length).toBeGreaterThanOrEqual(28)
    const r = run(specs, "--layout")
    expect(r.stderr.toString()).toBe("")
    const layouts = JSON.parse(r.stdout.toString()) as Record<string, Layout>
    for (const l of Object.values(layouts)) expectFits(l)
    if (outDir) {
      const longest = Object.entries(specs)
        .sort(([, a], [, b]) => (b as { title: string }).title.length - (a as { title: string }).title.length)
        .slice(0, 3)
      const png = JSON.parse(run(Object.fromEntries(longest)).stdout.toString()) as Record<string, string>
      mkdirSync(outDir, { recursive: true })
      for (const [n, b64] of Object.entries(png))
        writeFileSync(join(outDir, `real-${n}.png`), Buffer.from(b64, "base64"))
    }
  })

  it("renders the fixed cards (home, résumé, projects) without throwing", () => {
    const r = run({
      home: { kind: "home" },
      resume: {
        kind: "resume",
        headline: "Senior Software Engineer for data systems",
        facts: [
          ["a", "b"],
          ["c", "d"],
          ["e", "f"],
        ],
        availability: "Open to work",
      },
    })
    expect(r.stderr.toString()).toBe("")
    expect(r.status).toBe(0)
  })
})
