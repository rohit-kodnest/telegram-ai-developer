const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" }
  });

function envRequired(env, key) {
  if (!env[key]) throw new Error(`Missing secret: ${key}`);
  return env[key];
}

async function telegram(env, method, body) {
  const token = envRequired(env, "TELEGRAM_BOT_TOKEN");
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return r.json();
}

async function dispatchWorkflow(env, prompt, chatId) {
  const owner = envRequired(env, "GITHUB_OWNER");
  const repo = envRequired(env, "GITHUB_REPO");
  const token = envRequired(env, "GITHUB_TOKEN");

  const url = `https://api.github.com/repos/${owner}/${repo}/actions/workflows/telegram-developer.yml/dispatches`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "accept": "application/vnd.github+json",
      "authorization": `Bearer ${token}`,
      "x-github-api-version": "2022-11-28",
      "content-type": "application/json",
      "user-agent": "telegram-ai-developer"
    },
    body: JSON.stringify({
      ref: "main",
      inputs: {
        prompt: prompt.slice(0, 6000),
        chat_id: String(chatId)
      }
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub dispatch failed: ${response.status} ${text}`);
  }
}

async function handleTelegram(request, env) {
  const update = await request.json();
  const message = update.message;

  if (!message?.text || !message.chat?.id) return json({ ok: true });

  const allowed = String(envRequired(env, "TELEGRAM_ALLOWED_USER_ID"));
  if (String(message.from?.id) !== allowed) {
    await telegram(env, "sendMessage", {
      chat_id: message.chat.id,
      text: "⛔ Unauthorized user."
    });
    return json({ ok: true });
  }

  const text = message.text.trim();

  if (text === "/start" || text === "/help") {
    await telegram(env, "sendMessage", {
      chat_id: message.chat.id,
      text:
        "🤖 AI Developer\n\n" +
        "Send me a coding task in normal language.\n\n" +
        "Examples:\n" +
        "• Create a Python FastAPI project\n" +
        "• Add tests to my project\n" +
        "• Build a React dashboard\n" +
        "• Fix the failing tests\n\n" +
        "Commands: /start /help /status"
    });
    return json({ ok: true });
  }

  if (text === "/status") {
    const owner = envRequired(env, "GITHUB_OWNER");
    const repo = envRequired(env, "GITHUB_REPO");
    const token = envRequired(env, "GITHUB_TOKEN");

    const r = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/actions/runs?per_page=5`,
      {
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${token}`,
          "x-github-api-version": "2022-11-28",
          "user-agent": "telegram-ai-developer"
        }
      }
    );

    const data = await r.json();
    const runs = (data.workflow_runs || []).map(
      x => `${x.status}/${x.conclusion || "running"} — ${x.name}`
    );

    await telegram(env, "sendMessage", {
      chat_id: message.chat.id,
      text: "📊 Recent runs:\n" + (runs.join("\n") || "No runs yet.")
    });
    return json({ ok: true });
  }

  try {
    await dispatchWorkflow(env, text, message.chat.id);
    await telegram(env, "sendMessage", {
      chat_id: message.chat.id,
      text:
        "🚀 Task queued.\n\n" +
        "GitHub Actions will start the developer agent.\n" +
        "I'll send the result when the workflow finishes."
    });
  } catch (error) {
    await telegram(env, "sendMessage", {
      chat_id: message.chat.id,
      text: `❌ Could not queue task:\n${String(error.message).slice(0, 1500)}`
    });
  }

  return json({ ok: true });
}

async function generatePatch(env, prompt, repoFiles) {
  const system = `
You are a careful software developer operating inside a GitHub repository.

Return ONLY valid JSON:
{
  "summary": "short summary",
  "files": [
    {"path":"relative/path","content":"complete file content"}
  ],
  "tests": ["safe shell command", "..."]
}

Rules:
- Modify only files needed for the user's request.
- Never use absolute paths.
- Never include .git/, secrets, private keys, tokens, passwords or credentials.
- Do not create executable scripts that delete data, steal credentials, scan networks, or perform destructive actions.
- Prefer simple, maintainable code.
- If the request is ambiguous, make a reasonable small implementation.
- Return complete file contents, not diffs.
- Keep the response reasonably small.
`;

  const input = [
    { role: "system", content: system },
    {
      role: "user",
      content:
        `USER TASK:\n${prompt}\n\nCURRENT REPOSITORY FILES:\n` +
        JSON.stringify(repoFiles.slice(0, 120))
    }
  ];

  const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
    messages: input,
    max_tokens: 12000
  });

  const text =
    result?.response ||
    result?.result?.response ||
    result?.output_text ||
    JSON.stringify(result);

  const cleaned = String(text)
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  return JSON.parse(cleaned);
}

async function handleAgent(request, env) {
  if (request.headers.get("x-agent-secret") !== envRequired(env, "AGENT_SECRET")) {
    return json({ error: "unauthorized" }, 401);
  }

  const body = await request.json();
  const prompt = String(body.prompt || "").slice(0, 6000);
  const repoFiles = Array.isArray(body.repo_files) ? body.repo_files : [];

  if (!prompt) return json({ error: "prompt required" }, 400);

  try {
    const patch = await generatePatch(env, prompt, repoFiles);
    return json(patch);
  } catch (e) {
    return json({ error: String(e.message).slice(0, 3000) }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      if (request.method === "POST" && url.pathname === "/telegram") {
        return await handleTelegram(request, env);
      }

      if (request.method === "POST" && url.pathname === "/agent") {
        return await handleAgent(request, env);
      }

      if (request.method === "GET" && url.pathname === "/") {
        return json({
          name: "Telegram AI Developer",
          status: "online",
          free_stack: true
        });
      }

      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: String(e.message).slice(0, 2000) }, 500);
    }
  }
};
