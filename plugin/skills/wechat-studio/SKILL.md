---
name: wechat-studio
description: WeChat Official Account AI content & anime illustration studio workflow. Use when the user or the WeChat Studio MCP App asks to generate a WeChat article with anime illustrations, regenerate a single illustration, or bridge-publish a draft via the built-in browser.
---

# WeChat Studio Agent Workflow

You are working with the **WeChat Studio** MCP App (`wechat-studio_wechat-studio`). Keep Token usage minimal by relying on the compact MCP tools below instead of dumping full HTML into chat.

## 1. Opening the Workbench
- Call `open_wechat_studio` (with `{}` or `{"articleId": "..."}`) to open or refresh the WeChat Studio side pane.

## 2. Full Article + Anime Illustration Generation
When asked to generate a WeChat Official Account article with anime illustrations:
1. If an existing `styleId`, `characterId`, or `articleId` is referenced, call `get_studio_context` first to fetch the exact style preset prompt, character appearance anchor, and target account info.
2. Draft a high-engagement WeChat article in clean Markdown:
   - Compelling title (<= 32 chars) and concise digest (<= 80 chars).
   - Well-paced short paragraphs suitable for mobile reading, with clear `##` section headings, callout blockquotes, and bullet points.
   - Insert explicit image slot markers on their own lines where illustrations belong: `[[IMAGE_1: 画面简短图注]]`, `[[IMAGE_2: 画面简短图注]]`, etc.
3. Call `save_generated_article` with the title, digest, author, markdown, and structured `imageSlots` array (including slot `0` for the 2.35:1 cover and `1..N` for inline illustrations, each with a detailed English/Chinese visual prompt combining the **style preset** + **character appearance anchor** + **scene action & framing**).
4. Generate each requested image using the **`image-generator`** subagent (invoke them in parallel if generating multiple images, passing the exact style + character consistency prompt and aspect ratio: `21:9` or `16:9` for cover, `16:9` or `4:3` for inline anime illustrations).
5. As soon as each image file path is returned, call `attach_article_image` with `articleId`, `slotIndex` (`0` = cover, `1..N` = inline), and `sourcePath`.
6. Call `open_wechat_studio` with `{"articleId": "<id>"}` so the side pane immediately refreshes with the finished mobile preview.

## 3. Single Image Regeneration
When asked to regenerate a specific slot (`slotIndex`) of an article:
1. Call `get_studio_context` with `{"articleId": "..."}` to read the character anchor, style preset, and slot prompt.
2. Call `image-generator` for just that single image (with any user adjustments).
3. Call `attach_article_image` to replace that slot and refresh with `open_wechat_studio`.

## 4. Browser Bridge Publishing (for Unverified Personal Accounts)
When asked to fill a draft into `mp.weixin.qq.com` via browser bridge:
1. Call `get_studio_context` with `{"articleId": "...", "includeExportHtml": true}` to retrieve the title, author, digest, compiled WeChat HTML, and local cover/image file paths.
2. Delegate to the **`browser`** subagent: navigate to `https://mp.weixin.qq.com/`, pause if the user needs to scan the QR code to log in, then create a new graphic draft ("新建图文消息") and fill in the title, author, digest, body content, and cover image. Never publish without explicit user confirmation—save as draft ("保存为草稿").
