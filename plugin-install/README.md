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

- `claude plugin details` only works on a plugin that is already installed.
- A user-scope install adds one line to `~/.claude/settings.json`; a project-scope install adds it to `.claude/settings.json` in the repo.
- Right after `uninstall`, the setting was gone and `claude plugin list` showed nothing, but the plugin's files were still in `~/.claude/plugins/cache/`. The project-scope uninstall also left an empty `.claude/settings.json` in the repo.

One run on one version; later versions may behave differently.
