# Repository Rules (`agv-media-studio`)

## 版本控制与提交推送规范（必读）

1. **单一版本源（Single Source of Truth）**
   - 统一以根目录 `package.json` 的 3 位语义化版本号（`MAJOR.MINOR.PATCH`）为准。
   - 运行 `npm run build` 或 `npm run install:plugin` 时会自动执行 `scripts/sync-version.mjs`，将版本号同步写入 `plugin/plugin.json`；`server/index.ts` 与前端工作台在运行时读取同一版本号。
   - **禁止**只改 `plugin/plugin.json` 而忘记更新 `package.json`。

2. **每次改动提交与推送前的必做流程**
   - **同步文档**：检查 [README.md](README.md) 与 GitHub Pages 展示页 [docs/index.html](docs/index.html)，确保新功能、工具列表、发布流程或安装命令与代码保持一致。
   - **询问三位版本号**：在执行 `git commit && git push` 之前，**必须先询问用户是否升级 3 位版本号**（并根据改动性质给出建议：`PATCH` 修复/微调、`MINOR` 新增向后兼容特性、`MAJOR` 重大重构或破坏性变更，或保持当前版本不变）。
   - **构建与本地插件刷新**：确认版本号后依次执行：
     1. `npm run typecheck && npm run build`
     2. `npm run install:plugin`
     3. 重启 `wechat-studio_wechat-studio` MCP 服务（或提醒用户重启）
     4. `git add -A && git commit && git push`
