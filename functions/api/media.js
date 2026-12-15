import { badRequest, isAuthorized, jsonResponse, nowIso, optionsResponse, refreshSnapshot, serverError, unauthorizedResponse } from "../_lib/desk.js";

const MAX_BYTES = 10 * 1024 * 1024;
const EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};
const PHOTO_COLUMNS = "id, r2_key, url, caption, outfit, content_type, size_bytes, featured, created_at";

function truthy(value) {
  return value === true || value === 1 || ["1", "true", "yes", "on"].includes(String(value || "").toLowerCase());
}

function validKey(key) {
  return typeof key === "string" && key.length <= 512 && /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(key)
    && key.split("/").every((part) => part && part !== "." && part !== "..");
}

function publicPhoto(row) {
  return {
    id: row.id,
    key: row.r2_key,
    url: row.url,
    caption: row.caption,
    outfit: row.outfit,
    contentType: row.content_type,
    sizeBytes: row.size_bytes,
    featured: Boolean(row.featured),
    createdAt: row.created_at,
  };
}

function generatedKey(contentType) {
  const day = new Date().toISOString().slice(0, 10);
  const random = new Uint8Array(8);
  crypto.getRandomValues(random);
  const suffix = Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `photos/${day}/${Date.now()}-${suffix}.${EXTENSIONS[contentType]}`;
}

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) return unauthorizedResponse();

  let bytes;
  let contentType;
  let key;
  let caption = "";
  let outfit = "";
  let featured = false;
  const requestType = (request.headers.get("Content-Type") || "").toLowerCase();

  try {
    if (requestType.startsWith("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!file || typeof file.arrayBuffer !== "function") return badRequest("file is required");
      contentType = String(file.type || "").toLowerCase().split(";")[0].trim();
      if (!EXTENSIONS[contentType]) return badRequest("Unsupported image type");
      if (file.size > MAX_BYTES) return badRequest("Image must be 10 MiB or smaller");
      bytes = new Uint8Array(await file.arrayBuffer());
      key = form.get("key") || "";
      caption = form.get("caption") || "";
      outfit = form.get("outfit") || "";
      featured = truthy(form.get("featured"));
    } else {
      const url = new URL(request.url);
      contentType = requestType.split(";")[0].trim();
      if (!EXTENSIONS[contentType]) return badRequest("Unsupported image type");
      const declaredLength = Number(request.headers.get("Content-Length") || 0);
      if (declaredLength > MAX_BYTES) return badRequest("Image must be 10 MiB or smaller");
      bytes = new Uint8Array(await request.arrayBuffer());
      key = url.searchParams.get("key") || "";
      caption = url.searchParams.get("caption") || "";
      outfit = url.searchParams.get("outfit") || "";
      featured = truthy(url.searchParams.get("featured"));
    }
  } catch (_) {
    return badRequest("Unable to read image upload");
  }

  if (!bytes?.byteLength) return badRequest("Image file is empty");
  if (bytes.byteLength > MAX_BYTES) return badRequest("Image must be 10 MiB or smaller");
  if (typeof caption !== "string" || caption.length > 500) return badRequest("Caption must be 500 characters or fewer");
  if (typeof outfit !== "string" || outfit.length > 120) return badRequest("Outfit must be 120 characters or fewer");
  if (typeof key !== "string") return badRequest("Invalid media key");
  if (key && !validKey(key)) return badRequest("Invalid media key");
  key = key || generatedKey(contentType);

  const path = key.split("/").map((part) => encodeURIComponent(part)).join("/");
  const publicUrl = new URL(`/media/${path}`, request.url).toString();
  const now = nowIso();

  try {
    const existing = await env.DB.prepare("SELECT id FROM photos WHERE r2_key = ?").bind(key).first();
    await env.MEDIA_BUCKET.put(key, bytes, { httpMetadata: { contentType } });
    const statements = [];
    if (featured) statements.push(env.DB.prepare("UPDATE photos SET featured = 0 WHERE featured = 1"));
    statements.push(env.DB.prepare(`INSERT INTO photos (r2_key, url, caption, outfit, content_type, size_bytes, featured, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?) ON CONFLICT(r2_key) DO UPDATE SET url = excluded.url, caption = excluded.caption, outfit = excluded.outfit, content_type = excluded.content_type, size_bytes = excluded.size_bytes, featured = excluded.featured, active = 1, created_at = excluded.created_at`)
      .bind(key, publicUrl, caption.trim(), outfit.trim(), contentType, bytes.byteLength, featured ? 1 : 0, now));
    statements.push(env.DB.prepare("UPDATE profile_state SET updated_at = ? WHERE id = 1").bind(now));
    await env.DB.batch(statements);
    const row = await env.DB.prepare(`SELECT ${PHOTO_COLUMNS} FROM photos WHERE r2_key = ?`).bind(key).first();
    const snapshot = await refreshSnapshot(env);
    return jsonResponse({ ok: true, photo: publicPhoto(row), snapshot }, existing ? 200 : 201, { "Cache-Control": "no-store" });
  } catch (_) {
    // Keep an existing object's prior bytes if an upsert failed.
    try {
      const known = await env.DB.prepare("SELECT id FROM photos WHERE r2_key = ?").bind(key).first();
      if (!known) await env.MEDIA_BUCKET.delete(key);
    } catch (_) {}
    return serverError();
  }
}

export async function onRequestOptions() {
  return optionsResponse();
}
