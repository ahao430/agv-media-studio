import React, { useState } from 'react';
import { BookOpen, Copy, HelpCircle, Palette, RefreshCw, Rocket, Settings, X } from 'lucide-react';

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  repoUrl: string;
  updateCommand: string;
  message: string;
}

interface GuideModalProps {
  version: string;
  dataDir: string;
  onClose: () => void;
  onRestartOnboarding: () => void;
  onCheckUpdate: () => Promise<UpdateCheckResult>;
  onCopyText: (text: string, notice: string) => Promise<void>;
}

type GuideTab = 'quickstart' | 'accounts' | 'anime' | 'faq';

export function GuideModal({
  version,
  dataDir,
  onClose,
  onRestartOnboarding,
  onCheckUpdate,
  onCopyText,
}: GuideModalProps) {
  const [tab, setTab] = useState<GuideTab>('quickstart');
  const [checking, setChecking] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  const handleCheck = async () => {
    setChecking(true);
    try {
      const res = await onCheckUpdate();
      setUpdateInfo(res);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="ws-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ws-modal ws-modal-lg">
        <div className="ws-modal-header">
          <div className="ws-row">
            <BookOpen size={17} color="var(--ws-brand)" />
            <div>
              <div className="ws-row" style={{ gap: 7 }}>
                <span style={{ fontWeight: 700, fontSize: 14.5 }}>Media Studio 使用教程与版本信息</span>
                <span className="ws-pill ok">v{version}</span>
              </div>
              <div className="ws-muted" style={{ fontSize: 11.5 }}>
                从 0 到 1 掌握 AI 图文、四格漫画、小说与小红书创作、排版预览及发布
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
            <Settings size={12} /> 公众号与小红书
          </button>
          <button className={`ws-step-pill ${tab === 'anime' ? 'active' : ''}`} onClick={() => setTab('anime')}>
            <Palette size={12} /> 漫画与角色卡
          </button>
          <button className={`ws-step-pill ${tab === 'faq' ? 'active' : ''}`} onClick={() => setTab('faq')}>
            <HelpCircle size={12} /> 版本与 FAQ
          </button>
        </div>

        <div className="ws-modal-body ws-guide-prose">
          {tab === 'quickstart' && (
            <>
              <h4>第一步：确认打开位置</h4>
              <p>
                建议从 Antigravity 右侧辅助面板的 <code>+ → Media Studio</code> 打开（可点击面板右上角最大化为全屏工作台）。顶部显示绿色 <strong>「AI 直连」</strong> 即表示可直接调用左侧当前会话写作与画图。
              </p>

              <h4>第二步：一键生成作品 + 动漫插画 / 四格漫</h4>
              <ol>
                <li>选择创作类型（公众号图文、多格漫画、小说创作、小红书笔记、短视频脚本、纯文字长文）及自带参考图的预设模板。</li>
                <li>输入选题或剧情梗概，在卡片选择器里挑选 <strong>主角设定卡</strong>（内置 14 位真实 AI 立绘角色与萌宠，也支持自己上传参考图）。</li>
                <li>默认直接复用 <strong>左侧当前会话</strong> 生成（方便随时追问微调）；需要隔离开上下文时再勾选「改为独立后台新会话生成」。</li>
                <li>点击 <strong>「一键 AI 生成」</strong>，生成完成后中间/右侧预览区自动呈现专属排版效果。</li>
              </ol>

              <h4>第三步：预览、局部重绘与发布</h4>
              <ul>
                <li><strong>专属预览视图</strong>：公众号/小红书 3:4 手机框、小说书卷阅读器、漫画专属「条漫竖读 / 四格网格」切换。</li>
                <li><strong>单格 / 单图重绘</strong>：觉得某张图不满意，切到「配图」标签点 <strong>「AI 重绘」</strong>，只重画那一张，省额度。</li>
                <li><strong>安全发布</strong>：公众号支持「复制微信富文本」、「推送微信草稿箱」与「打开草稿箱发布」（浏览器引导扫码发表）；小红书支持「复制正文+标签」与「浏览器桥接存草稿」。</li>
              </ul>
            </>
          )}

          {tab === 'accounts' && (
            <>
              <h4>方式 A：免配置（最推荐新手 / 零门槛）</h4>
              <p>
                无需任何配置。生成并预览满意后，点击 <strong>「复制微信富文本」</strong>，去微信公众号后台粘贴即可保留全部内联样式；小红书可点 <strong>「复制小红书正文+标签」</strong> 并在本地导出目录获取配图。
              </p>

              <h4>方式 B：微信公众号 API 直连 + 草稿箱引导发布</h4>
              <ol>
                <li>在工作台「发布渠道」点 <strong>「极简接入向导」</strong> 或 <strong>「一键微信扫码配置」</strong>，快速读取 AppID；再前往 <strong>微信开发者平台（<code>developers.weixin.qq.com/platform/</code>）→ 基础信息 → 开发密钥</strong> 获取 AppSecret（2025-12-01 起开发接口已迁移至此）。</li>
                <li>填写保存后点 <strong>「测试连通 / 查白名单 IP」</strong>：若遇 <code>[40164]</code>，把提示里的出口 IP 填进白名单（家庭动态宽带可选填自建固定 IP HTTPS 中转代理）。</li>
                <li>点击 <strong>「推送微信草稿箱」</strong> 会自动上传图文素材至 <code>mmbiz.qpic.cn</code> 并写入草稿箱；随后点击 <strong>「打开草稿箱发布」</strong>，浏览器会自动打开 <code>mp.weixin.qq.com</code> 进入草稿箱引导你核对并扫码发表。</li>
              </ol>

              <h4>方式 C：浏览器桥接（免密钥 / 小红书 & 公众号通用）</h4>
              <p>
                无需 API 密钥与白名单：点击 <strong>「浏览器桥接」</strong> 即可由内置浏览器打开公众号后台或小红书创作者中心（<code>creator.xiaohongshu.com</code>），扫码后自动填入标题、正文、标签与配图并存草稿。
              </p>
            </>
          )}

          {tab === 'anime' && (
            <>
              <h4>四格漫画 & 角色一致性的正确打开方式</h4>
              <ul>
                <li>
                  <strong>14 位真实 AI 立绘角色卡</strong>：内置柚子、小银、青禾、阿墨、诺瓦、小桔、林渊、苏砚、像素，以及橘猫、团子、奶牛猫、柴犬、哈士奇等萌宠卡，选中后下方即时展示立绘与外貌锚点，也支持随时点 <strong>「AI 生成/重绘立绘」</strong> 或上传自定义参考图。
                </li>
                <li>
                  <strong>漫画专属分镜排版</strong>：选中「多格漫画」类型后，工作台会用 <code>## 第1格｜起</code> ～ <code>## 第4格｜合</code> 生成无气泡原画 + 独立旁白/左右气泡/拟声词卡片，支持顶部切换 <strong>「条漫竖读」</strong> 与 <strong>「四格网格」</strong>，且预览区支持独立纵向滚动。
                </li>
                <li>
                  <strong>局部单图重绘</strong>：不要因为某一格不满意就重跑全篇，在「配图」标签页对单个槽位点「AI 重绘」或「本地替换」即可。
                </li>
              </ul>
            </>
          )}

          {tab === 'faq' && (
            <>
              <div className="ws-card" style={{ marginBottom: 14 }}>
                <div className="ws-between">
                  <div>
                    <strong>插件版本与更新检测（当前 v{version}）</strong>
                    <div className="ws-muted" style={{ fontSize: 11.5 }}>
                      本地插件默认不后台自动联网，可随时点右侧按钮检查 GitHub 最新版本（0 Token）。
                    </div>
                  </div>
                  <button className="ws-btn ws-btn-primary ws-btn-sm" disabled={checking} onClick={() => void handleCheck()}>
                    <RefreshCw size={12} /> {checking ? '检查中...' : '检查新版本'}
                  </button>
                </div>
                {updateInfo && (
                  <div
                    className={`ws-pill ${updateInfo.hasUpdate ? 'warn' : 'ok'}`}
                    style={{ padding: '7px 10px', borderRadius: 8, whiteSpace: 'normal', display: 'flex', justifyContent: 'space-between', gap: 8 }}
                  >
                    <span>{updateInfo.message}</span>
                    {updateInfo.hasUpdate && (
                      <button
                        className="ws-btn ws-btn-sm"
                        onClick={() => void onCopyText(updateInfo.updateCommand, '已复制更新命令，在源码目录终端执行即可！')}
                      >
                        <Copy size={11} /> 复制更新命令
                      </button>
                    )}
                  </div>
                )}
              </div>

              <h4>Q1：为什么左侧全局视图打开时，不能直接用左侧当前对话生成？</h4>
              <p>
                左侧全局视图（<code>global</code>）未绑定具体对话，没有 <code>sendMessage</code> 上下文；而从任意对话右侧辅助面板 <strong>「+ → Media Studio」</strong> 打开即可直连当前左侧对话（点右上角最大化同样全屏）。
              </p>

              <h4>Q2：我的 AppSecret 和作品数据存在哪里？会上传吗？</h4>
              <p>
                所有数据仅保存在你本机数据目录：<code>{dataDir}</code>（含 <code>studio-db.json</code>、<code>media/</code> 与 <code>exports/</code>）。微信 API 默认直连官方 <code>api.weixin.qq.com</code>，或走你本人配置的固定 IP HTTPS 中转代理。
              </p>

              <h4>Q3：为什么个人公众号不能跳过浏览器直接 API 群发？</h4>
              <p>
                微信官方规定仅已认证账号拥有 <code>freepublish/submit</code> 全自动群发 API 权限；个人实名号具备完整草稿箱与永久素材权限，因此点击 <strong>「打开草稿箱发布」</strong> 会自动打开浏览器进入草稿箱引导你扫码确认发表。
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
