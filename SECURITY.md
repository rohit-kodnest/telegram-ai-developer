# Security

## Required protections

1. Keep Telegram restricted to your own numeric user ID.
2. Keep GitHub tokens in Cloudflare Worker secrets.
3. Keep AGENT_SECRET in both Cloudflare and GitHub Actions secrets.
4. Never put secrets in source files.
5. Review generated changes before using them in production.
6. Use a public repository only for non-sensitive demo projects.

## Free-tier design

The project is intentionally designed to fail when free quotas are exhausted. It does not configure paid billing.

## Autonomous execution

GitHub-hosted runners execute generated test commands. The workflow blocks a small set of clearly destructive commands, but this is not a perfect security sandbox. Do not use this repository with secrets or production infrastructure.
