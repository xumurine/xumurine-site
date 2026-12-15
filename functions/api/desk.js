import { getSnapshot, jsonResponse, optionsResponse, serverError } from "../_lib/desk.js";

export async function onRequestGet({ request, env }) {
  try {
    const fresh = new URL(request.url).searchParams.get("fresh") === "1";
    const snapshot = await getSnapshot(env, fresh);
    return jsonResponse(snapshot, 200, { "Cache-Control": "no-store" });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
