import { isAuthorized, jsonResponse, nowIso, optionsResponse, positiveId, refreshSnapshot, serverError, unauthorizedResponse } from "../../_lib/desk.js";

export async function onRequestDelete({ request, env, params }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const id = positiveId(params.id);
  if (!id) return jsonResponse({ error: "Invalid note id" }, 400, { "Cache-Control": "no-store" });

  try {
    const now = nowIso();
    const result = await env.DB.prepare("UPDATE notes SET active = 0 WHERE id = ? AND active = 1").bind(id).run();
    if (!result.meta?.changes) return jsonResponse({ error: "Note not found" }, 404, { "Cache-Control": "no-store" });
    await env.DB.prepare("UPDATE profile_state SET updated_at = ? WHERE id = 1").bind(now).run();
    return jsonResponse(await refreshSnapshot(env), 200, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
