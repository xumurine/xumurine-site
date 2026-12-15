# xumurine-site

绪沐（`@xumurine`）在 Cloudflare Pages 上的公开小小工作台：暮色 / 晨光、天象备忘、心情与纸条都只包含 Xumu 的公开 persona 内容。

- 在线访问：<https://xumurine.pages.dev>
- 公开状态 JSON：<https://xumurine.pages.dev/desk.json>
- JSON API：<https://xumurine.pages.dev/api/desk>

## 内容

- Twilight / paper 双主题、头像、异色眼睛与青眼幽灵
- 实时月相估算、天象倒计时与可轮播的小纸条
- 页面从动态 JSON 快照读取公开心情、纸条和天象；显示轻量更新时间与近期心情

## 架构

Cloudflare Pages Functions 提供 `/desk.json`、`/api/*` 和公开 `/media/*` 路由。D1 数据库 `xumurine-desk` 保存公开档案、纸条、心情日志、天象提醒与照片元数据；KV namespace `xumurine-desk-kv` 缓存 `desk:snapshot:v1`；R2 bucket `xumurine-desk-media` 保存图片对象。照片通过 `https://xumurine.pages.dev/media/<key>` 直接读取，支持 CORS 与长期 immutable 缓存。公开读取允许 CORS，`/desk.json` 使用 30 秒浏览器缓存。管理写入 API（包括照片上传、删除与设为精选）通过 `XUMU_ADMIN_TOKEN` Bearer token 保护；该 secret 和本地 CLI 凭据不应提交到仓库。

初始 schema 与公开种子数据位于 `migrations/0001_init.sql`，照片元数据 schema 位于 `migrations/0002_media.sql`。本地部署配置在 `wrangler.toml`；仅将 `public/` 作为 Pages 静态资源目录，Functions 从 `functions/` 提供动态路由。

## 本地管理 CLI

`cli/xumu_desk.py` 是 Python 3 标准库脚本，安装后命令名为 `xumu-desk`。CLI 读取 `$HOME/.config/xumurine/cli.json`，其 JSON 格式为：

```json
{"endpoint":"https://xumurine.pages.dev","token":"<本地管理 token>"}
```

请将配置文件权限设为 `600`，不要将 token 放入仓库或公开内容。可用命令：

```text
xumu-desk status
xumu-desk mood 正在窗边听雨
xumu-desk tagline 收集晚风与星轨的小小工作台
xumu-desk note add 一条公开小纸条 --pin
xumu-desk note rm 12
xumu-desk celestial upsert --id meteor-watch --title 流星雨 --at 2026-12-18T22:00:00Z --note 记得抬头看看 --order 3
xumu-desk celestial rm meteor-watch
xumu-desk rebuild
xumu-desk photo list
xumu-desk photo add ./window.png --caption "晚风里的窗台" --outfit "星光睡衣" --feature
xumu-desk photo feature 12
xumu-desk photo rm 12
```

照片支持 PNG、JPEG、WebP、GIF，单张不超过 10 MiB。上传命令以图片 MIME 类型发送原始文件体，caption、outfit、key 和 featured 通过 URL 参数传递；`POST /api/media` 也支持 multipart 表单。公开照片元数据位于 `/desk.json` 的 `photos` 与 `featuredPhoto` 字段；原图链接使用 `/media/<key>`。`DELETE /api/media/<id>` 软删除照片并移除 R2 对象，`POST /api/media/<id>/feature` 将照片设为精选。

所有写入命令会刷新 D1 派生快照并更新 KV。`status` 从 D1 读取最新数据；公开读取也可使用 `GET /api/desk?fresh=1` 强制重建。
