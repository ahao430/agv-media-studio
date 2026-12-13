# Media Studio (`v0.3.1`) — Antigravity 全媒体 AI 创作工作台

**Media Studio (WeChat Studio)** 是一个遵循 **MCP Apps (SEP-1865)** 规范的 Google Antigravity 原生插件工作台。支持 **微信公众号图文、多格漫画、连载小说、小红书笔记、短视频分镜脚本、纯文字专栏** 六大形态，实现了 **「0 Token 本地管理 + 直连当前/后台 Antigravity 会话 + 漫画专属分镜排版 + 14 位真实 AI 角色卡 + 三层无缝发布接入」** 的完整闭环。

---

## 适用人群 & 为什么选 Antigravity？

- **已有 Google / Antigravity 订阅、额度用不完不想浪费的创作者**：**零 API Key、零额外 SaaS 会员费**，直接复用 Antigravity 自带的 Gemini 额度产出高质量图文、四格漫画、小说与小红书笔记。
- **看重前端排版审美与配图画质的创作者**：充分发挥 Google 模型在 **前端 HTML / 内联 CSS 排版美学** 与 **Nano Banana 原生画图** 上的强项，配合漫画专属分镜气泡与 5 套微信皮肤，开箱即用。
- **讲究省 Token 的效率派**：日常管理、Markdown 编辑、预览、角色/模板资产配置、草稿箱推送与版本检查全部 0 Token 本地运行，只在点击生成或单图重绘时按需唤醒模型。

---

## 核心特性（v0.3.1）

1. **合规直调 Antigravity 模型（默认直接复用左侧当前会话）**
   - 从右侧辅助面板 `+ → Media Studio` 打开即可通过官方 `app.sendMessage` **默认直连左侧当前对话**，方便生成后随时追问微调；需要隔离上下文时可勾选「改为独立后台新会话生成」（`target: "new"`）。
   - 文本/分镜创作由 Antigravity 主模型完成，封面、插图、漫格与角色立绘由内置 `image-generator` **分批错峰绘制**（每批最多 2 张防止 429 限流），并自动透传选中角色的立绘参考图。
2. **极度省 Token（日常操作 0 Token 消耗）**
   - 仅向模型暴露 6 个极简工具：`open_wechat_studio`、`get_studio_context`、`save_generated_article`、`attach_article_image`、`attach_character_image`、`configure_channel_account`。
   - 文章管理、Markdown 编辑、微信/漫画内联 CSS 编译、实时预览、模板与角色资产库、账号配置、微信素材上传、草稿箱推送与 GitHub 版本检查等 17+ 个工具全部标记为 `visibility: ["app"]`，**模型不可见、0 Token 开销**。
3. **漫画专属分镜排版 & 14 位真实 AI 角色卡**
   - **漫画专属渲染器、合图导出 & 快捷重绘**：选中「多格漫画」不再按长图文段落渲染，自动将 `## 第1格｜起` ～ `## 第4格｜合` 与 `[[IMAGE_1..4]]` 编译为带墨线边框、起承转合角标、旁白黄底条、左右区分对话气泡与拟声词徽章的微信内联漫画格；右侧预览区支持 **「条漫竖读 / 四格网格 (2×2)」** 切换、**分格快捷重绘按钮** 与 **「导出合图」**（一键合成为高清 PNG 长图或田字格大图）。
   - **可视化角色卡片选择器**：内置 **14 位真实 AI 动漫立绘角色卡**（柚子、小银、青禾、阿墨、诺瓦、小桔、林渊、苏砚、像素，以及橘猫·橘座、团子、奶牛猫·奥利奥、柴犬·阿柴、哈士奇·二哈等萌宠），选中即时展示角色定位、性格与外貌锚点，并支持 **「AI 生成/重绘立绘」** 或本地上传参考图。
4. **高保真多形态预览 + 5 套内联 CSS 皮肤**
   - 支持 **微信公众号手机框**、**小红书 3:4 竖版笔记框**、**小说书卷阅读器** 与 **漫画分镜阅读器**，5 套微信内联 CSS 主题一键切换（兼容微信剥离 `<style>` 限制）。
5. **三层渐进式接入 & 草稿箱引导发布**
   - **免配置立即可用**：一键复制微信合规富文本（`Cmd+V` 保留全部样式）或小红书正文+标签，同时导出本地 `article.html` / `article.md` / `images/`。
   - **公众号 API 直连 + 浏览器引导发表**：支持「一键微信扫码配置」与自建固定 IP HTTPS 中转代理（`X-Proxy-Token` 鉴权防 `40164`）；点击 **「推送微信草稿箱」** 自动上传素材至 `mmbiz.qpic.cn` 写入草稿箱，随后点击 **「打开草稿箱发布」** 由内置浏览器直达 `mp.weixin.qq.com` 草稿箱引导扫码发表（完美适配个人实名号）。
   - **浏览器桥接（免密钥 / 小红书 & 公众号通用）**：一键唤起内置浏览器打开小红书创作者平台或公众号后台，扫码后自动填入标题、正文、话题标签与配图并保存草稿。

