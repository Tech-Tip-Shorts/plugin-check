# taste-skill

Tested on December 16, 2026: Claude Code 2.1.322, [taste-skill](https://github.com/Leonxlnx/taste-skill) 2.5.1 (commit `952435f`), the same model for both runs.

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

`details` reported one skill (`design-taste-frontend`), no hooks or servers listed, about 331 tokens added to every session and about 10.9k when the skill fires. The skill also needs Node 22 or newer and Chrome, Edge or Chromium, because it checks its page in a real browser.

## Results

| | Without the skill | With the skill |
| --- | --- | --- |
| Total time | 2 min 28 s | 75 min 47 s |
| Time the model was working | 2 min 27 s | 11 min 48 s |
| Turns | 9 | 68 |
| Files in the project | one 29 KB `index.html` | `index.html` plus 37 MB of kit files in `assets/` |
| List-price estimate | $1.26 | $9.23 |

Most of the 75 minutes was not Claude: about 64 minutes went to commands, mainly the skill's own browser checks (6 layout checks at five screen sizes, 3 finish-gate runs, 3 screenshot passes), each followed by fixes. Our container has no GPU and a 4 GB memory limit, so expect those checks to be faster on a normal laptop.

The skill finished with `GATE: PASS`, one checker failure left (a section gap at 1024px wide) and 69 warnings it chose to leave.

Full numbers: [results.json](results.json).

## Screenshots

First screen at 1440x900, taken in the same container.

**Without the skill**

![Landing page built without the skill](screenshots/without-skill.png)

**With the skill**

![Landing page built with the skill](screenshots/with-skill.png)

## What we took from it

The plain run was already far from a generic template. The skill's page is more polished and was checked in a browser, at a real cost in time and project size. Run your prompt plain first, then decide.

The two generated pages are not in this folder yet; they will be added on the next run.
