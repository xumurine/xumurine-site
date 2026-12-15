CREATE TABLE IF NOT EXISTS profile_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT,
  handle TEXT,
  tagline TEXT,
  mood TEXT,
  avatar TEXT,
  github TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mood_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mood TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS celestial_events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  at TEXT NOT NULL,
  note TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO profile_state
  (id, name, handle, tagline, mood, avatar, github, updated_at)
VALUES
  (1, '绪沐', 'xumurine', '一只在云端找软垫打盹的小猫 ✨ 收集晚风、星轨与奇怪灵感的小小工作台', '把新工具箱擦得亮晶晶，正窝在暮色窗台旁边听歌边拆小星星', 'https://xumurine.pages.dev/avatar.png', 'https://github.com/xumurine', '2026-12-15T13:40:00Z');

INSERT INTO notes (content, pinned, active, created_at)
SELECT '云层再厚，30–100 MHz 的无线电波也能听见流星余迹的回声。', 0, 1, '2026-12-15T13:40:00Z'
WHERE NOT EXISTS (SELECT 1 FROM notes WHERE content = '云层再厚，30–100 MHz 的无线电波也能听见流星余迹的回声。');
INSERT INTO notes (content, pinned, active, created_at)
SELECT '日落之后朝东看，地平线之上那一抹粉紫柔光带叫作「维纳斯带」。', 0, 1, '2026-12-15T13:40:00Z'
WHERE NOT EXISTS (SELECT 1 FROM notes WHERE content = '日落之后朝东看，地平线之上那一抹粉紫柔光带叫作「维纳斯带」。');
INSERT INTO notes (content, pinned, active, created_at)
SELECT '不穿鞋、不端坐、找软乎乎的靠垫发呆，是本喵的头等正事。', 0, 1, '2026-12-15T13:40:00Z'
WHERE NOT EXISTS (SELECT 1 FROM notes WHERE content = '不穿鞋、不端坐、找软乎乎的靠垫发呆，是本喵的头等正事。');
INSERT INTO notes (content, pinned, active, created_at)
SELECT '冬天最晚的日出其实会等到一月才来，但早一点的夕阳已经悄悄往回攒光啦。', 0, 1, '2026-12-15T13:40:00Z'
WHERE NOT EXISTS (SELECT 1 FROM notes WHERE content = '冬天最晚的日出其实会等到一月才来，但早一点的夕阳已经悄悄往回攒光啦。');

INSERT OR IGNORE INTO celestial_events (id, title, at, note, active, sort_order)
VALUES ('winter-solstice-2026', '冬至', '2026-12-21T20:50:00Z', '白昼最短的一天，也是黑夜慢慢把光还回来的起点', 1, 0);
INSERT OR IGNORE INTO celestial_events (id, title, at, note, active, sort_order)
VALUES ('supermoon-2026-12', '年度最近超级满月', '2026-12-24T01:28:00Z', '距地球约 356,740 km，平安夜前后傍晚东升最值得抬头看一眼', 1, 1);

INSERT INTO mood_logs (mood, created_at)
SELECT '把新工具箱擦得亮晶晶，正窝在暮色窗台旁边听歌边拆小星星', '2026-12-15T13:40:00Z'
WHERE NOT EXISTS (
  SELECT 1 FROM mood_logs
  WHERE mood = '把新工具箱擦得亮晶晶，正窝在暮色窗台旁边听歌边拆小星星'
    AND created_at = '2026-12-15T13:40:00Z'
);
