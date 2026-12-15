import { isAuthorized, jsonResponse, optionsResponse, refreshSnapshot, serverError, unauthorizedResponse } from "../_lib/desk.js";

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();
  try {
    return jsonResponse(await refreshSnapshot(env), 200, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
