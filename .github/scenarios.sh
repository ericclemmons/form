#!/bin/bash
# scenarios.sh [check...]: runs the checks (or the whole workflow) after each change; prints what ran and what was reused.
export AI_AGENT= NO_COLOR=1
out=${OUT:-/tmp/scenarios}; mkdir -p $out
name=$(echo "${*:-whole}" | tr ' ' -)
CHECKS="$*"
run() {
  local s=$SECONDS; ci run $CHECKS --format=text -v > $out/$name-$1.log 2>&1 < /dev/null; local code=$?
  printf '%-16s exit %s  %4ss  ' "$1" $code $((SECONDS-s))
  grep -aE '^(↺|✓|×) (format|lint|types|test|build|install|checkout)( |$)' $out/$name-$1.log | awk '{printf "%s%s ", $1, $2}' | tr ' ' '\n' | sort -u | tr '\n' ' '; echo
  grep -aE 'not cached|cache miss|changed:' $out/$name-$1.log | cut -c1-230 | sort -u | sed 's/^/      /'
}
run 1-first
run 2-no-change
printf '\nA line.\n' >> README.md; run 3-readme
echo '// a comment' >> packages/react-form/src/index.ts; run 4-react-form
echo '// a comment' >> packages/form-core/src/index.ts; run 5-form-core
run 6-no-change
# Must fail types: a wrong reuse, ours or Nx's, would pass.
echo "export const broken: number = 'x'" >> packages/form-core/src/index.ts; run 7-type-error
sed -i.bak '$d' packages/form-core/src/index.ts; rm packages/form-core/src/index.ts.bak; run 8-fixed
# Must fail tests.
f=packages/form-core/tests/broken.spec.ts
printf "import { expect, it } from 'vitest'\n\nit('is broken', () => {\n  expect(1).toBe(2)\n})\n" > $f; run 9-broken-test
rm $f; run 10-fixed
git status --short
