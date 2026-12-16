---
title: "How I work, part 3: dotfiles"
date: 2026-12-16
description: "What changed in my dotfiles lately: repo marks, tab titles, a new theme, two macOS scripts and a shorter shell setup."
language: "en"
tags:
  - macos
  - programming
  - reference
  - software
draft: false
---

This is the third part of my "How I work" series. In case you missed it, read [part 2 about the command line](/blog/how-i-work-part-2-the-command-line); part 1 is [here](/blog/working-productively). In this part I describe what changed in my dotfiles since March, mostly around terminal tabs, macOS scripts and shell cleanup.

The repo lives at [gildesmarais/dotfiles](https://github.com/gildesmarais/dotfiles). [rcm](https://github.com/thoughtbot/rcm) links the files into `$HOME`.

## Repo marks

I work in five or more terminal tabs at once. I used to read paths to tell them apart. Now one script, `repo-mark`, maps the git root of a folder to a color, a glyph and a display name. The color comes from a stable hash of the root path.

The zsh prompt, the Ghostty tab title and the Ghostty cursor color all read from that script, so each fact has one owner. The dotfiles repo itself is pinned to my accent orange. Red and yellow are excluded from the palette, because they keep their meaning as warning and error. The glyph is a second channel, because similar hues were hard to tell apart.[^1]

## Tab titles

Two zsh hooks, `precmd` and `preexec`, set the Ghostty tab title to the repo name and the running command. Before that, tabs showed a truncated working directory.

## Theme

`neon-ember` has one accent, `#ff8800`. The script `neon-ember-palette` generates the rest in OKLCH: the hues share one lightness per tier and each has a contrast of at least 8:1 against the background. Ghostty, starship, fzf, bat, delta, lazygit, tig, lsd, bottom and vim follow it. The Ghostty palette is now the only copy of the colors. Before that I retuned ten places by hand.

## macOS scripts

Two scripts in `scripts/` handle the system itself:

- `macos-defaults-apply`: a `defaults write` script based on [Mathias Bynens' `.macos`](https://github.com/mathiasbynens/dotfiles). By default it is a dry run: it lists each setting that differs from its current value and writes nothing. `--apply` writes only those. It covers Finder (hidden files, extensions, path bar), a fast key repeat, an auto-hiding Dock, a screenshot folder, and tap to click with three-finger drag. At the end it names the apps to restart and prints the manual steps that cannot be scripted. It never prompts. I run it on a new machine.
- `macos-cache-clean`: frees disk space by clearing caches that rebuild on demand: Homebrew, Xcode DerivedData, npm, pnpm, uv, cargo, Docker build cache, and the caches of editors, browsers and chat apps. It deletes nothing without `--apply`; the dry run prints a size per item. It skips a cache while a running process holds it, so an open Xcode or an `npx`-launched tool keeps working. `--deep` adds the slow-to-restore ones, such as old simulator runtimes, Gradle, Hugging Face models and Time Machine local snapshots. `--only xcode|pkg|apps|system` limits it to one group. It never touches documents, keychains, Mail or iOS backups; backups show up as a hint only.

## Coding agents

The settings and global instructions for my coding agents live in the same repo and link the same way. Their skills are tracked there too, and a `skill` script keeps that store tidy. I stopped re-deriving the setup on each machine.

## Sync

`make install` runs `brew bundle` and `rcup`. `make up` is the one entry point to sync: pull, `rcup`, prune and lint the skill store. topgrade calls `make up`, and every `rcup` converges the mise tools.

To set up a new machine:

1. Install Homebrew.
2. Clone the repo.
3. Run `make -C ~/.dotfiles install`.
4. Run `topgrade`.
5. Create `~/.gitconfig.local`.

The gitconfig is managed; identity and signing stay in `~/.gitconfig.local`, per machine. mise owns the global tool versions, and the Brewfile lists only tools I use. Ruby and pnpm follow major versions in the mise config, and Renovate proposes the upgrades.

## Deleting

The zsh startup is about 1.8x faster since I removed a duplicate `compinit` and a duplicate autosuggestions load. I pruned aliases that my shell history showed as unused.

`gco` moved out of `zshrc`. It is now `scripts/gco`: a picker that prints the worktree holding a branch, plus a wrapper in `profile` that `cd`s there. I wrote it because `git switch` refuses branches checked out in another worktree. `-b` works, and `main` and `master` resolve to the default branch.

I dropped tmux and wezterm, and use Ghostty now. Asdf leftovers are gone.

## Outlook

That's it for the third part. The fourth part will be about how I work with other people. Stay tuned.

[^1]: I added this on 2026-12-01, right after I judged tab titles not informative enough.
