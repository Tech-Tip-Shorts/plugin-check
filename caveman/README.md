# Caveman

**Watch:** [the full test](https://www.youtube.com/watch?v=r1GQjoHwAsc) · [the Short](https://www.youtube.com/shorts/IPa0JWtSOdo)

Tested on December 18, 2026 (UTC): Claude Code 2.1.322, [Caveman](https://github.com/JuliusBrussee/caveman) 5.1.0 (commit `c5fea1e`), the same model for every run, fresh containers.

**We tested the skill only.** Caveman is two things: a skill (instructions that change how Claude writes) and a separate local proxy that sits between Claude Code and the model. The "42.9% cheaper whole Claude Code sessions" at the top of its README is measured through the proxy. A program in that position carries your Claude login on every request, so we did not install or run it, and nothing here is a test of it.

## What we compared

| Name | What it is |
| --- | --- |
| Plain | Claude Code, nothing added |
| Two words | No plugin; ` Answer concisely.` added to the end of every prompt |
| Caveman | Plugin installed, `CAVEMAN_DEFAULT_MODE=caveman` |
| Ultracave | Plugin installed, `CAVEMAN_DEFAULT_MODE=ultracave` (its stronger mode; short tasks only) |

Every figure below is the average of two runs. 76 prompts in all.

## Install

```
claude plugin marketplace add JuliusBrussee/caveman
claude plugin install caveman@caveman
claude plugin details caveman
```

This is the plugin. The `npx` installer shown first on the project page also sets up the proxy; we did not use it.

`details` reported 23 skills, 3 agents, 4 hooks (SessionStart, SubagentStart, UserPromptSubmit, SessionEnd) and "Always-on: ~1,991 tok added to every session". In our logs the first request of a Caveman session was about 3,000 to 3,900 tokens larger than plain's, because the SessionStart hook also loads the full rules. Full output: [run/install-output.txt](run/install-output.txt).

In a scripted run (`claude -p`) Caveman starts switched off. Set `CAVEMAN_DEFAULT_MODE` to turn it on:

```
CAVEMAN_DEFAULT_MODE=caveman claude -p "<prompt>" --output-format json
```

## The project

A small invoicing tool made up for this test, in two sizes:

- [project/short-tasks](project/short-tasks): one source file and one test file, with two bugs that make the tests fail.
- [project/ten-prompts](project/ten-prompts): a command-line tool in eight files, with passing tests.

## Short tasks

Each run was a new session in a fresh copy of the project.

**Fix** prompt:

```
The tests in this project fail. Find out why, fix the bugs, then add a discount option to total() (a fraction such as 0.1 for ten percent off, applied before tax) with tests for it. Finish by telling me what you changed.
```

| | Final reply, characters | Output tokens | Cost | Tests |
| --- | --- | --- | --- | --- |
| Plain | 1,132 | 1,711 | $0.30 | 9 of 9, both runs |
| Two words | 872 | 1,404 | $0.27 | 7 of 7 |
| Caveman | 683 | 1,509 | $0.35 | 8 of 8 |
| Ultracave | 541 | 1,538 | $0.35 | 8 of 8 |

**Explain** prompt:

```
Explain how this project works: what each file does, how a total is calculated, and two things you would improve. Do not change any files.
```

| | Final reply, characters | Output tokens | Cost |
| --- | --- | --- | --- |
| Plain | 2,257 | 1,290 | $0.26 |
| Two words | 1,514 | 1,053 | $0.25 |
| Caveman | 1,557 | 1,222 | $0.32 |
| Ultracave | 1,523 | 1,233 | $0.31 |

What we read from this:

- Caveman's replies were shorter: 40% on the fix (52% for ultracave) and 31% on the explanation.
- Output tokens fell much less, 12% on the fix and 5% on the explanation. Output tokens also count the code, the tool calls and the model's thinking, which Caveman does not shorten.
- Cost went up 17 to 22%. The plugin loads its rules at the start of every session and adds a reminder to every prompt. That was about five cents a session here, and tasks of about 15 seconds did not earn it back. Several short tasks in one session would pay the start-up cost once.

## Ten prompts in one conversation

One session per run, each prompt sent with `--continue`. Ultracave was not run here.

1. Give me a tour of this codebase: what each module does and how they depend on each other.
2. Walk me through exactly what happens, function by function, when I run: `node bin/invoice.js create acme widget:2:19.99 --tax NY`
3. How is tax calculated here, and what edge cases does it get wrong or ignore?
4. What happens if the storage file is corrupted or two processes write at once? Do not change anything yet.
5. Review src/storage.js and src/numbering.js for bugs and risks, most serious first.
6. Add validation to createInvoice so a negative or non-numeric price or quantity is rejected with a clear error, and add tests for it. Run the tests.
7. Explain the change you just made and why you did it that way.
8. How would you add multi-currency support to this project? Give me a plan only, no code changes.
9. Compare two ways of adding PDF output for invoices and recommend one for this project.
10. Summarise everything we covered as onboarding notes for a new teammate.

| | Reply characters | Output tokens | Tokens read | Time | Session cost (run 1, run 2) |
| --- | --- | --- | --- | --- | --- |
| Plain | 35,921 | 26,124 | 854,452 | 4 min 28 s | $2.17 ($2.10, $2.25) |
| Caveman | 26,755 | 23,378 | 907,720 | 4 min 00 s | $2.08 ($2.08, $2.08) |
| Two words | 18,591 | 12,760 | 407,588 | 2 min 11 s | $1.05 ($1.08, $1.02) |

What we read from this:

- **Caveman: about level.** Replies were 26% shorter and output tokens 11% fewer. The session cost 4% less, but our two plain sessions were 7% apart from each other, so that is not a result.
- **Two words: 52% cheaper.** About half of the saving is the shorter output. The rest is input: those sessions added about half as much to the conversation, with shorter replies and fewer commands run (three and four tool calls against seven and nine for plain).
- Caveman's shorter replies did not shrink the conversation. It read slightly more than plain.

### A caution on test counts

Prompt 6 asked for validation with tests. Plain reported nine new tests in both sessions, Caveman four and seven, two words three and three. That is mostly packaging: plain made one test for each bad input, and the others checked the same inputs inside one test. All tests passed in every session. The diffs are in [produced](produced) if you want to judge the code yourself.

## What the project itself says

Read at commit `c5fea1e`:

- [docs/HONEST-NUMBERS.md](https://github.com/JuliusBrussee/caveman/blob/main/docs/HONEST-NUMBERS.md): "Input reduction from the skill | 0%".
- README, "Say less": against "Answer concisely.", "`/caveman` cuts 3% more at the median and `/ultracave` 35% more", measured on its 3.1.0 rules and not re-run since.

Our short tasks do not match the second figure (ultracave wrote more output tokens than the two words did), but we agree with the project on the main point: "be concise" is the baseline to beat.

## Files

- [results.json](results.json): every run, with per-prompt figures for the sessions.
- [produced](produced): for each run, Claude's final reply (`reply.md`, or `replies.md` for a session) and its changes to the project (`changes.patch`).
- [run](run): the two scripts that ran inside the containers, and the install output. They use `--dangerously-skip-permissions`, so run them only in a throwaway container.

We have not published the raw session logs, because they carry details of the account that ran them.

## Limits

- Two runs of each, one small project, one model. An example, not a benchmark.
- Costs are Claude Code's own estimate at list prices; on a subscription that is usage, not a bill. A session's cost is the figure reported by its last prompt, which is cumulative.
- The two words went on the end of every prompt. We did not test putting them in project instructions.
- The proxy was not tested.
