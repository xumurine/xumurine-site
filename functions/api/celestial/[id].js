import { isAuthorized, jsonResponse, nowIso, optionsResponse, refreshSnapshot, serverError, unauthorizedResponse } from "../../_lib/desk.js";

export async function onRequestDelete({ request, env, params }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const id = decodeURIComponent(params.id);
  if (!id) return jsonResponse({ error: "Invalid celestial id" }, 400, { "Cache-Control": "no-store" });

  try {
    const result = await env.DB.prepare("UPDATE celestial_events SET active = 0 WHERE id = ? AND active = 1").bind(id).run();
    if (!result.meta?.changes) return jsonResponse({ error: "Celestial event not found" }, 404, { "Cache-Control": "no-store" });
    await env.DB.prepare("UPDATE profile_state SET updated_at = ? WHERE id = 1").bind(nowIso()).run();
    return jsonResponse(await refreshSnapshot(env), 200, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
