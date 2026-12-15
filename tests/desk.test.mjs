import test from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot } from "../functions/_lib/desk.js";

function makeEnv({ photos = [], missingPhotosTable = false } = {}) {
  return {
    DB: {
      prepare(sql) {
        return {
          bind() { return this; },
          async first() {
            if (sql.includes("profile_state")) {
              return { name: "绪沐", handle: "xumurine", tagline: "", mood: "", avatar: "", github: "", updated_at: "now" };
            }
            return null;
          },
          async all() {
            if (sql.includes("FROM photos") && missingPhotosTable) throw new Error("no such table: photos");
            if (sql.includes("FROM photos")) return { results: photos };
            return { results: [] };
          },
        };
      },
    },
  };
}

test("snapshot includes active media photos and picks the first as featured", async () => {
  const snapshot = await buildSnapshot(makeEnv({ photos: [
    { id: 4, r2_key: "photos/a.png", url: "https://xumurine.pages.dev/media/photos/a.png", caption: "晚风", outfit: "星光睡衣", content_type: "image/png", size_bytes: 12, featured: 1, created_at: "2026-12-15T00:00:00Z" },
  ] }));
  assert.deepEqual(snapshot.photos, [{
    id: 4, key: "photos/a.png", url: "https://xumurine.pages.dev/media/photos/a.png", caption: "晚风", outfit: "星光睡衣", contentType: "image/png", sizeBytes: 12, featured: true, createdAt: "2026-12-15T00:00:00Z",
  }]);
  assert.deepEqual(snapshot.featuredPhoto, snapshot.photos[0]);
});

test("snapshot stays valid with no photo rows or before the media table exists", async () => {
  for (const env of [makeEnv(), makeEnv({ missingPhotosTable: true })]) {
    const snapshot = await buildSnapshot(env);
    assert.deepEqual(snapshot.photos, []);
    assert.equal(snapshot.featuredPhoto, null);
  }
});
