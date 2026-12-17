# Installing a Claude Code plugin, start to finish

Run on December 16, 2026 with Claude Code 2.1.322 in a throwaway container, using `commit-commands` 1.0.1 from Anthropic's built-in plugin directory.

Every command and its output, in order, is in [run.txt](run.txt).

## The commands

```
claude plugin marketplace list
claude plugin install commit-commands
claude plugin list
claude plugin details commit-commands
claude plugin disable commit-commands
claude plugin enable commit-commands
claude plugin update commit-commands
claude plugin install commit-commands --scope project
claude plugin uninstall commit-commands
```

## What we saw

| | |
| --- | --- |
| Plugins listed in the built-in directory | 5,516 |
| Install time | about 2 seconds |
| What it added | 3 skills, 0 agents, 0 hooks, 0 MCP servers |
| Tokens added to every session | about 105 |
| Size on disk | 36 KB (a manifest, a README, a licence, three markdown files) |
| One `/commit-commands:commit` | about 4 seconds, 2 turns |

- `claude plugin details <name>` on its own only knows installed plugins, but you can check a plugin before installing it; see below.
- A user-scope install adds one line to `~/.claude/settings.json`; a project-scope install adds it to `.claude/settings.json` in the repo.
- Right after `uninstall`, the setting was gone and `claude plugin list` showed nothing, but the plugin's files were still in `~/.claude/plugins/cache/`. The project-scope uninstall also left an empty `.claude/settings.json` in the repo.

## Checking a plugin before you install it

A second run the same day, in a fresh container with nothing installed. Every command and its output is in [check-before-install.txt](check-before-install.txt).

```
claude plugin list --available --json        # every plugin's source: repository, folder, commit
git clone --depth 1 https://github.com/anthropics/claude-plugins-official.git
find plugins/commit-commands -type f         # read what is in it
claude --plugin-dir plugins/commit-commands plugin details commit-commands
```

- `claude plugin details commit-commands` said `Plugin "commit-commands" not found` and pointed at `--plugin-dir <path>`.
- The catalog entry for `commit-commands` named its source: `github.com/anthropics/claude-plugins-official`, folder `plugins/commit-commands`, and a commit hash.
- The folder held the same six files (36 KB) that an install puts in the cache: no hooks folder, no server config.
- `details` against the folder printed the same report as after installing (3 skills, 0 agents, 0 hooks, 0 servers, about 105 tokens always on), and `claude plugin list` still said no plugins were installed.

Anthropic's docs say a plugin can run code on your computer with access to your files and shell, and that Anthropic does not verify what plugins contain ([Plugin security and trust](https://code.claude.com/docs/en/plugins/security)). Hooks and servers are the parts that run code, so look for those first.

Two runs on one version; later versions may behave differently.
