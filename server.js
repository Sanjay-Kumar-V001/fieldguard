const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ENV_PATH = path.join(__dirname, ".env");
const INDEX_PATH = path.join(__dirname, "index.html");
const MAX_BODY_BYTES = 6 * 1024 * 1024;

// Preserve keys supplied directly by the OS / cloud host so .env reloads never overwrite them.
const SYSTEM_ENV_KEYS = new Set(Object.keys(process.env));
let lastEnvMtime = -1;

function loadEnvIfChanged() {
  let stat;
  try {
    stat = fs.statSync(ENV_PATH);
  } catch (err) {
    if (err.code !== "ENOENT") console.warn("Could not stat .env:", err.message);
    return;
  }
  if (stat.mtimeMs === lastEnvMtime) return;
  lastEnvMtime = stat.mtimeMs;

  try {
    const raw = fs.readFileSync(ENV_PATH, "utf8");
    const parsed = {};
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      parsed[key] = val;
    }
    for (const [key, val] of Object.entries(parsed)) {
      if (!SYSTEM_ENV_KEYS.has(key)) process.env[key] = val;
    }
  } catch (err) {
    console.warn("Could not read .env:", err.message);
  }
}

loadEnvIfChanged();

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

function getConfig() {
  loadEnvIfChanged();
  const key = (process.env.ANTHROPIC_API_KEY || "").trim();
  const model = (process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6").trim();
  const looksPlaceholder = key.includes("your-key") || key.includes("<");
  return {
    key: looksPlaceholder ? "" : key,
    model,
    hasPlaceholder: Boolean(key && looksPlaceholder)
  };
}

function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === "IPv4" && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

function send(res, code, body, type = "text/plain", headOnly = false) {
  res.writeHead(code, {
    "Content-Type": `${type}; charset=utf-8`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(self)"
  });
  res.end(headOnly ? undefined : body);
}

async function identify(rawBody, cfg) {
  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    const err = new Error("Invalid JSON request body.");
    err.status = 400;
    throw err;
  }

  const prompt = typeof payload.prompt === "string" ? payload.prompt.trim() : "";
  const image = typeof payload.image === "string" ? payload.image.trim() : "";
  const mediaType = payload.mediaType === "image/png" || payload.mediaType === "image/webp"
    ? payload.mediaType
    : "image/jpeg";

  if (!image) {
    const err = new Error("No image data provided.");
    err.status = 400;
    throw err;
  }
  if (!prompt) {
    const err = new Error("No prompt provided.");
    err.status = 400;
    throw err;
  }

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": cfg.key,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: 1500,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data: image } },
            { type: "text", text: prompt }
          ]
        }
      ]
    })
  });

  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(data.error?.message || `AI request failed (${r.status}).`);
    err.status = r.status >= 400 && r.status < 600 ? r.status : 502;
    throw err;
  }

  const text = (data.content || [])
    .filter(c => c.type === "text")
    .map(c => c.text)
    .join("\n")
    .trim();

  return text || "No analysis text was returned. Try a clearer photo in daylight.";
}

const server = http.createServer((req, res) => {
  const reqPath = (req.url || "/").split("?")[0];
  const isHead = req.method === "HEAD";

  if ((req.method === "GET" || isHead) && reqPath === "/healthz") {
    send(res, 200, "ok", "text/plain", isHead);
    return;
  }

  if (req.method === "GET" && reqPath === "/favicon.ico") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "GET" && reqPath === "/status") {
    const cfg = getConfig();
    send(res, 200, JSON.stringify({
      aiConfigured: Boolean(cfg.key),
      hasPlaceholder: cfg.hasPlaceholder,
      provider: "anthropic",
      model: cfg.model,
      envFileExists: fs.existsSync(ENV_PATH)
    }), "application/json");
    return;
  }

  if (req.method === "POST" && reqPath === "/identify") {
    const cfg = getConfig();
    if (!cfg.key) {
      send(
        res,
        503,
        "AI identification is not configured yet. Set ANTHROPIC_API_KEY in .env (locally) or in your host's Environment Variables (when published), then click Re-check AI status or restart the server."
      );
      return;
    }

    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on("data", chunk => {
      if (aborted) return;
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        aborted = true;
        send(res, 413, "Image payload is too large (max 6 MB).");
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (aborted) return;
      const body = Buffer.concat(chunks).toString("utf8");
      identify(body, cfg).then(
        text => send(res, 200, text),
        err => send(res, err.status || 500, err.message || "Identification failed.")
      );
    });

    req.on("error", () => {
      if (!res.headersSent) send(res, 400, "Request interrupted.");
    });
    return;
  }

  if ((req.method === "GET" || isHead) && (reqPath === "/" || reqPath === "/index.html")) {
    fs.readFile(INDEX_PATH, (err, data) => {
      if (err) send(res, 500, "index.html not found", "text/plain", isHead);
      else send(res, 200, data, "text/html", isHead);
    });
    return;
  }

  send(res, 404, "Not found", "text/plain", isHead);
});

server.on("error", err => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Stop the existing server or set PORT=3001.`);
  } else {
    console.error("Server error:", err.message);
  }
  process.exit(1);
});

function shutdown(signal) {
  console.log(`\nReceived ${signal}, closing FieldGuard server...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

server.listen(PORT, HOST, () => {
  const cfg = getConfig();
  console.log(`FieldGuard running at http://localhost:${PORT} (bound to ${HOST})`);
  if (HOST === "0.0.0.0") {
    const lan = getLanUrls(PORT);
    if (lan.length) {
      console.log(`Network access: ${lan.join(", ")}`);
      console.log("Note: browsers require HTTPS (or localhost) for live camera access on other devices.");
    }
  }
  console.log(`AI plant ID: ${cfg.key ? `enabled (${cfg.model})` : "waiting for ANTHROPIC_API_KEY (local camera & visual check active)"}`);
});
