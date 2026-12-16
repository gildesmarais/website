import { afterEach, describe, expect, it, vi } from "vitest"
import { rememberModalOrigin, resolveMoviesModalReturn, takeModalOrigin } from "./modalReturn"

const origin = "https://gil.desmarais.de"

describe("resolveMoviesModalReturn", () => {
  it("defaults to catalog when referrer is empty", () => {
    expect(resolveMoviesModalReturn("", origin)).toEqual({
      fromList: false,
      href: "/movies/",
    })
  })

  it("treats /movies as a list referrer", () => {
    expect(resolveMoviesModalReturn(`${origin}/movies/`, origin)).toEqual({
      fromList: true,
      href: "/movies/",
    })
    expect(resolveMoviesModalReturn(`${origin}/movies`, origin)).toEqual({
      fromList: true,
      href: "/movies/",
    })
  })

  it("treats /movies/recommendations as a list referrer", () => {
    expect(resolveMoviesModalReturn(`${origin}/movies/recommendations`, origin)).toEqual({
      fromList: true,
      href: "/movies/recommendations",
    })
    expect(resolveMoviesModalReturn(`${origin}/movies/recommendations/`, origin)).toEqual({
      fromList: true,
      href: "/movies/recommendations",
    })
  })

  it("ignores cross-origin and unrelated paths", () => {
    expect(resolveMoviesModalReturn("https://other.example/movies/", origin)).toEqual({
      fromList: false,
      href: "/movies/",
    })
    expect(resolveMoviesModalReturn(`${origin}/about`, origin)).toEqual({
      fromList: false,
      href: "/movies/",
    })
  })

  it("defaults when referrer is not a valid URL", () => {
    expect(resolveMoviesModalReturn("not a url", origin)).toEqual({
      fromList: false,
      href: "/movies/",
    })
  })
})

describe("modal origin", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("remembers a film id once, then clears it", () => {
    const store = new Map<string, string>()
    vi.stubGlobal("sessionStorage", {
      setItem: (k: string, v: string) => store.set(k, v),
      getItem: (k: string) => store.get(k) ?? null,
      removeItem: (k: string) => store.delete(k),
    })
    rememberModalOrigin("tt0000001")
    expect(takeModalOrigin()).toBe("tt0000001")
    expect(takeModalOrigin()).toBeNull()
  })

  it("survives blocked storage", () => {
    vi.stubGlobal("sessionStorage", {
      setItem: () => {
        throw new Error("blocked")
      },
      getItem: () => {
        throw new Error("blocked")
      },
      removeItem: () => {},
    })
    expect(() => rememberModalOrigin("tt0000001")).not.toThrow()
    expect(takeModalOrigin()).toBeNull()
  })
})
