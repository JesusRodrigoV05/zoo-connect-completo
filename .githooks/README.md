# Repository Git Hooks

Enable the versioned pre-commit hook locally to block accidental commits of
virtual environments, `node_modules`, temporary keys, private key files, and
non-example `.env` files:

```bash
git config core.hooksPath .githooks
```

You can also run the check manually at any time:

```bash
bash scripts/check-repo-hygiene.sh
```
