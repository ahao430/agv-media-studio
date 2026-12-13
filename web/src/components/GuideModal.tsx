import React, { useState } from 'react';
import { BookOpen, HelpCircle, Palette, Rocket, Settings, X } from 'lucide-react';

interface GuideModalProps {
  dataDir: string;
  onClose: () => void;
  onRestartOnboarding: () => void;
}

type GuideTab = 'quickstart' | 'accounts' | 'anime' | 'faq';

export function GuideModal({ dataDir, onClose, onRestartOnboarding }: GuideModalProps) {
  const [tab, setTab] = useState<GuideTab>('quickstart');

  return (
    <div className="ws-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ws-modal ws-modal-lg">
        <div className="ws-modal-header">
          <div className="ws-row">
            <BookOpen size={17} color="var(--ws-brand)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>WeChat Studio 使用教程与避坑手册</div>
              <div className="ws-muted" style={{ fontSize: 11.5 }}>
                从 0 到 1 掌握 AI 动漫图文创作、排版预览与微信公众号发布
              </div>
            </div>
          </div>
          <button className="ws-icon-btn" onClick={onClose} title="关闭教程">
            <X size={16} />
          </button>
        </div>

        <div className="ws-stepper">
          <button className={`ws-step-pill ${tab === 'quickstart' ? 'active' : ''}`} onClick={() => setTab('quickstart')}>
            <Rocket size={12} /> 3 分钟上手
          </button>
          <button className={`ws-step-pill ${tab === 'accounts' ? 'active' : ''}`} onClick={() => setTab('accounts')}>
            <Settings size={12} /> 公众号配置指南
          </button>
          <button className={`ws-step-pill ${tab === 'anime' ? 'active' : ''}`} onClick={() => setTab('anime')}>
            <Palette size={12} /> 动漫一致性技巧
          </button>
          <button className={`ws-step-pill ${tab === 'faq' ? 'active' : ''}`} onClick={() => setTab('faq')}>
            <HelpCircle size={12} /> 常见问题 FAQ
          </button>
        </div>

        <div className="ws-modal-body ws-guide-prose">
          {tab === 'quickstart' && (
            <>
              <h4>第一步：确认打开位置</h4>
              <p>
                建议从 Antigravity 右侧辅助面板的 <code>+ → WeChat Studio</code> 打开（可点击面板右上角最大化为全屏工作台）。顶部显示绿色 <strong>「AI 直连就绪」</strong> 即表示可以一键唤起 Antigravity 写文章和画动漫图。
              </p>

              <h4>第二步：一键生成文章 + 动漫插画</h4>
              <ol>
                <li>在左侧「AI 一键创作」输入你的选题（如：用治愈动漫讲清楚某个技术或生活主题）。</li>
                <li>选择喜欢的 <strong>动漫风格模板</strong>（如日系治愈漫、赛博霓虹、四格轻漫）与 <strong>主角设定卡</strong>。</li>
                <li>勾选「使用独立后台会话生成」（推荐，不占用主对话上下文），点击紫色按钮 <strong>「一键 AI 生成文章 + 动漫插画」</strong>。</li>
                <li>等待后台生成完成后，点击顶部「刷新」或等面板自动刷新，中间手机模拟器即呈现带内联样式和动漫配图的成稿。</li>
              </ol>

              <h4>第三步：微调、换肤与发布</h4>
              <ul>
                <li><strong>换排版皮肤</strong>：在手机模拟器上方一键切换 5 套微信主题（动漫珊瑚粉、微信翡翠绿、极客科技蓝等）。</li>
                <li><strong>单张重绘</strong>：觉得某张动漫图不够满意？在右侧槽位卡片点 <strong>「AI 重绘此图」</strong>，只重画这一张，不浪费额度。</li>
                <li><strong>发布到公众号</strong>：点底部「复制微信富文本」（免配置直接粘贴）、「推送微信草稿箱」（API 直连，个人实名号与已认证号均支持）或「浏览器桥接填入」（免配白名单）。</li>
              </ul>
            </>
          )}

          {tab === 'accounts' && (
            <>
              <h4>方式 A：免配置（最推荐新手 / 个人号）</h4>
              <p>
                无需任何配置。生成并预览满意后，点击手机下方的 <strong>「复制微信富文本」</strong>，打开微信公众号后台新建图文，在正文区按 <code>Cmd+V</code> / <code>Ctrl+V</code> 即可原样粘贴全部内联样式，同时本地会自动导出 <code>article.html</code>、<code>article.md</code> 和高清原图。
              </p>

              <h4>方式 B：API 直连（已认证号 / 已实名个人号写草稿箱）</h4>
              <ol>
                <li>登录微信公众平台（<code>mp.weixin.qq.com</code>）→「账号设置」可查看 <strong>开发者ID (AppID)</strong>；再前往 <strong>微信开发者平台（<code>developers.weixin.qq.com/platform/</code>）→ 基础信息 → 开发密钥</strong> 启用并复制 <strong>开发者密码 (AppSecret)</strong>（2025 年 12 月起开发接口管理已迁移至此）。</li>
                <li>切到本工作台 <strong>「账号与发布」→「+ 添加公众号」</strong>，选择 <code>API 直连</code>，填入 AppID 与 AppSecret 保存；家庭动态宽带用户还可选填自建的固定 IP HTTPS 中转地址与 <code>X-Proxy-Token</code>。</li>
                <li>点击 <strong>「测试连通 / 查白名单 IP」</strong>：如果提示 <code>[40164] invalid ip xxx.xxx.xxx.xxx</code>，把提示里的 IP 复制到微信开发者平台「基础信息 → 开发密钥 → API IP 白名单」保存即可。</li>
                <li>配置好后，点击「推送微信草稿箱」会自动把所有正文图传到微信素材库（替换外链为 <code>mmbiz.qpic.cn</code>）并上传封面图，安全停留在微信草稿箱等待你最终确认（个人未认证号可在公众号后台手动点发表，已认证号支持 API 一键发布）。</li>
              </ol>

              <h4>方式 C：浏览器桥接（免配密钥与白名单）</h4>
              <p>
                如果不想配置 AppSecret 或 IP 白名单（或账号暂未开通草稿箱 API 权限），点击底部 <strong>「浏览器桥接填入」</strong>，工作台会直接派发 Antigravity 内置浏览器打开公众号后台；你扫码登录一次后，Agent 会自动填入标题、作者、摘要、正文与封面并保存为草稿。
              </p>
            </>
          )}

          {tab === 'anime' && (
            <>
              <h4>如何保证同一篇文章里的动漫主角不“变脸”？</h4>
              <ul>
                <li>
                  <strong>锁定主角外貌锚点</strong>：在「动漫资产 → 角色设定卡」里，把主角的发色、发型、瞳色、标志性服饰写清楚（推荐英文短语，生图模型遵循度最高）。
                </li>
                <li>
                  <strong>统一画风前缀</strong>：在「风格模板」中固定画风词（如 <code>Makoto Shinkai inspired lighting, clean crisp lineart</code>）与负向词（如 <code>no text, no watermark</code>），避免图中出现乱码文字。
                </li>
                <li>
                  <strong>精准插图槽位语法</strong>：Markdown 正文中单独一行写 <code>[[IMAGE_1: 画面简短图注]]</code>、<code>[[IMAGE_2: ...]]</code>，系统会自动把它编译成带圆角阴影和图注的微信图片块。
                </li>
                <li>
                  <strong>局部单图重绘</strong>：不要因为一张图不好看就重跑整篇！直接在右侧找到对应槽位点击「AI 重绘此图」，或点「本地替换」直接传你自己挑好的图片。
                </li>
              </ul>
            </>
          )}

          {tab === 'faq' && (
            <>
              <h4>Q1：为什么左侧栏全屏打开时，提示不能一键唤起 AI？</h4>
              <p>
                这是 Antigravity 平台的安全机制：左侧栏全局视图（<code>global</code>）没有绑定具体会话，因此没有 <code>sendMessage</code> 权限；而右侧辅助面板（<code>aux_pane</code>）绑定了会话，支持一键唤起模型并启动后台隔离会话。你可以把右侧面板点最大化按钮，同样是全屏体验。
              </p>

              <h4>Q2：我的 AppSecret 和文章数据存在哪里？会上传吗？</h4>
              <p>
                所有数据仅保存在你本机的插件数据目录：<code>{dataDir}</code>（包含 <code>studio-db.json</code>、<code>media/</code> 原图和 <code>exports/</code> 导出包）。调用微信 API 时默认直连官方域名 <code>api.weixin.qq.com</code>；若你因动态 IP 需要，也可按需配置<strong>个人自建</strong>的固定 IP HTTPS 中转代理，绝不经过第三方公共中转服务器。
              </p>

              <h4>Q3：推送微信草稿箱后会自动群发给粉丝吗？</h4>
              <p>
                <strong>不会。</strong>「推送微信草稿箱」只会安全写入公众号后台草稿箱，绝不会误发；只有你人工检查确认后，再点击「提交发布」或去公众号后台群发才会正式发出。
              </p>
            </>
          )}
        </div>

        <div className="ws-modal-footer">
          <button
            className="ws-btn"
            onClick={() => {
              onClose();
              onRestartOnboarding();
            }}
          >
            重新打开 3 步新手引导
          </button>
          <button className="ws-btn ws-btn-primary" onClick={onClose}>
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
}
