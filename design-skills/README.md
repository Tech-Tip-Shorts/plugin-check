# Three design skills and the built-in one

**Watch:** [the video](https://www.youtube.com/watch?v=KMO_JL53WxA)

Tested on December 17, 2026: Claude Code 2.1.322, the same model for every run, one fresh container per skill. The Taste run is from December 16 and has [its own folder](../taste-skill/).

We picked the three skills by GitHub stars on the day: [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (164,989), [Taste](https://github.com/Leonxlnx/taste-skill) (130,402) and [Impeccable](https://github.com/pbakaus/impeccable) (127,779).

## The prompt

```
Build a landing page for an analytics tool. Plain HTML and CSS in index.html.
```

## Results

| Run | Time | Turns | List-price estimate | Left in the project |
| --- | --- | --- | --- | --- |
| No plugin (built-in `frontend-design` fired) | 4 min 51 s | 34 | $2.73 | one 51 KB `index.html` |
| UI UX Pro Max 2.15.0, plain prompt | 2 min 55 s | 18 | $1.55 | one 28 KB `index.html` |
| UI UX Pro Max 2.15.0, called by name | 2 min 23 s | 9 | $1.38 | one 29 KB `index.html` |
| Impeccable 4.13.16 | 5 min 41 s | 26 | $2.81 | 4 files, 44 KB |
| Taste 2.5.1 | 58 min 39 s | 66 | $9.29 | a 45 KB `index.html` plus 37 MB of kit files |

Full numbers: [results.json](results.json).

## What we found

**There was no plain run.** With no plugin installed, the session log shows Claude loading two skills that came with the Claude login we used: Anthropic's `frontend-design`, and `dataviz` for the chart. So the comparison is three third-party skills against the design skill already there. Your account may differ.

**UI UX Pro Max did not load until we named it.** `claude plugin details` reported seven skills, no hooks and about 1,073 tokens added to every session. With the plain prompt, Claude loaded the built-in `frontend-design` again and none of the plugin's skills, so that page is a second built-in page. Started as `/ui-ux-pro-max:ui-ux-pro-max <prompt>`, it was the fastest and cheapest run.

**Impeccable's checker ran from a hook.** `details` reported one skill, five agents and three hooks (SessionStart, PostToolUse, Stop). In our run the checker reported once, from the Stop hook, after Claude said the page was ready. It raised six findings. By Claude's own closing summary it changed the code for four and recorded two as exceptions; only one of those changes (a line height, 1.25 to 1.3) altered how the page renders. The skill's direction step stopped at a question about sharing usage data, which this headless run could not answer, so Claude chose the page's direction itself.

**Taste took an hour.** About 44 of its 58 minutes were its browser checker. Details are in [its folder](../taste-skill/).

## Our ranking

Looks are a matter of taste, so we ranked on what you get for the time and money:

1. The built-in skill: free, already running, and its page held up.
2. Impeccable: about the same cost, plus a check we did not ask for.
3. UI UX Pro Max: the cheapest run, but only when called by name.
4. Taste: a careful page at twelve times the wait.

## The pages

Each is complete in one file; they load web fonts from Google Fonts.

- [pages/built-in/index.html](pages/built-in/index.html)
- [pages/ui-ux-pro-max-not-named/index.html](pages/ui-ux-pro-max-not-named/index.html)
- [pages/ui-ux-pro-max-by-name/index.html](pages/ui-ux-pro-max-by-name/index.html)
- [pages/impeccable/index.html](pages/impeccable/index.html)

Every page invents its product, numbers and customer names.

## Screenshots

Taken in the same containers. First screen at 1440x900:

**Built-in**

![Landing page from the built-in skill](screenshots/built-in.png)

**UI UX Pro Max, called by name**

![Landing page from UI UX Pro Max](screenshots/ui-ux-pro-max-by-name.png)

**Impeccable**

![Landing page from Impeccable](screenshots/impeccable.png)

Whole page: [built-in](screenshots/built-in-full.png), [UI UX Pro Max by name](screenshots/ui-ux-pro-max-by-name-full.png), [Impeccable](screenshots/impeccable-full.png). The plain-prompt UI UX Pro Max run: [first screen](screenshots/ui-ux-pro-max-not-named.png).

## One run is one run

The plain prompt took 2 min 54 s on December 16 and 4 min 51 s on December 17, and produced a different page each time. Treat every number here as an example and rerun it yourself.
