const MAX_BODY_BYTES = 6 * 1024 * 1024;

function getConfig() {
  const raw = (process.env.ANTHROPIC_API_KEY || "").trim();
  const model = (process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6").trim();
  const looksPlaceholder = raw.includes("your-key") || raw.includes("<");
  return {
    key: looksPlaceholder ? "" : raw,
    model
  };
}

function send(res, code, text) {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.statusCode = code;
  res.end(text);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      const err = new Error("Image payload is too large (max 6 MB).");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(raw);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    send(res, 405, "Method not allowed");
    return;
  }

  const cfg = getConfig();
  if (!cfg.key) {
    send(
      res,
      503,
      "AI identification is not configured yet. Add ANTHROPIC_API_KEY in Vercel (Project Settings -> Environment Variables), then redeploy."
    );
    return;
  }

  let payload;
  try {
    payload = await readJsonBody(req);
  } catch (err) {
    send(res, err.status || 400, err.status === 413 ? err.message : "Invalid JSON request body.");
    return;
  }

  const prompt = typeof payload?.prompt === "string" ? payload.prompt.trim() : "";
  const image = typeof payload?.image === "string" ? payload.image.trim() : "";
  const mediaType = payload?.mediaType === "image/png" || payload?.mediaType === "image/webp"
    ? payload.mediaType
    : "image/jpeg";

  if (!image) {
    send(res, 400, "No image data provided.");
    return;
  }
  if (!prompt) {
    send(res, 400, "No prompt provided.");
    return;
  }

  try {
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
      send(res, r.status >= 400 && r.status < 600 ? r.status : 502, data.error?.message || `AI request failed (${r.status}).`);
      return;
    }

    const text = (data.content || [])
      .filter(c => c.type === "text")
      .map(c => c.text)
      .join("\n")
      .trim();

    send(res, 200, text || "No analysis text was returned. Try a clearer photo in daylight.");
  } catch (err) {
    send(res, 500, err.message || "Identification failed.");
  }
};
