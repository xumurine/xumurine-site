export const SNAPSHOT_KEY = "desk:snapshot:v1";

const PALETTE = {
  ink: "#434262",
  lavender: "#C0B3F8",
  pinkHighlight: "#EFB6FC",
  eyePink: "#E16EAC",
  eyeGold: "#FED982",
  ghostCyan: "#94F0F1",
  ghostWhite: "#F7F4FD",
};

export function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    ...extra,
  };
}

export function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders({
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    }),
  });
}

export function optionsResponse() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

function timingSafeEqual(left, right) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  const length = Math.max(a.length, b.length);
  let difference = a.length ^ b.length;
  for (let i = 0; i < length; i += 1) {
    difference |= (a[i] || 0) ^ (b[i] || 0);
  }
  return difference === 0;
}

export function isAuthorized(request, env) {
  const expected = typeof env.XUMU_ADMIN_TOKEN === "string" ? env.XUMU_ADMIN_TOKEN : "";
  const header = request.headers.get("Authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const supplied = match ? match[1] : "";
  return expected.length > 0 && timingSafeEqual(supplied, expected);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch (_) {
    return null;
  }
}

export function nowIso() {
  return new Date().toISOString();
}

export async function buildSnapshot(env) {
  const [profileResult, notesResult, celestialResult, moodsResult, photosResult] = await Promise.all([
    env.DB.prepare("SELECT name, handle, tagline, mood, avatar, github, updated_at FROM profile_state WHERE id = 1").first(),
    env.DB.prepare("SELECT id, content, pinned, created_at FROM notes WHERE active = 1 ORDER BY pinned DESC, id ASC").all(),
    env.DB.prepare("SELECT id, title, at, note FROM celestial_events WHERE active = 1 ORDER BY sort_order ASC, at ASC").all(),
    env.DB.prepare("SELECT id, mood, created_at FROM mood_logs ORDER BY id DESC LIMIT 8").all(),
    env.DB.prepare("SELECT id, r2_key, url, caption, outfit, content_type, size_bytes, featured, created_at FROM photos WHERE active = 1 ORDER BY featured DESC, id DESC LIMIT 12").all().catch(() => ({ results: [] })),
  ]);

  if (!profileResult) throw new Error("Public profile is not initialized");
  const noteItems = notesResult.results || [];
  const photos = (photosResult.results || []).map((item) => ({
    id: item.id,
    key: item.r2_key,
    url: item.url,
    caption: item.caption,
    outfit: item.outfit,
    contentType: item.content_type,
    sizeBytes: item.size_bytes,
    featured: Boolean(item.featured),
    createdAt: item.created_at,
  }));
  const snapshot = {
    name: profileResult.name,
    handle: profileResult.handle,
    tagline: profileResult.tagline,
    mood: profileResult.mood,
    avatar: profileResult.avatar,
    github: profileResult.github,
    updatedAt: profileResult.updated_at,
    palette: PALETTE,
    photos,
    featuredPhoto: photos[0] || null,
    notes: noteItems.map((item) => item.content),
    celestial: celestialResult.results || [],
    noteItems: noteItems.map((item) => ({
      id: item.id,
      content: item.content,
      pinned: Boolean(item.pinned),
      createdAt: item.created_at,
    })),
    recentMoods: (moodsResult.results || []).map((item) => ({
      id: item.id,
      mood: item.mood,
      createdAt: item.created_at,
    })),
  };
  return snapshot;
}

export async function refreshSnapshot(env) {
  const snapshot = await buildSnapshot(env);
  await env.XUMURINE_KV.put(SNAPSHOT_KEY, JSON.stringify(snapshot));
  return snapshot;
}

export async function getSnapshot(env, fresh = false) {
  if (!fresh) {
    const cached = await env.XUMURINE_KV.get(SNAPSHOT_KEY, "json");
    if (cached) return cached;
  }
  return refreshSnapshot(env);
}

export function unauthorizedResponse() {
  return jsonResponse({ error: "Unauthorized" }, 401, { "Cache-Control": "no-store" });
}

export function badRequest(message) {
  return jsonResponse({ error: message }, 400, { "Cache-Control": "no-store" });
}

export function serverError() {
  return jsonResponse({ error: "Internal server error" }, 500, { "Cache-Control": "no-store" });
}

export function positiveId(raw) {
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
