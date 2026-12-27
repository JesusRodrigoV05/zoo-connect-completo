import re
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

FORBIDDEN_PATTERN = re.compile(
    r"(^|/)\.venv/|(^|/)venv/|(^|/)node_modules/|(^|/)temp_keys/|\.(pem|key)$|(^|/)\.env($|\.)",
    re.IGNORECASE,
)
ALLOWED_PATTERN = re.compile(r"(^|/)\.env\.example$", re.IGNORECASE)


def _tracked_files() -> list[str]:
    result = subprocess.run(
        ["git", "-c", "core.quotepath=false", "ls-files", "-z"],
        cwd=REPO_ROOT,
        capture_output=True,
        check=True,
    )
    return [entry.decode("utf-8", errors="surrogateescape") for entry in result.stdout.split(b"\0") if entry]


def test_no_forbidden_files_tracked():
    violations = [
        path
        for path in _tracked_files()
        if FORBIDDEN_PATTERN.search(path) and not ALLOWED_PATTERN.search(path)
    ]
    assert violations == [], f"Forbidden tracked files found: {violations}"


def test_repo_hygiene_script_passes():
    script = REPO_ROOT / "scripts" / "check-repo-hygiene.sh"
    assert script.is_file(), "scripts/check-repo-hygiene.sh is missing"
    result = subprocess.run(
        ["bash", str(script)],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, f"Hygiene check failed:\n{result.stdout}\n{result.stderr}"


def test_gitignore_blocks_venv_keys_and_env():
    root_gitignore = (REPO_ROOT / ".gitignore").read_text(encoding="utf-8")
    backend_gitignore = (REPO_ROOT / "zoo-backend" / ".gitignore").read_text(encoding="utf-8")
    for token in (".venv/", "venv/", "temp_keys/", "*.pem", "*.key", ".env", "!.env.example"):
        assert token in root_gitignore, f"Missing {token!r} in root .gitignore"
        assert token in backend_gitignore, f"Missing {token!r} in zoo-backend/.gitignore"
