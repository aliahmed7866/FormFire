#!/data/data/com.termux/files/usr/bin/bash
# Also supports: git show origin/BRANCH:termux/update.sh | bash -s -- BRANCH
set -euo pipefail
umask 077
cd "$(git rev-parse --show-toplevel)"
FF_APP_DIR="$PWD"
FF_CONFIG_DIR="${FF_CONFIG_DIR:-$HOME/.config/form-fire}"
FF_UPDATE_BRANCH="${1:-$(git config --get formfire.updateBranch || true)}"
FF_UPDATE_BRANCH="${FF_UPDATE_BRANCH:-main}"
[ "$#" -le 1 ] && git check-ref-format "refs/heads/$FF_UPDATE_BRANCH" >/dev/null || {
  echo 'Usage: form-fire update [branch]. Use a valid branch name.' >&2; exit 1;
}
if [ -n "$(git status --porcelain)" ]; then echo 'Working tree has changes; update stopped.' >&2; exit 1; fi
. "$FF_CONFIG_DIR/env"
: "${FF_DATA_DIR:?FF_DATA_DIR is missing from the private configuration}"
export FF_DATA_DIR FF_CONFIG_DIR
node -e 'if(Number(process.versions.node.split(".")[0])<24) throw Error("Node 24+ required. Update Termux packages first."); require("node:sqlite")'
FF_UPDATE_LOCK="$FF_CONFIG_DIR/update.lock"
if ! mkdir "$FF_UPDATE_LOCK" 2>/dev/null; then
  echo "Another update may be running. If none is running, remove the stale directory: $FF_UPDATE_LOCK" >&2; exit 1
fi
FF_STAGE_DIR=''
cleanup() {
  if [ -n "$FF_STAGE_DIR" ]; then
    git -C "$FF_APP_DIR" worktree remove --force "$FF_STAGE_DIR/source" >/dev/null 2>&1 || true
    rm -rf -- "$FF_STAGE_DIR"
  fi
  rmdir "$FF_UPDATE_LOCK" 2>/dev/null || true
}
trap cleanup EXIT
FF_PREVIOUS_SHA="$(git rev-parse HEAD)"
git fetch origin "refs/heads/$FF_UPDATE_BRANCH:refs/remotes/origin/$FF_UPDATE_BRANCH"
FF_TARGET_SHA="$(git rev-parse "refs/remotes/origin/$FF_UPDATE_BRANCH^{commit}")"
git merge-base --is-ancestor "$FF_PREVIOUS_SHA" "$FF_TARGET_SHA" || {
  echo 'The installed checkout has diverged from this branch. No code or data was changed. Keep local work and reconcile it before updating.' >&2; exit 1;
}
FF_STAGE_DIR="$(mktemp -d "${TMPDIR:-${PREFIX:-/usr}/tmp}/ff-update-XXXXXXXX")"
git worktree add --detach "$FF_STAGE_DIR/source" "$FF_TARGET_SHA"
echo "Checking $FF_UPDATE_BRANCH in an isolated checkout. The installed app is still running."
(
  cd "$FF_STAGE_DIR/source"
  unset FF_BACKUP_KEY_FILE FF_DATA_DIR FF_CONFIG_DIR FF_ORIGIN FF_HOST FF_PORT FF_TLS_CERT_FILE FF_TLS_KEY_FILE FF_REQUIRE_VERIFICATION FF_GOOGLE_CLIENT_ID FF_GOOGLE_CLIENT_SECRET
  export FF_MODE=local-test
  npm run check &&
  node --test --test-concurrency=1 tests/*.test.ts &&
  npm run audit:nutrition
) || { echo "Validation failed. Installed code and service were not changed ($FF_PREVIOUS_SHA)." >&2; exit 1; }
# Use the candidate's fixed backup module, but open live data read-only. No migration
# runs until the service starts with the new version, after this backup succeeds.
node --input-type=module - "$FF_STAGE_DIR/source/src/backup.ts" <<'JS'
import {DatabaseSync} from 'node:sqlite';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {createEncryptedBackup}=await import(pathToFileURL(process.argv[2]).href);
const dir=process.env.FF_DATA_DIR;
const db=new DatabaseSync(resolve(dir,'form-fire.sqlite'),{readOnly:true});
try { console.log('Pre-update encrypted backup: '+await createEncryptedBackup(db,dir)); }
finally { db.close(); }
JS
# Check again after lengthy tests. Never overwrite work made during validation.
[ -z "$(git status --porcelain)" ] && [ "$(git rev-parse HEAD)" = "$FF_PREVIOUS_SHA" ] || {
 echo 'The installed checkout changed during validation; update stopped before service interruption.' >&2; exit 1;
}
# A brief stop prevents old server code serving a mixture of old and new assets.
bash termux/service.sh stop
if ! git merge --ff-only "$FF_TARGET_SHA"; then
  bash termux/service.sh start || true
  echo 'Code switch failed; attempted to restart the previous version.' >&2; exit 1
fi
git config formfire.updateBranch "$FF_UPDATE_BRANCH"
if ! FF_CONFIG_DIR="$FF_CONFIG_DIR" bash termux/service.sh repair-launcher; then
  bash termux/service.sh start || true
  echo "Launcher repair failed. Code is updated; attempted service recovery. Previous commit: $FF_PREVIOUS_SHA. Keep the backup and see docs/OPERATIONS.md." >&2
  exit 1
fi
bash termux/service.sh start || { echo "Start failed. Previous commit: $FF_PREVIOUS_SHA. Keep the backup; see docs/OPERATIONS.md." >&2; exit 1; }
for attempt in 1 2 3 4 5; do
  if node src/healthcheck.ts; then
    echo "Updated to $(git rev-parse --short HEAD) on $FF_UPDATE_BRANCH. Future form-fire update commands follow this branch."
    echo 'Open the configured app URL and refresh to load the new interface.'
    exit 0
  fi
  sleep 2
done
echo "Health check failed. Previous commit: $FF_PREVIOUS_SHA. See docs/OPERATIONS.md; do not downgrade a migrated database without its backup." >&2
exit 1
