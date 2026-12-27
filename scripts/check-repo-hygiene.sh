#!/usr/bin/env bash
set -euo pipefail

FORBIDDEN_REGEX='(^|/)\.venv/|(^|/)venv/|(^|/)node_modules/|(^|/)temp_keys/|\.(pem|key)$|(^|/)\.env($|\.)'
ALLOWED_REGEX='(^|/)\.env\.example$'

check_list() {
  local label="$1"
  local files="$2"
  local bad

  if [[ -z "${files}" ]]; then
    return 0
  fi

  bad="$(printf '%s\n' "${files}" | grep -E "${FORBIDDEN_REGEX}" | grep -vE "${ALLOWED_REGEX}" || true)"
  if [[ -n "${bad}" ]]; then
    echo "ERROR: Forbidden files detected in ${label}:" >&2
    printf '  - %s\n' ${bad} >&2
    return 1
  fi
  return 0
}

repo_root="$(git rev-parse --show-toplevel)"
cd "${repo_root}"

status=0
tracked_files="$(git ls-files)"
staged_files="$(git diff --cached --name-only --diff-filter=ACM)"

check_list "tracked files (git ls-files)" "${tracked_files}" || status=1
check_list "staged files (git diff --cached)" "${staged_files}" || status=1

if [[ "${status}" -ne 0 ]]; then
  echo "Commit/check blocked by repository hygiene guard (scripts/check-repo-hygiene.sh)." >&2
  echo "Do not commit virtualenvs, node_modules, temp_keys, *.pem/*.key, or non-example .env files." >&2
  exit 1
fi

echo "Repository hygiene check passed."
