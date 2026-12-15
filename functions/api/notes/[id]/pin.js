import { badRequest, isAuthorized, jsonResponse, nowIso, optionsResponse, positiveId, readJson, refreshSnapshot, serverError, unauthorizedResponse } from "../../../_lib/desk.js";

export async function onRequestPost({ request, env, params }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  const id = positiveId(params.id);
  if (!id) return jsonResponse({ error: "Invalid note id" }, 400, { "Cache-Control": "no-store" });
  const body = await readJson(request);
  if (body && body.pinned !== undefined && typeof body.pinned !== "boolean") return badRequest("pinned must be a boolean");

  try {
    const now = nowIso();
    const result = body?.pinned === undefined
      ? await env.DB.prepare("UPDATE notes SET pinned = CASE WHEN pinned = 1 THEN 0 ELSE 1 END WHERE id = ? AND active = 1").bind(id).run()
      : await env.DB.prepare("UPDATE notes SET pinned = ? WHERE id = ? AND active = 1").bind(body.pinned ? 1 : 0, id).run();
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
