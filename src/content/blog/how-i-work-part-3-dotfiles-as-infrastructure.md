---
title: "How I work, part 3: dotfiles as infrastructure"
date: 2026-12-16
description: "How I give every git repo one color and glyph, track my coding agent's config like any other dotfile, and delete what my shell history says I never use."
language: "en"
draft: false
---

This is the third part of my "How I work" series. In case you missed them, read [part 1](/blog/working-productively) and [part 2](/blog/how-i-work-part-2-the-command-line) first. This part covers what changed in my [dotfiles repository](https://github.com/gildesmarais/dotfiles) since then, mostly in the last months.

## One mark per repo

I usually have several Ghostty tabs open, and most of them run a coding agent session. Reading paths to tell them apart got old, so I gave every git repo one color and one glyph.

[`scripts/repo-mark`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/repo-mark) takes a directory, finds its git root and prints a color, a glyph and the repo name. It hashes the path of the root, so a repo keeps its mark as long as it stays where it is. Hue alone tops out near eight clearly distinct colors. That's why shape is a second channel: six colors times four glyphs make 24 marks.

```sh
set -- '#3ddc5a' '#00e5ff' '#3d6bff' '#a35cff' '#ff5cc8' '#f0f0f0'
shift $((sum % 6))
hex=$1
set -- ● ◆ ▲ ■
shift $((sum / 6 % 4))
echo "$hex $1 $name"
```

Red and yellow are not in the palette because they mean warning and error in my prompt and status line. Orange belongs to the dotfiles repo alone.[^1]

One script owns the mark, and four places read it:

- the zsh prompt starts with the glyph in the repo color.
- the Ghostty tab title shows glyph and repo name, plus the command while it runs.
- the Ghostty cursor takes the repo color. Titles can't be colored, so the cursor has to.
- the agent's status line and notifications use the same mark.

To set the cursor color, my `zshrc` sends an escape sequence before every prompt:

```zsh
_tab_title_precmd() {
  print -rn -- $'\e]0;'"$(_tab_title_base)"$'\a'
  # OSC 12 cursor color, re-sent each prompt in case a program changed it
  [[ -n ${REPO_COLOR:-} ]] && print -rn -- $'\e]12;'"$REPO_COLOR"$'\a'
}
```

Ghostty and my coding agent both want to set the tab title themselves. I switched that off in the [Ghostty config](https://github.com/gildesmarais/dotfiles/blob/master/Library/Application%20Support/com.mitchellh.ghostty/config.ghostty) (`shell-integration-features = no-title`) and in [`claude/settings.json`](https://github.com/gildesmarais/dotfiles/blob/master/claude/settings.json) (`CLAUDE_CODE_DISABLE_TERMINAL_TITLE`).

## Status line

[`scripts/claude-statusline`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/claude-statusline) prints the repo mark, the branch with a `*` when the tree is dirty, context use, the model and the lines changed. Plan usage appears once it reaches 70%. Context and usage turn yellow at 60% and red at 80%, so those two colors only ever mean one thing:

```sh
level() {
  if [ "$1" -ge 80 ]; then printf %s "$red"
  elif [ "$1" -ge 60 ]; then printf %s "$yellow"
  fi
}
```

With several sessions open, I also want to know which one waits for me. [`scripts/claude-attention`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/claude-attention) is a hook that puts an hourglass in front of the tab title when the agent asks for input and removes it with my next prompt. Notifications arrive under the repo's mark. The hook runs asynchronously on four events:

```json
"Notification": [
  { "hooks": [{ "type": "command", "command": "~/.scripts/claude-attention", "async": true }] }
],
```

The other three are `Stop`, `UserPromptSubmit` and `PostToolUse`.

## Agent config

My global coding agent config lives in the dotfiles repo under [`claude/`](https://github.com/gildesmarais/dotfiles/blob/master/claude/settings.json): settings, hooks, my global [`CLAUDE.md`](https://github.com/gildesmarais/dotfiles/blob/master/claude/CLAUDE.md) and the skills. `rcup` links them like any other dotfile. A new machine gets the same agent behavior as the old one, and a change to a permission rule is a commit I can read later.

The permission rules sit in the same file. Reading env files, `~/.ssh` and `~/.aws` is denied, and so are force pushes:

```json
"Read(//**/.env)",
"Read(~/.ssh/**)",
"Read(~/.aws/**)",
"Bash(git push*--force*)",
```

Skills have one home, [`agents/skills`](https://github.com/gildesmarais/dotfiles/tree/master/agents/skills). I experiment in any repo, run `skill promote <name>` once a skill proves useful, and `rcup` installs it for both of my agents. [`scripts/skill`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/skill) also renames and lists, and `make up` runs its `prune` and `lint`.

I relied on remembering to run `make ready` before pushing. I now have a hook for that, [`scripts/claude-gate`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/claude-gate). After a green `make ready` it records the tree id of the working tree. Before a `git push` it looks for that record:

```python
decide(
    "deny",
    "Push gate: no green `make ready` recorded for this commit's tree. "
    "Run `make ready` in the repo, then push.",
)
```

Force pushes ask me first. Polling CI with `gh pr checks --watch` is refused in favor of a script that waits once per push. The gate reads shell commands with regular expressions, so it counts only a foreground `make ready` whose exit status decides the command's status. A pipe after `make` hides the exit code, and such a run doesn't count. I'd rather re-run than trust a guess.

Agents also got their own shell rules. Without a TTY, the interactive `mv` and `rm` aliases reported success and did nothing. Agent shells now allow overwrites:

```zsh
# agents have no TTY to answer overwrite guards; zpreztorc drops safe-ops too
if [ -n "${CLAUDECODE:-}${AIDER:-}" ]; then
  setopt clobber
fi
```

The `cd` shim from zoxide is interactive-only for the same reason. `GIT_TERMINAL_PROMPT=0` and `GH_PROMPT_DISABLED=1` make credential prompts fail fast instead of hanging.

## Pruning

[One commit](https://github.com/gildesmarais/dotfiles/commit/aa789d1) removed a second `compinit` and a second autosuggestions load from my zsh setup. Prezto already runs a cached `compinit`, and my `zshrc` ran an uncached one again. Interactive startup is about 1.8 times faster since.

[Another](https://github.com/gildesmarais/dotfiles/commit/035fe1a) deleted 30 lines of aliases that never appear in my shell history, among them `gmain`, `brew-search` and `lsusb`. `git-changed` and `git-staged` stayed.

My old `fzf_git_switch` function is gone from the `zshrc`. It is [`scripts/gco`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/gco) now. Without arguments it opens the fzf picker over local and remote branches; `gco main` finds the default branch whatever the repo calls it. It also solves a problem the function never did: `git switch` refuses a branch that another worktree has checked out. The script finds that worktree and prints its path:

```sh
worktree_for() {
  git worktree list --porcelain | awk -v ref="refs/heads/$1" '
    /^worktree / { path = substr($0, 10) }
    $0 == "branch " ref { print path; exit }
  '
}
```

A small `gco` function in my [`profile`](https://github.com/gildesmarais/dotfiles/blob/master/profile) then runs `cd` there.

## Bootstrap

The [README](https://github.com/gildesmarais/dotfiles/blob/master/README.md#getting-started) has four steps. Install Homebrew by hand, then clone and install:

```sh
git clone git@github.com:gildesmarais/dotfiles.git ~/.dotfiles && make -C ~/.dotfiles install
```

`make install` runs `brew bundle`, `rcup` and a lint of the skill store. Then I run `topgrade` and create `~/.gitconfig.local`. The managed `gitconfig` includes that file and holds neither my identity nor my signing key.

`make up` keeps a machine in sync: it pulls, runs `rcup`, prunes orphan skill links and lints the store. topgrade calls it. Every `rcup` also runs [`hooks/post-up`](https://github.com/gildesmarais/dotfiles/blob/master/hooks/post-up), which installs, upgrades and prunes my global [mise](https://mise.jdx.dev/) tools. macOS settings go through [`scripts/macos-defaults-apply`](https://github.com/gildesmarais/dotfiles/blob/master/scripts/macos-defaults-apply), a guided wizard that also prompts for the tweaks I can't script.

## Outlook

That's it for the third part. The GUI applications I promised at the end of part 2 will be part 4.

[^1]: It is the only repo with a pinned color. The dotfiles deserve one.
