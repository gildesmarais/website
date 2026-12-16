/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config"
import { configDefaults } from "vitest/config"

export default getViteConfig({
  test: {
    // Agent worktrees under .claude/ hold other checkouts; their tests are not ours.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
})
