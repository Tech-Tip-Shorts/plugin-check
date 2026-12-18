#!/bin/bash
# Runs the hidden acceptance tests against each finished project. Copied in after the runs.
TASK=$1; L=~/log
for dir in ~/demo/*/; do
  name=$(basename $dir)
  cp ~/hidden/$TASK.hidden.test.js $dir/test/zz-hidden.test.js 2>/dev/null || { mkdir -p $dir/test; cp ~/hidden/$TASK.hidden.test.js $dir/test/zz-hidden.test.js; }
  ( cd $dir && { timeout 120 node --test test/zz-hidden.test.js 2>&1; echo "exit $?"; } > $L/$name-hidden.txt )
  rm -f $dir/test/zz-hidden.test.js
done
