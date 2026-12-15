import { corsHeaders, jsonResponse } from "../_lib/desk.js";

export async function onRequestGet({ params, env }) {
  const parts = Array.isArray(params.path) ? params.path : [params.path].filter(Boolean);
  const key = parts.join("/");
  if (!key) return jsonResponse({ error: "Media not found" }, 404, { "Cache-Control": "no-store" });

  try {
    const object = await env.MEDIA_BUCKET.get(key);
    if (!object) return jsonResponse({ error: "Media not found" }, 404, { "Cache-Control": "no-store" });
    const headers = corsHeaders({
      "Content-Type": object.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    if (object.httpEtag) headers.ETag = object.httpEtag;
    return new Response(object.body, { status: 200, headers });
  } catch (_) {
    return jsonResponse({ error: "Internal server error" }, 500, { "Cache-Control": "no-store" });
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}
