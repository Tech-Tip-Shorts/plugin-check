# Plugin Check

Test runs behind the **Plugin Check** videos on [Tech Tip Shorts](https://www.youtube.com/@tech_tip_shorts): one Claude Code plugin or skill per episode, run for real.

Each folder is one episode: the prompt we used, what the plugin added, the numbers from the run, and screenshots or files it produced.

## How the tests are run

- Every run happens in a throwaway container with nothing else on it, started fresh for each plugin.
- When we compare "with" and "without" a plugin, both runs use the same prompt, the same Claude Code version and the same model.
- Numbers (time, turns, tokens) are the ones Claude Code reports. Dollar figures are its list-price estimate, not a bill.
- One run each, or two where the folder says so. These are examples, not benchmarks: run it yourself before you rely on a number here.

## Episodes

| Episode | Plugin | Folder |
| --- | --- | --- |
| Claude Code plugins, start to finish | commit-commands 1.0.1 (Anthropic's built-in directory) | [plugin-install](plugin-install/) |
| Taste skill: can a skill stop Claude Code making generic pages? | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) 2.5.1 | [taste-skill](taste-skill/) |
| Three design skills and the built-in one, on one prompt | UI UX Pro Max 2.15.0, Impeccable 4.13.16, taste-skill 2.5.1 | [design-skills](design-skills/) |
| Caveman: does it really save tokens? | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) 5.1.0 (the skill; its proxy was not run) | [caveman](caveman/) |
| Matt Pocock's skills vs Superpowers | [mattpocock/skills](https://github.com/mattpocock/skills) 1.3.1, [obra/superpowers](https://github.com/obra/superpowers) 7.1.0 | [pocock-vs-superpowers](pocock-vs-superpowers/) |

Plugins belong to their authors; we link to them rather than copy them here.
