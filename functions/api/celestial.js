import { badRequest, isAuthorized, jsonResponse, nowIso, optionsResponse, readJson, refreshSnapshot, serverError, unauthorizedResponse } from "../_lib/desk.js";

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const body = await readJson(request);
  if (!body || typeof body.id !== "string" || !body.id.trim() || typeof body.title !== "string" || !body.title.trim() || typeof body.at !== "string" || !body.at.trim() || typeof body.note !== "string" || !body.note.trim()) {
    return badRequest("id, title, at, and note are required");
  }
  const sortOrder = body.sort_order === undefined ? 0 : Number(body.sort_order);
  if (!Number.isSafeInteger(sortOrder)) return badRequest("sort_order must be an integer");
  if (Number.isNaN(Date.parse(body.at))) return badRequest("at must be a valid date-time");

  try {
    const now = nowIso();
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO celestial_events (id, title, at, note, active, sort_order)
        VALUES (?, ?, ?, ?, 1, ?)
        ON CONFLICT(id) DO UPDATE SET title = excluded.title, at = excluded.at,
          note = excluded.note, active = 1, sort_order = excluded.sort_order`)
        .bind(body.id.trim(), body.title.trim(), body.at.trim(), body.note.trim(), sortOrder),
      env.DB.prepare("UPDATE profile_state SET updated_at = ? WHERE id = 1").bind(now),
    ]);
    return jsonResponse(await refreshSnapshot(env), 200, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
