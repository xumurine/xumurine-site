import { isAuthorized, jsonResponse, nowIso, optionsResponse, positiveId, refreshSnapshot, serverError, unauthorizedResponse } from "../../_lib/desk.js";

export async function onRequestDelete({ request, env, params }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const id = positiveId(params.id);
  if (!id) return jsonResponse({ error: "Invalid photo id" }, 400, { "Cache-Control": "no-store" });

  try {
    const photo = await env.DB.prepare("SELECT r2_key FROM photos WHERE id = ? AND active = 1").bind(id).first();
    if (!photo) return jsonResponse({ error: "Photo not found" }, 404, { "Cache-Control": "no-store" });
    await env.MEDIA_BUCKET.delete(photo.r2_key);
    const now = nowIso();
    await env.DB.batch([
      env.DB.prepare("UPDATE photos SET active = 0, featured = 0 WHERE id = ?").bind(id),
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
