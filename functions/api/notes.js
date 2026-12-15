import { badRequest, isAuthorized, jsonResponse, nowIso, optionsResponse, readJson, refreshSnapshot, serverError, unauthorizedResponse } from "../_lib/desk.js";

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const body = await readJson(request);
  if (!body || typeof body.content !== "string" || !body.content.trim()) return badRequest("content is required");
  const pinned = body.pinned === true || body.pinned === 1 ? 1 : 0;

  try {
    const now = nowIso();
    const result = await env.DB.prepare("INSERT INTO notes (content, pinned, active, created_at) VALUES (?, ?, 1, ?)")
      .bind(body.content.trim(), pinned, now).run();
    await env.DB.prepare("UPDATE profile_state SET updated_at = ? WHERE id = 1").bind(now).run();
    const snapshot = await refreshSnapshot(env);
    return jsonResponse({ ...snapshot, noteId: result.meta?.last_row_id ?? null }, 201, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
