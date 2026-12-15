import { getSnapshot, jsonResponse, optionsResponse, serverError } from "./_lib/desk.js";

export async function onRequestGet({ request, env }) {
  try {
    const snapshot = await getSnapshot(env);
    return jsonResponse(snapshot, 200, {
      "Cache-Control": "public, max-age=30, must-revalidate",
    });
  } catch (_) {
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
