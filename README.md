# WeChat Studio — Antigravity 微信公众号 AI 动漫创作工作台

**WeChat Studio** 是一个遵循 **MCP Apps (SEP-1865)** 规范的 Google Antigravity 原生插件工作台。它专为微信公众号创作者设计，实现了 **「0 Token 本地管理 + 合规直调 Antigravity 模型与内置生图 + 微信内联 CSS 实时预览 + 三层无缝发布接入」** 的完整闭环。

---

## 核心特性

1. **合规直调 Antigravity 模型，零反代风险**
   - 通过 Antigravity 官方 MCP App 接口（`app.sendMessage`）派发任务，默认使用**独立后台会话**（`target: "new"`），不污染主对话上下文。
   - 文本创作由 Antigravity 主模型完成，动漫封面与插图由内置 `image-generator` 并行生成。
2. **极度省 Token（日常操作 0 Token 消耗）**
   - 仅向模型暴露 4 个极简工具（`open_wechat_studio`、`get_studio_context`、`save_generated_article`、`attach_article_image`）。
   - 文章管理、Markdown 编辑、微信内联 CSS 编译、手机端实时预览、动漫资产库、账号配置、微信素材上传与草稿箱推送等 16 个工具全部标记为 `visibility: ["app"]`，**模型不可见、0 Token 开销**。
3. **动漫角色与画风一致性工程**
   - 内置 **4 套风格模板**（日系治愈动漫、赛博霓虹线条、杂志扁平插画、轻漫分镜四格）与 **2 张主角设定卡**（柚子、小银），支持自由增删改。
   - 正文使用 `[[IMAGE_1: 图注]]` 槽位精准对齐插图，支持对任意单张图点击 **「AI 重绘此图」** 或 **「本地替换」**。
4. **高保真手机端微信预览 + 5 套内联 CSS 皮肤**
   - 自动将 Markdown 编译为微信兼容的 Inline CSS HTML（兼容微信剥离 `<style>` 的限制），所见即所得，实时显示字数与预计阅读时长。
5. **三层渐进式接入，覆盖全部公众号类型**
   - **免配置立即可用**：一键复制微信合规富文本（去公众号后台直接 `Cmd+V` 粘贴），同时本地导出 `article.html` / `article.md` / `images/`。
   - **API 直连全自动（已认证订阅号/服务号）**：多账号 `AppID/AppSecret` 管理、自动刷新 `access_token`、`40164` 自动提取出口白名单 IP、自动上传图片至微信素材库并换链、一键推送草稿箱（`draft/add` / `draft/update`）与提交发布（`freepublish/submit`）。
   - **浏览器桥接（个人未认证号）**：一键唤起 Antigravity 内置浏览器打开 `mp.weixin.qq.com`，扫码后自动填入标题、正文、封面并保存为草稿。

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

## 公众号 API 直连配置指南（已认证号）

1. 登录 [微信公众平台](https://mp.weixin.qq.com/) → **设置与开发 → 基本配置**。
2. 复制 **AppID** 与 **AppSecret**。
3. 在 WeChat Studio 切换到 **「账号与发布」→「+ 添加公众号」**，接入方式选择 `API 直连`，填入后保存。
4. 点击 **「测试连通 / 查白名单 IP」**：
   - 若提示 `微信 IP 白名单拦截 [40164]（当前出口 IP：x.x.x.x）`，将该 IP 添加到公众平台「基本配置 → IP白名单」即可。
5. **安全机制**：点击「推送微信草稿箱」只会写入草稿箱，绝不会自动群发；确认无误后再点「提交发布」或前往公众号后台群发。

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
