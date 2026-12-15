import { badRequest, isAuthorized, jsonResponse, nowIso, optionsResponse, readJson, refreshSnapshot, serverError, unauthorizedResponse } from "../_lib/desk.js";

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const body = await readJson(request);
  if (!body || typeof body.mood !== "string" || !body.mood.trim()) return badRequest("mood is required");
  if (body.tagline !== undefined && (typeof body.tagline !== "string" || !body.tagline.trim())) return badRequest("tagline must be a non-empty string");

  try {
    const now = nowIso();
    const statements = [
      env.DB.prepare("UPDATE profile_state SET mood = ?, tagline = COALESCE(?, tagline), updated_at = ? WHERE id = 1")
        .bind(body.mood.trim(), body.tagline === undefined ? null : body.tagline.trim(), now),
      env.DB.prepare("INSERT INTO mood_logs (mood, created_at) VALUES (?, ?)").bind(body.mood.trim(), now),
    ];
    await env.DB.batch(statements);
    return jsonResponse(await refreshSnapshot(env), 200, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