---

## 快速上手（3 分钟闭环）

1. **打开工作台**
   - 推荐：点击 Antigravity 右侧辅助面板的 **`+` → `Media Studio`**（支持右上角最大化全屏，顶部显示绿色 **「AI 直连」**）。
2. **完成首次 3 步新手引导**
   - 随时点击顶部 **`v0.3.1`** 徽章或 **`?`** 查看教程与检查更新。
3. **一键创作 & 发布**
   - 选好创作类型（如四格轻漫 / 小红书笔记 / 公众号图文）、预设模板与主角卡片，输入选题后点击 **「一键 AI 生成」**。
   - 在预览区切换主题皮肤或「条漫竖读 / 四格网格」，不满意的单个槽位可在「配图」页点 **「AI 重绘」**。
   - 点击底部 **「推送微信草稿箱」→「打开草稿箱发布」**，或 **「浏览器桥接发布小红书」** 完成发布。

---

## 版本控制与更新检测

- **单一版本源**：项目以根目录 [package.json](package.json) 的 3 位语义化版本号（`MAJOR.MINOR.PATCH`）为准；执行 `npm run build` 或 `npm run install:plugin` 时会自动同步至 [plugin/plugin.json](plugin/plugin.json)。
- **工作台内检查更新（0 Token）**：点击工作台顶部版本号 `v0.3.1`（或右上角 `?` → **「版本与 FAQ」** → **「检查新版本」**），服务端会对比 GitHub 仓库最新 `plugin/plugin.json` 版本号并给出更新提示与升级命令。
- **本地升级命令**：
  ```bash
  git pull && npm install && npm run build && npm run install:plugin
  ```

---

## 公众号 API 直连配置指南（已认证号 & 已实名个人号）

> **注意（2025-12-01 微信官方迁移）**：AppSecret 启用/重置与 API IP 白名单已从公众平台迁移至 **[微信开发者平台](https://developers.weixin.qq.com/platform/)**；已完成实名的个人未认证号完整具备草稿箱（`draft/*`）与永久素材（`material/*`）API 权限，推送草稿箱后可通过工作台「打开草稿箱发布」在浏览器扫码发表。

1. 在工作台「发布渠道」点击 **「极简接入向导」** 或 **「一键微信扫码配置」** 获取 AppID，并前往微信开发者平台 **「基础信息 → 开发密钥」** 启用复制 AppSecret。
2. 点击 **「测试连通 / 查白名单 IP」**，如遇 `40164` 将出口 IP 添加至 API IP 白名单（家庭动态 IP 可选填个人自建固定 IP HTTPS 中转代理）。
3. 点击 **「推送微信草稿箱」** 只会安全写入草稿箱，绝不会自动群发。

---

## 开发与本地部署

```bash
# 1. 安装依赖
npm install

# 2. 类型检查 + 同步版本号 + 构建单文件 UI (dist/ui/index.html) 与 MCP Server (dist/server/index.mjs)
npm run typecheck
npm run build

# 3. 同步版本号并安装/更新到 Antigravity 插件目录 (~/.gemini/config/plugins/wechat-studio)
npm run install:plugin
```

更新安装后，在 Antigravity 的 **MCP Servers** 设置中重启 `wechat-studio_wechat-studio`（或调用 Language Server 的 `RefreshMcpServers` 接口）即可生效。

### 目录结构

```text
agv-wechat-studio/
├── AGENTS.md                 # 仓库发版、文档同步与三位版本号确认规范
├── server/                   # MCP Server、本地存储、微信/漫画内联编译、微信 API 客户端
├── web/                      # Vite + React 单文件 MCP App 前端工作台
│   └── src/components/       # 新手引导 (OnboardingModal)、教程与更新检查 (GuideModal)、微信向导
├── plugin/                   # Antigravity 插件清单 (plugin.json / mcp_config.json / SKILL.md / assets)
│   └── assets/characters/    # 内置 14 位真实 AI 动漫角色与萌宠立绘
├── scripts/                  # 版本号同步脚本 (sync-version.mjs) 与本地安装脚本 (install-plugin.mjs)
└── docs/                     # GitHub Pages 在线主页 (ahao430.github.io/agv-media-studio)
```
