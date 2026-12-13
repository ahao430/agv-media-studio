# Media Studio (WeChat Studio) — Antigravity 多平台 AI 动漫创作工作台

**Media Studio (WeChat Studio)** 是一个遵循 **MCP Apps (SEP-1865)** 规范的 Google Antigravity 原生插件工作台。支持 **微信公众号图文、小红书笔记、多格漫画、连载小说、短视频分镜脚本** 五大形态，实现了 **「0 Token 本地管理 + 合规直调 Antigravity 模型与内置生图 + 微信内联 CSS 实时预览 + 三层无缝发布接入」** 的完整闭环。

## 适用人群 & 为什么选 Antigravity？

市面上 AI 写公众号的工具已经很多，**Media Studio 专为以下人群打造**：
- **已有 Google / Antigravity 订阅、额度经常用不完不想浪费的用户**：**零 API Key、零额外 SaaS 会员费**，直接复用 Antigravity 自带的 Gemini 额度来批量产出高质量图文、漫画、小说与小红书笔记。
- **看重前端排版审美与配图画质的创作者**：充分发挥 Google 模型在 **前端 HTML / 内联 CSS 排版美学** 与 **Nano Banana 原生画图** 上的强项，插画画风统一、手机端排版开箱即用。
- **讲究省 Token 的效率派**：日常文章管理、编辑、预览、模板与账号配置全部 0 Token 本地运行，只在点击生成或单图重绘时才按需唤醒模型。

---

## 核心特性

1. **合规直调 Antigravity 模型，零反代风险**
   - 通过 Antigravity 官方 MCP App 接口（`app.sendMessage`）派发任务，默认使用**独立后台会话**（`target: "new"`），不污染主对话上下文。
   - 文本创作由 Antigravity 主模型完成，动漫封面与插图由内置 `image-generator` 并行生成。
2. **极度省 Token（日常操作 0 Token 消耗）**
   - 仅向模型暴露 5 个极简工具（`open_wechat_studio`、`get_studio_context`、`save_generated_article`、`attach_article_image`、`configure_channel_account`）。
   - 文章管理、Markdown 编辑、微信内联 CSS 编译、手机端实时预览、动漫资产库、账号配置、微信素材上传与草稿箱推送等 16+ 个工具全部标记为 `visibility: ["app"]`，**模型不可见、0 Token 开销**。
3. **动漫角色与画风一致性工程**
   - 内置 **4 套风格模板**（日系治愈动漫、赛博霓虹线条、杂志扁平插画、轻漫分镜四格）与 **2 张主角设定卡**（柚子、小银），支持自由增删改。
   - 正文使用 `[[IMAGE_1: 图注]]` 槽位精准对齐插图，支持对任意单张图点击 **「AI 重绘此图」** 或 **「本地替换」**。
4. **高保真手机端微信预览 + 5 套内联 CSS 皮肤**
   - 自动将 Markdown 编译为微信兼容的 Inline CSS HTML（兼容微信剥离 `<style>` 的限制），所见即所得，实时显示字数与预计阅读时长。
5. **三层渐进式接入，覆盖全部公众号与多平台场景**
   - **免配置立即可用**：一键复制微信合规富文本（去公众号后台直接 `Cmd+V` 粘贴），同时本地导出 `article.html` / `article.md` / `images/`。
   - **API 直连全自动（已认证号 & 已实名个人号均可写草稿箱）**：支持「一键微信扫码配置」、多账号 `AppID/AppSecret` 管理、自动刷新 `access_token`、`40164` 自动提取出口白名单 IP、**支持自建固定 IP HTTPS 中转代理（`X-Proxy-Token` 鉴权，彻底解决家庭动态 IP 白名单痛点）**、自动传图换链与一键同步草稿箱（`draft/add` / `draft/update`）。
   - **浏览器桥接（免密钥 / 免白名单 / 支持小红书）**：一键唤起 Antigravity 内置浏览器打开公众号后台或小红书创作者平台，扫码后自动填入标题、正文、封面并保存草稿。

---

## 快速上手（3 分钟闭环）

