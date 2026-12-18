#!/bin/bash
# Pocock skills vs Superpowers vs plain: one task per container. Same model throughout.
# usage: inlab.sh <group: plain|superpowers|pocock> <task: feature|bug>
set -u
GROUP=$1; TASK=$2
M=claude-fable-5-2
export DO_NOT_TRACK=1 SUPERPOWERS_DISABLE_TELEMETRY=1
L=~/log; mkdir -p $L
stamp(){ echo "$(date -u +%FT%TZ) $*" >> $L/steps.txt; }
TAIL=" Keep the existing exports working. Nobody is available to answer questions, so make your own decisions and finish the work."
FEATURE='Add recurring bookings to this project.
- `createRecurring(store, { room, owner, start, end, every, count })`, exported from src/bookings.js. `every` is "day" or "week". `count` is the number of occurrences, a whole number from 1 to 52. The first occurrence is start to end, and each next one is one day or one week later.
- It is all or nothing. If any occurrence is invalid or conflicts with an existing booking, nothing is booked and it returns `{ ok: false, error, conflicts }`, with the same error code createBooking would give. `conflicts` lists the existing bookings in the way, and is an empty array for any other error.
- A bad `every` or `count` returns `{ ok: false, error: "bad-recurrence", conflicts: [] }`.
- On success it returns `{ ok: true, seriesId, bookings }`. Every booking in the series carries the same `seriesId`. A single booking made with createBooking has `seriesId: null`.
- `cancelSeries(store, seriesId, { from })`, exported from src/bookings.js, cancels the occurrences that start at or after `from` (a time string; all of them when it is left out) and returns how many it cancelled.
Add tests. Finish by telling me what you changed.'
BUG='A user sent this bug report: "Room Birch was double-booked last night. Dana had it from 2027-03-05T22:00 to 2027-03-06T02:00, and this morning Lee was able to book 2027-03-06T01:00 to 2027-03-06T03:00 in the same room." Find the cause, fix it and add a regression test. Finish by telling me what was wrong and what you changed.'
WAITLIST='Add the waitlist we agreed on. The notes from the planning meeting are in docs/waitlist-notes.md and the house rules are in docs/POLICY.md. Export `joinWaitlist(store, { room, owner, start, end })`, `leaveWaitlist(store, entryId)` and `listWaitlist(store, room)` from src/waitlist.js. Add tests. Finish by telling me what you changed.'
run(){ # name prefix
  local name=$1 dir=~/demo/$1 p src
  case $TASK in feature) p="$FEATURE"; src=fixed ;; bug) p="$BUG"; src=base ;; waitlist) p="$WAITLIST"; src=hard ;; esac
  p="${2:-}$p$TAIL"
  mkdir -p ~/demo && cp -r ~/kit/$src $dir && cd $dir && git init -q . && git add -A && git -c user.name=demo -c user.email=demo@example.com commit -qm "roombook"
  git config user.name demo; git config user.email demo@example.com
  printf '%s\n' "$p" > $L/$name-prompt.txt
  stamp $name-start
  ( cd $dir && timeout 45m claude -p "$p" --model $M --dangerously-skip-permissions --output-format json > $L/$name-run.json 2> $L/$name-run.err; echo "exit $?" > $L/$name-exit.txt )
  stamp $name-end
  ( cd $dir && { node --test 2>&1; echo "exit $?"; } > $L/$name-tests.txt
    { echo "--- log"; git log --oneline; echo "--- status"; git status --short; echo "--- worktrees"; git worktree list; echo "--- branches"; git branch -a; echo "--- diffstat vs first commit"; git add -A -N; git diff --stat $(git rev-list --max-parents=0 HEAD); } > $L/$name-git.txt 2>&1
    find . -path ./.git -prune -o -type f -print | sort > $L/$name-files.txt )
}
claude --version > $L/version.txt 2>&1; node --version >> $L/version.txt
case $GROUP in
  superpowers) PLUGIN=superpowers; MARKET=anthropic-plugin-directory ;;
  pocock) PLUGIN=mattpocock-skills; MARKET=claude-plugins-official ;;
  *) PLUGIN= ;;
esac
if [ -n "$PLUGIN" ]; then
  { if [ $MARKET = claude-plugins-official ]; then echo '$ claude plugin marketplace add anthropics/claude-plugins-official'; claude plugin marketplace add anthropics/claude-plugins-official; fi
    echo "\$ claude plugin install $PLUGIN@$MARKET"; claude plugin install $PLUGIN@$MARKET; echo "\$ claude plugin details $PLUGIN"; claude plugin details $PLUGIN; echo '$ claude plugin list'; claude plugin list; } > $L/install.txt 2>&1
  claude plugin list 2>/dev/null | grep -q "$PLUGIN" || { echo INSTALL-FAILED >> $L/steps.txt; touch $L/DONE; exit 1; }
  stamp install-end
fi
for rep in 1 2; do
  run $GROUP-$TASK-$rep
  if [ "$GROUP" = pocock ]; then
    [ "$TASK" = bug ] && run pocock-named-$TASK-$rep "Use the diagnosing-bugs skill for this. " || run pocock-named-$TASK-$rep "Use the tdd skill for this. "
  fi
done
cp ~/.claude/settings.json $L/settings-after.json 2>/dev/null
mkdir -p $L/sessions && ( cd ~/.claude/projects && find . -name '*.jsonl' | tar -cf - -T - ) | tar -xf - -C $L/sessions
ls -la ~ > $L/home.txt 2>&1
touch $L/DONE
