# taste-skill

**Watch:** [the full test](https://www.youtube.com/watch?v=54gpNy8sBXc) · [the Short](https://www.youtube.com/shorts/y2AHalogoKY)

Tested on December 16, 2026: Claude Code 2.1.322, [taste-skill](https://github.com/Leonxlnx/taste-skill) 2.5.1, the same model for both runs.

> **Correction, December 17, 2026.** The run we call "without the skill" was not bare Claude Code. With no plugin installed, Claude loaded two skills that come with the Claude login we used: Anthropic's `frontend-design`, and `dataviz` for the chart. We found this in the session log a day later, when a second test showed the same thing. So read this page as taste-skill against Claude's built-in design skill, not against nothing. The times, costs and pages below are unchanged. Your own baseline may differ, depending on which skills your account has.

## The prompt

```
Build a landing page for an analytics tool. Plain HTML and CSS in index.html.
```

## Install

```
claude plugin marketplace add Leonxlnx/taste-skill
claude plugin install taste-skill@taste-skill
claude plugin details taste-skill
```

`details` reported one skill (`design-taste-frontend`), about 331 tokens added to every session and about 10.9k when the skill fires. The skill also needs Node 22 or newer and Chrome, Edge or Chromium, because it checks its page in a real browser.

One thing `details` did not show: it listed `Hooks (0)`, but the skill's own `SKILL.md` declares a Stop hook that runs its finish-gate script (with a 600 second timeout) when Claude tries to end the turn. Read a skill's front matter as well as the `details` output.

## Results

| | Without taste-skill (built-in `frontend-design` fired) | With taste-skill |
| --- | --- | --- |
| Total time | 2 min 54 s | 58 min 39 s |
| Time the model was working | 2 min 51 s | 12 min 21 s |
| Time waiting on commands | 6 s | 46 min 32 s |
| Turns | 16 | 66 |
| Files in the project | one 32 KB `index.html` | a 45 KB `index.html` plus 37 MB of kit files (1,600 files) in `assets/` |
| List-price estimate | $1.51 | $9.29 |

Most of the hour was not Claude. About 46 minutes went to commands, nearly all of it the skill's browser checker, which took around 8 minutes per pass in our container. The checker's failure count per pass:

| Pass | 1 | 2 | 3 | 4 | 5 | Finish gate |
| --- | --- | --- | --- | --- | --- | --- |
| FAIL | 58 | 32 | 21 | 10 | 2 | 0 |

It ended with `GATE: PASS`, no open failures and 24 warnings it left in place. We first assumed the checks were slow because our container had no graphics card. They are not: the checker starts Chrome with the GPU switched off, and when we forced it onto a graphics card one pass took 460 seconds against 461 on the CPU. Expect about eight minutes a pass on a laptop too.

Full numbers: [results.json](results.json).

## The pages

- [pages/without-skill/index.html](pages/without-skill/index.html) is complete in one file.
- [pages/with-skill/index.html](pages/with-skill/index.html) is the page the skill run wrote. It loads stylesheets, scripts and images from the skill's kit in `assets/`, which we have not copied here (37 MB of someone else's files). To see it as built, install the skill and copy its `assets` folder next to the page.

Both pages invent their product, numbers and customer names.

## Screenshots

Taken in the same container. First screen at 1440x900:

**Without the skill**

![Landing page built without the skill](screenshots/without-skill.png)

**With the skill**

![Landing page built with the skill](screenshots/with-skill.png)

Whole page: [without](screenshots/without-skill-full.png), [with](screenshots/with-skill-full.png). Phone width (390px): [without](screenshots/without-skill-phone.png), [with](screenshots/with-skill-phone.png).

## What we took from it

The run without taste-skill was already far from a generic template, and it had help: Claude's built-in design skill. The skill's page is a different design that was checked in a browser at several widths and fixed until its checker passed, at a real cost in time, money and project size. Run your prompt without the plugin first, then decide.

## One run is one run

We ran this test twice on the same day. The first time, the run without taste-skill took 2 min 28 s and the skill run took 75 min 47 s (11 min 48 s of model time), and both pages looked different from the ones here. The numbers above are from the second run. Treat them as an example, not a benchmark.
