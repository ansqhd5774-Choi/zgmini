#!/usr/bin/env bash
# GitHub-hosted test-only packages must never re-resolve the application's npm tree.
set -euo pipefail

case "${1:-}" in
  community) packages=(playwright@1.56.1 axe-core@4.14.1) ;;
  viewport) packages=(playwright@1.56.1) ;;
  *) echo "Unknown browser CI scope" >&2; exit 64 ;;
esac
[[ "$#" == 1 && "${CI:-}" == true && -d "${RUNNER_TEMP:-}" && -n "${GITHUB_ENV:-}" ]]
# Fail rather than replacing an existing path. Each hosted Job has its own workspace.
tool_dir="$(mktemp -d "$RUNNER_TEMP/zgmini-browser-tools.XXXXXX")"
(
  cd "$tool_dir"
  npm install --no-save --package-lock=false --ignore-scripts "${packages[@]}"
)
node --input-type=module - "$tool_dir" "$1" <<'NODE'
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const [root,mode]=process.argv.slice(2);
const expected=[['playwright','1.56.1'],['playwright-core','1.56.1']];
if(mode==='community')expected.push(['axe-core','4.14.1']);
for(const [name,version] of expected){
 const installed=JSON.parse(readFileSync(join(root,'node_modules',name,'package.json'),'utf8'));
 if(installed.name!==name||installed.version!==version)throw Error('BROWSER_TOOL_VERSION_MISMATCH '+name);
}
console.log('BROWSER_TOOL_VERSIONS_VERIFIED '+expected.length);
NODE
# Node ESM and createRequire resolve from the test/script directories. The root
# node_modules tree remains exactly as npm ci installed it (or absent for viewport).
ln -sT "$tool_dir/node_modules" tests/node_modules
if [[ "$1" == community ]]; then
  ln -sT "$tool_dir/node_modules" scripts/node_modules
fi
printf 'ZGMINI_BROWSER_TOOLS_DIR=%s\n' "$tool_dir" >> "$GITHUB_ENV"
