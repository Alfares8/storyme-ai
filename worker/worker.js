// StoryMe AI picture worker (Cloudflare Workers AI, free daily allowance).
// GET /?p=<prompt>&s=<seed>  ->  JPEG picture. Same prompt+seed is served from cache.
const ALLOWED = ["https://alfares8.github.io", "https://claude.ai"];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const cors = { "Access-Control-Allow-Origin": "*" };
    if (url.pathname === "/health") return new Response("ok", { headers: cors });

    // Only our website (or our own picture maker) may spend the free allowance.
    const ref = request.headers.get("Referer") || request.headers.get("Origin") || "";
    if (!ALLOWED.some((a) => ref.startsWith(a))) return new Response("forbidden", { status: 403, headers: cors });

    const prompt = (url.searchParams.get("p") || "").slice(0, 1800).trim();
    const seed = Math.abs(parseInt(url.searchParams.get("s") || "1", 10) || 1) % 2147483647;
    if (prompt.length < 5) return new Response("missing prompt", { status: 400, headers: cors });

    const cacheKey = new Request(`https://cache.storyme/${seed}/${encodeURIComponent(prompt)}`);
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) return hit;

    try {
      const out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
      const bytes = Uint8Array.from(atob(out.image), (c) => c.charCodeAt(0));
      const res = new Response(bytes, {
        headers: { ...cors, "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
      });
      ctx.waitUntil(cache.put(cacheKey, res.clone()));
      return res;
    } catch (e) {
      // Daily free allowance used up, or a model error: the website falls back to the other service.
      return new Response("busy", { status: 429, headers: cors });
    }
  },
};
