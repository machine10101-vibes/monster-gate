set -euo pipefail
W=$PWD
rm -rf origin.git work temp && mkdir temp
git init -q --bare origin.git
git init -q work && cd work && git remote add origin "$W/origin.git"
git config user.email t@t && git config user.name t
echo src > src.txt && git add . && git commit -qm main && git push -q origin HEAD:main
# an existing gh-pages branch as it is today: one build, no list
git checkout -q --orphan gh-pages && git rm -qrf . && mkdir -p assets play && echo monstergate.online > CNAME && touch .nojekyll
echo '<html>' > index.html && echo '<canvas id="game">' > play/index.html && echo '{}' > version.json
echo a0 > assets/index-A0.js && echo same > assets/world-SAME.js && echo css > assets/index-CSS.css
git add -A && git commit -qm "Publish 0" && git push -q origin gh-pages && git checkout -q -f master 2>/dev/null || git checkout -q -f main
publish() { # $1 = build letter
  rm -rf dist && mkdir -p dist/assets dist/play
  echo '<html>' > dist/index.html; echo '<canvas id="game">' > dist/play/index.html; echo "{\"build\":\"$1\"}" > dist/version.json
  echo "$1" > "dist/assets/index-$1.js"; echo same > dist/assets/world-SAME.js; echo css > dist/assets/index-CSS.css
  git worktree prune; rm -rf "$W/temp/monster-gate-gh-pages"
  RUNNER_TEMP="$W/temp" GITHUB_SHA="sha$1" bash "$W/step.sh" > "$W/step-$1.log" 2>&1 || { echo "STEP FAILED for $1"; tail -12 "$W/step-$1.log"; exit 1; }
  git worktree remove --force "$W/temp/monster-gate-gh-pages"
  git fetch -q origin gh-pages
  echo "after $1: $(git ls-tree -r --name-only FETCH_HEAD assets | tr '\n' ' ')| list: $(git show FETCH_HEAD:assets/.build-files | tr '\n' ' ')"
}
publish B1; publish C2; publish D3
# publishing the same build again changes nothing
before=$(git rev-parse FETCH_HEAD); publish D3; test "$before" = "$(git rev-parse FETCH_HEAD)" && echo "same build again: no new commit"
