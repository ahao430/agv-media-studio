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
   - `comic`: Structured 4-panel (or multi-panel) comic script with clear dialogue/narration and `[[IMAGE_1..N]]` slots locked to the character card.
   - `novel`: Engaging ~1800-2500 Chinese char novel chapter with literary pacing, vivid dialogue, cliffhanger ending, 1-2 `[[IMAGE_N]]` scene slots, and updated `novelMeta` (`seriesTitle`, `chapterNumber`, `chapterTitle`, `worldBible`, `previousSummary`). When continuing a previous chapter, maintain strict continuity with `worldBible` and `previousSummary`.
   - `xiaohongshu`: Catchy <=20-char title, concise emoji-friendly paragraphs, 3:4 vertical `[[IMAGE_N]]` slots, and 5-8 relevant `tags`.
   - `video_script`: 60s storyboard table (timecode, shot size, visuals, voiceover, BGM) + 16:9 keyframe `[[IMAGE_N]]` slots.
   - `article`: Clean long-form editorial article (0 inline image slots unless requested).
3. Call `save_generated_article` with `contentType`, `platform`, `templateId`, `title`, `digest`, `markdown`, `tags` / `novelMeta`, and `imageSlots`.
4. For each pending image slot, call the **`image-generator`** subagent (in parallel when multiple slots exist) combining the template's `visualPrompt`, `characterCard.appearanceAnchor`, and slot description (respecting `3:4` for Xiaohongshu, `21:9`/`16:9` for WeChat/Video, `4:3` for Comic).
5. Call `attach_article_image` for each generated image path, then call `open_wechat_studio` with `{"articleId": "<id>"}` to refresh the live preview.

## 3. Single Image Regeneration
1. Call `get_studio_context(articleId=...)`.
2. Regenerate only the requested `slotIndex` with `image-generator`.
3. Call `attach_article_image` and refresh with `open_wechat_studio`.

## 4. Multi-Platform Browser Bridge Publishing
- **WeChat (`https://mp.weixin.qq.com/`)** or **Xiaohongshu (`https://creator.xiaohongshu.com/publish/publish`)**:
  1. Call `get_studio_context(articleId=..., includeExportHtml=true)` to get title, body, tags, compiled HTML, and local image paths.
  2. Delegate to the **`browser`** subagent: open the target creator portal, pause for QR login if needed, fill in title/body/tags/images, and save as draft (never publish without explicit user confirmation).

## 5. One-Click WeChat QR-Scan Account Setup
When the user clicks 「一键微信扫码配置」:
1. Delegate to the **`browser`** subagent to open `https://mp.weixin.qq.com/` and pause immediately so the user can scan the QR code on their phone.
2. After login succeeds, inspect the account header/profile and navigate to **设置与开发 → 开发接口管理（或基本配置）**:
   - Read the Official Account **name**, **verification status** (已认证服务号/订阅号 vs 未认证个人订阅号), and **开发者ID (AppID)** if visible.
   - If the account is **verified** (`已认证`), save it via `configure_channel_account(name, platform="wechat", mode="direct_api", appId=..., verified=true, notes="已通过微信扫码自动读取 AppID；请在工作台补填 AppSecret 并点测试连通获取白名单 IP")` and guide the user on the single remaining step (copying AppSecret on that page).
   - If the account is **unverified** (`个人未认证`), save it via `configure_channel_account(name, platform="wechat", mode="browser_bridge", appId=..., verified=false, notes="个人未认证号无 API 权限，已自动配置为浏览器桥接模式，可直接自动写入公众号草稿箱")`.
3. Call `open_wechat_studio` so the Channels tab immediately displays the newly configured WeChat account.
