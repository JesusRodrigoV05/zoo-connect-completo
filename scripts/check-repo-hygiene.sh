#!/usr/bin/env bash
set -euo pipefail

FORBIDDEN_REGEX='(^|/)\.venv/|(^|/)venv/|(^|/)node_modules/|(^|/)temp_keys/|\.(pem|key)$|(^|/)\.env($|\.)'
ALLOWED_REGEX='(^|/)\.env\.example$'

check_null_stream() {
  local label="$1"
  local found=0
  local path

  while IFS= read -r -d '' path; do
    if [[ -z "${path}" ]]; then
      continue
    fi
    if printf '%s' "${path}" | grep -iqE "${FORBIDDEN_REGEX}" && ! printf '%s' "${path}" | grep -iqE "${ALLOWED_REGEX}"; then
      if [[ "${found}" -eq 0 ]]; then
        echo "ERROR: Forbidden files detected in ${label}:" >&2
        found=1
      fi
      printf '  - %s\n' "${path}" >&2
    fi
  done

  return "${found}"
}

repo_root="$(git rev-parse --show-toplevel)"
cd "${repo_root}"

status=0
check_null_stream "tracked files (git ls-files)" < <(git -c core.quotepath=false ls-files -z) || status=1
check_null_stream "staged files (git diff --cached)" < <(git -c core.quotepath=false diff --cached --name-only --diff-filter=ACMR -z) || status=1

if [[ "${status}" -ne 0 ]]; then
  echo "Commit/check blocked by repository hygiene guard (scripts/check-repo-hygiene.sh)." >&2
  echo "Do not commit virtualenvs, node_modules, temp_keys, *.pem/*.key, or non-example .env files." >&2
  exit 1
fi

echo "Repository hygiene check passed."
