# Matt Pocock's skills vs Superpowers

**Watch:** [the full test](https://www.youtube.com/watch?v=_mahcdnjdTo) · [the Short](https://www.youtube.com/shorts/yzC3xZJ-l1E)

Tested on December 18, 2026 (UTC): Claude Code 2.1.322, model `claude-fable-5-2` for every run, [Superpowers](https://github.com/obra/superpowers) 7.1.0 and [Matt Pocock's skills](https://github.com/mattpocock/skills) 1.3.1, a fresh container for each pack and job.

**Short version.** Three jobs, four setups, two runs each: 24 runs. Every run passed every hidden test. The packs changed how Claude worked and what the run cost, not whether the code was right.

**What this does not test.** Every run was one unattended prompt that ended "Nobody is available to answer questions". Both packs are built around asking you questions first (Superpowers' brainstorming, Matt Pocock's grilling skills), and none of that ran. We also skipped `/setup-matt-pocock-skills`, the one-time setup his README says to run in each repo, because it is an interview too.

## Install

Both READMEs install from a marketplace called `claude-plugins-official`. Our fresh container did not have it, and both installs failed ([Superpowers](run/failed-install-superpowers.txt), [Pocock](run/failed-install-pocock.txt)):

```
✘ Failed to install plugin "superpowers@claude-plugins-official": Plugin "superpowers" not found in marketplace "claude-plugins-official".
```

The only marketplace configured was the built-in `anthropic-plugin-directory` ([probe](run/probe-marketplaces.txt)). What worked:

```
claude plugin install superpowers@anthropic-plugin-directory

claude plugin marketplace add anthropics/claude-plugins-official
claude plugin install mattpocock-skills@claude-plugins-official
```

`claude plugin details` reported:

| | Superpowers 7.1.0 | Matt Pocock's skills 1.3.1 |
| --- | --- | --- |
| Skills | 15 | 27 |
| Hooks | 1 (SessionStart) | 0 |
| Agents | 0 | 0 |
| Always-on estimate | ~848 tokens | ~1,651 tokens |

Full output: [Superpowers](run/install-superpowers.txt), [Pocock](run/install-pocock.txt). One thing the listing does not show: it describes the Superpowers hook as having no model context cost, but in our session logs that hook puts the text of its `using-superpowers` skill into every session.

## The project and the jobs

`roombook` is a small room booking library made up for this test. Each job starts from its own copy:

| Job | Starts from | What the prompt gives | Hidden tests |
| --- | --- | --- | --- |
| Feature: recurring bookings | [project/feature](project/feature) | a written spec | [11](hidden-tests/feature.hidden.test.js) |
| Bug: a double booking | [project/bug](project/bug) | a user's report, no failing test | [10](hidden-tests/bug.hidden.test.js) |
| Waitlist | [project/waitlist](project/waitlist) | three function names; the rules are in `docs/` in the project | [20](hidden-tests/waitlist.hidden.test.js) |

The hidden tests were written before any run and proved against our own solution. They were not in the container while Claude worked; they were copied in and run afterwards. The exact prompts are in [run/run-in-container.sh](run/run-in-container.sh).

## The four setups

| Setup | What it is |
| --- | --- |
| Plain | nothing installed |
| Superpowers | pack installed |
| Pocock | pack installed, no skill named |
| Pocock, named | pack installed, and the prompt starts `Use the tdd skill for this.` (feature, waitlist) or `Use the diagnosing-bugs skill for this.` (bug) |

## Results

Averages of two runs. Cost is Claude Code's own estimate at list prices.

| Job | Setup | Hidden tests | Time | Cost | Cost vs plain | Skills loaded |
| --- | --- | --- | --- | --- | --- | --- |
| Feature | Plain | 11 of 11 | 72 s | $0.70 | | none |
| | Superpowers | 11 of 11 | 80 s | $0.90 | +28% | test-driven-development (and brainstorming in one run) |
| | Pocock | 11 of 11 | 73 s | $0.72 | +2% | none |
| | Pocock, named | 11 of 11 | 104 s | $0.96 | +36% | tdd |
| Bug | Plain | 10 of 10 | 31 s | $0.42 | | none |
| | Superpowers | 10 of 10 | 38 s | $0.58 | +39% | systematic-debugging |
| | Pocock | 10 of 10 | 36 s | $0.46 | +9% | none |
| | Pocock, named | 10 of 10 | 42 s | $0.58 | +38% | diagnosing-bugs |
| Waitlist | Plain | 20 of 20 | 111 s | $1.00 | | none |
| | Superpowers | 20 of 20 | 117 s | $1.17 | +17% | brainstorming in one run, test-driven-development in the other |
| | Pocock | 20 of 20 | 118 s | $1.06 | +6% | none |
| | Pocock, named | 20 of 20 | 125 s | $1.16 | +16% | tdd |

Every run: [results.json](results.json).

What we read from this:

- **Same score.** All 24 runs passed every hidden test and every test of their own.
- **Matt Pocock's skills loaded only when named.** In six runs with the pack installed and no skill named, Claude called no skill. The small cost differences in those rows are inside run-to-run noise: our two plain bug runs cost $0.46 and $0.38.
- **Superpowers loaded a skill in every run**, though not always the same one for the same prompt.
- **A loaded skill changed the order of work.** Plain Claude wrote the code and its tests in one step, then ran the tests. With a skill loaded, it wrote a test and ran it before writing the code in 11 of 12 runs. The exception is the Superpowers waitlist run that loaded only brainstorming.
- **A loaded pack cost 16 to 39% more** and took 6 to 31 seconds longer.
- **No side effects.** No run committed, made a branch or a worktree, or started a subagent.

So on jobs clear enough to hand over in one prompt, this comes down to how you like to work: a process that starts on its own, or skills you ask for by name.

## Files

- [results.json](results.json): all 24 runs.
- [project](project): the three starting projects.
- [hidden-tests](hidden-tests): the acceptance tests. To score a project, copy one into its `test/` folder and run `node --test`.
- [produced](produced): for each run, Claude's final reply (`reply.md`) and its changes (`changes.patch`).
- [run](run): the script that ran inside each container, the scoring script, and the install output. The run script uses `--dangerously-skip-permissions`, so use it only in a throwaway container.

We have not published the raw session logs, because they carry details of the account that ran them.

## Limits

- Two runs of each, one small project, one model. An example, not a benchmark.
- Unattended single prompts only, as described at the top.
- The jobs turned out to be within plain Claude's reach, so they cannot show a pack doing better, only what it changes and costs. We added the waitlist job after the first two came back at full marks, wrote its hidden tests before running it, and it came back the same.
