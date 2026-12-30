function getConfig() {
  const raw = (process.env.ANTHROPIC_API_KEY || "").trim();
  const model = (process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6").trim();
  const looksPlaceholder = raw.includes("your-key") || raw.includes("<");
  return {
    key: looksPlaceholder ? "" : raw,
    model,
    hasPlaceholder: Boolean(raw && looksPlaceholder)
  };
}

module.exports = (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const cfg = getConfig();
  res.statusCode = 200;
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(JSON.stringify({
    aiConfigured: Boolean(cfg.key),
    hasPlaceholder: cfg.hasPlaceholder,
    provider: "anthropic",
    model: cfg.model,
    runtime: "vercel"
  }));
};
