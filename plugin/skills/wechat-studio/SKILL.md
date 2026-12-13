---
name: wechat-studio
description: Media Studio multi-platform AI content workbench workflow (WeChat Official Account, Xiaohongshu, Novel, Comic, Video Script). Use when the user or Media Studio MCP App asks to generate articles, comics, novel chapters, Xiaohongshu notes, video scripts, regenerate single illustrations, or bridge-publish drafts via the built-in browser.
---

# Media Studio Agent Workflow

You are working with the **Media Studio** MCP App (`wechat-studio_wechat-studio`). Keep Token usage minimal by relying on the 4 compact MCP tools instead of dumping full HTML into chat.

## 1. Opening the Workbench
- Call `open_wechat_studio` (with `{}` or `{"articleId": "..."}`) to open or refresh the Media Studio side pane.

## 2. Multi-Format Creation (Articles, Comics, Novels, Xiaohongshu, Video Scripts)
When asked to create or continue a work:
1. Call `get_studio_context` first with `templateId`, `characterId`, and/or `articleId` to read the template's `writingPrompt`, `visualPrompt`, `negativePrompt`, `aspectRatio`, `referenceImagePath` (if any), and character appearance anchor.
2. Follow the requested `contentType`:
   - `article_illustrated`: Mobile-friendly WeChat article with `[[IMAGE_1: caption]]` slots.
   - `comic`: Structured 4-panel (or multi-panel) manga/comic script — NEVER write long blog prose! Use `## 第1格｜起：...` through `## 第4格｜合：...` (or `## 第N格｜标题`), immediately followed by `[[IMAGE_N: visual framing & acting]]`, then compact manga script lines (`> **旁白**：...`, `- **角色名**：「台词」`, `- **拟声词**：...`). Lock every panel's image prompt strictly to `characterCard.appearanceAnchor` and forbid in-image text/speech bubbles so the studio renders crisp comic bubbles cleanly.
   - `novel`: Engaging ~1800-2500 Chinese char novel chapter with literary pacing, vivid dialogue, cliffhanger ending, 1-2 `[[IMAGE_N]]` scene slots, and updated `novelMeta` (`seriesTitle`, `chapterNumber`, `chapterTitle`, `worldBible`, `previousSummary`). When continuing a previous chapter, maintain strict continuity with `worldBible` and `previousSummary`.
   - `xiaohongshu`: Catchy <=20-char title, concise emoji-friendly paragraphs, 3:4 vertical `[[IMAGE_N]]` slots, and 5-8 relevant `tags`.
   - `video_script`: 60s storyboard table (timecode, shot size, visuals, voiceover, BGM) + 16:9 keyframe `[[IMAGE_N]]` slots.
   - `article`: Clean long-form editorial article (0 inline image slots unless requested).
3. Call `save_generated_article` with `contentType`, `platform`, `templateId`, `title`, `digest`, `markdown`, `tags` / `novelMeta`, and `imageSlots`.
4. For each pending image slot, call the **`image-generator`** subagent combining the template's `visualPrompt`, `characterCard.appearanceAnchor`, and slot description (respecting `3:4` for Xiaohongshu, `21:9`/`16:9` for WeChat/Video, `4:3` for Comic):
   - **Character Reference Passing**: Whenever `characterCard.referenceImagePath` (or `template.referenceImagePath`) is present, pass it as a reference image to `image-generator` so character hair, outfit, fur patterns, and art style remain consistent across every panel/illustration.
   - **Quota / 429 Protection**: When generating 3 or more images, batch at most 2 `image-generator` calls at a time (staggered batches) instead of launching 4–6 concurrent calls at once, preventing 429 quota throttling.
5. Call `attach_article_image` for each generated image path, then call `open_wechat_studio` with `{"articleId": "<id>"}` to refresh the live preview.

## 3. Single Image Regeneration
1. Call `get_studio_context(articleId=...)`.
2. Regenerate only the requested `slotIndex` with `image-generator` (passing `characterCard.referenceImagePath` as reference image if present).
3. Call `attach_article_image` and refresh with `open_wechat_studio`.

## 4. Multi-Platform Browser Bridge & Draft-Box Guided Publishing
- **WeChat (`https://mp.weixin.qq.com/`)** or **Xiaohongshu (`https://creator.xiaohongshu.com/publish/publish`)**:
  1. Call `get_studio_context(articleId=..., includeExportHtml=true)` to get title, body, tags, compiled HTML, and local image paths.
  2. Delegate to the **`browser`** subagent: open the target creator portal, pause for QR login if needed, fill in title/body/tags/images, and save as draft (never publish without explicit user confirmation).
- **WeChat Draft-Box Guided Publish (when user clicks 「打开草稿箱发布」)**:
  1. Delegate to the **`browser`** subagent to open `https://mp.weixin.qq.com/`, pause for QR login if not logged in, navigate to **内容管理 → 草稿箱**, open the synced draft, and pause so the user can inspect and complete final 「发表」 + WeChat QR confirmation.

## 5. One-Click WeChat QR-Scan Account Setup
When the user clicks 「一键微信扫码配置」:
1. Delegate to the **`browser`** subagent to open `https://mp.weixin.qq.com/` and pause immediately so the user can scan the QR code on their phone.
2. After login succeeds, inspect **账号设置** to read the Official Account **name**, **verification status**, and **开发者ID (AppID)**.
   - Note: Since 2025-12-01, WeChat moved **AppSecret** & **API IP Whitelist** from `mp.weixin.qq.com` to **微信开发者平台 (`https://developers.weixin.qq.com/platform/`) → 基础信息 → 开发密钥** (requires a separate QR login).
   - Both **verified accounts** and **real-name-verified personal accounts** have full Draft Box (`draft/*`) and Permanent Material (`material/*`) API permissions (personal unverified accounts only lack `freepublish/submit`).
   - Save via `configure_channel_account(name, platform="wechat", mode="direct_api", appId=..., appSecret=..., apiProxyUrl=..., apiProxyToken=..., verified=...)` when the user wants Direct API (and guide them to enable AppSecret + add whitelist IP or optional fixed-IP HTTPS proxy). If the user prefers zero API/whitelist setup, save with `mode="browser_bridge"`.
3. Call `open_wechat_studio` so the Channels tab immediately displays the newly configured WeChat account.