1. **打开工作台**
   - 推荐：点击 Antigravity 右侧辅助面板的 **`+` → `WeChat Studio`**（支持最大化为全屏工作台，且具备 **「AI 直连就绪」** 能力）。
   - 也可以在左侧栏点击 **WeChat Studio** 进入纯管理/预览视图。
2. **完成首次 3 步新手引导**
   - 首次打开会自动弹出新手引导：选择你的接入方式 → 了解 0 Token 工作流 → 选一个示例选题填入工作台。
   - 随时可点击工作台右上角 **「使用教程」** 查看详细图文配置与避坑 FAQ。
3. **一键生成 & 发布**
   - 在左侧输入选题，选择动漫风格模板与主角设定卡，点击 **「一键 AI 生成文章 + 动漫插画」**。
   - 在中间手机模拟器切换排版主题皮肤，不满意的插图在右侧点 **「AI 重绘此图」**。
   - 满意后点击底部 **「复制微信富文本」**、**「推送微信草稿箱」** 或 **「浏览器桥接填入」**。

---

## 公众号 API 直连配置指南（已认证号 & 已实名个人号）

> **注意（2025-12-01 微信官方迁移）**：AppSecret 启用/重置与 API IP 白名单已从公众平台迁移至 **[微信开发者平台](https://developers.weixin.qq.com/platform/)**；已完成实名的个人未认证号也完整具备草稿箱（7/7）与永久素材（6/6）API 权限（仅发布需在公众号后台手动点发表）。

1. 前往 **[微信开发者平台](https://developers.weixin.qq.com/platform/)** → **基础信息 → 开发密钥**，获取 **AppID** 并启用复制 **AppSecret**（或在工作台点击 **「一键微信扫码配置」** 自动读取）。
2. 在工作台切换到 **「账号与发布」→「+ 添加公众号」**，接入方式选择 `API 直连`，填入 `AppID` 与 `AppSecret` 保存。
3. 点击 **「测试连通 / 查白名单 IP」**：
   - 若提示 `微信 IP 白名单拦截 [40164]（当前出口 IP：x.x.x.x）`，将该 IP 添加到微信开发者平台 **「基础信息 → 开发密钥 → API IP 白名单」** 即可。
4. **家庭动态 IP 免维护方案（可选）**：
   - 在一台带固定公网 IP 的云服务器上用 Nginx 反代 `https://api.weixin.qq.com/cgi-bin/`（校验 `X-Proxy-Token` 请求头），把服务器固定 IP 加进微信白名单一次即可永久免改。
   - 在工作台「账号与发布 → 编辑账号」中填入 **固定 IP 中转代理地址** 与 **`X-Proxy-Token`**（或在 `~/.gemini/config/plugins/wechat-studio/proxy.json` 中全局配置 `{"apiBase": "...", "proxyToken": "..."}`）。
5. **安全机制**：点击「推送微信草稿箱」只会写入草稿箱，绝不会自动群发；确认无误后再点「提交发布」（已认证号）或前往公众号后台手动发表。

---

## 开发与本地部署

```bash
# 1. 安装依赖
npm install

# 2. 类型检查 + 构建单文件 UI (dist/ui/index.html) 与 MCP Server (dist/server/index.mjs)
npm run typecheck
npm run build

# 3. 安装/更新到 Antigravity 插件目录 (~/.gemini/config/plugins/wechat-studio)
npm run install:plugin
```

更新安装后，在 Antigravity 的 **MCP Servers** 设置中重启 `wechat-studio_wechat-studio`（或调用 Language Server 的 `RefreshMcpServers` 接口）即可生效。

### 目录结构

```text
agv-wechat-studio/
├── server/                 # MCP Server、本地存储、内联 CSS 编译器、微信 API 客户端
├── web/                    # Vite + React 单文件 MCP App 前端工作台
│   └── src/components/     # 3 步新手引导弹窗 (OnboardingModal) 与使用教程 (GuideModal)
├── plugin/                 # Antigravity 插件清单 (plugin.json / mcp_config.json / SKILL.md / logo)
├── scripts/                # 本地打包安装脚本 (install-plugin.mjs)
└── dist/                   # 构建产物（单文件 UI + 独立 ESM Server Bundle）
```
