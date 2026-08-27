# Telegram AI Developer — Free Stack

A Telegram-controlled coding agent using **Cloudflare Workers + Workers AI + GitHub Actions**.

## Architecture

Telegram → Cloudflare Worker → GitHub Actions → Cloudflare Workers AI → code/tests → GitHub commit → Telegram

### Free-only target

- Cloudflare Workers Free
- Cloudflare Workers AI free daily allocation
- GitHub public repository + standard GitHub-hosted Actions runner
- Telegram Bot API
- No Raspberry Pi
- No VPS
- No OpenAI API key

> Free tiers have limits. Workers AI currently provides 10,000 Neurons/day on the Free plan. GitHub Actions standard runners are free for public repositories. If limits are exhausted, the system stops rather than silently charging you.

## 1. Create the GitHub repository

Create a **PUBLIC** repository, for example:

`telegram-ai-developer`

Upload this project to it.

The public-repository choice is important because GitHub currently provides free standard GitHub-hosted Actions usage for public repositories.

## 2. Create a Telegram bot

In Telegram, open `@BotFather`.

Run:

`/newbot`

Save the bot token.

Also get your numeric Telegram user ID. You can use `@userinfobot` or another trusted method.

## 3. Create a Cloudflare account

Use the Workers Free plan.

Create a Worker from this repository, or deploy locally with Wrangler.

Install Wrangler:

```bash
npm install -g wrangler
```

Login:

```bash
wrangler login
```

Deploy:

```bash
cd worker
npm install
wrangler deploy
```

## 4. Configure Worker secrets

Set:

```bash
wrangler secret put TELEGRAM_BOT_TOKEN
wrangler secret put TELEGRAM_ALLOWED_USER_ID
wrangler secret put GITHUB_TOKEN
wrangler secret put GITHUB_OWNER
wrangler secret put GITHUB_REPO
wrangler secret put AGENT_SECRET
```

Values:

- TELEGRAM_BOT_TOKEN = BotFather token
- TELEGRAM_ALLOWED_USER_ID = your Telegram numeric ID
- GITHUB_TOKEN = fine-grained GitHub token with Actions: Read and write permission for this repository
- GITHUB_OWNER = your GitHub username/org
- GITHUB_REPO = repository name
- AGENT_SECRET = long random string

The Worker needs the GitHub token only to dispatch the workflow. Do not commit it to the repository.

## 5. Add the GitHub Actions secret

In GitHub:

Settings → Secrets and variables → Actions → New repository secret

Add:

`AGENT_WORKER_URL`

Value:

`https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev`

Add:

`AGENT_SECRET`

Use the exact same random value used in the Worker.

## 6. Set the Telegram webhook

After deployment:

```bash
curl "https://api.telegram.org/botYOUR_BOT_TOKEN/setWebhook?url=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/telegram"
```

Telegram will now send messages to your Worker.

## 7. Use it

Send your bot:

`/start`

Then:

`Create a Python FastAPI hello-world project with tests.`

The Worker queues the task. GitHub Actions starts the developer job.

The workflow calls the Worker AI endpoint. The model returns a structured list of files. The workflow writes them, runs safe tests, and commits the result.

## Commands

- `/start` — help
- `/status` — current workflow status
- `/help` — help

Normal text is treated as a coding task.

## Safety

This is a prototype autonomous coding agent.

It intentionally restricts generated commands. It does NOT give the model arbitrary shell access.

The workflow blocks obvious destructive commands and runs inside a GitHub-hosted ephemeral runner.

For real projects, review generated changes before merging.

## Important free-tier note

No service can guarantee unlimited free compute. This project is designed to stay on free tiers and fail closed when a provider limit is reached.
