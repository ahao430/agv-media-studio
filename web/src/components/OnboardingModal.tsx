import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Globe,
  Send,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import type { AccountMode } from '../types';

interface OnboardingModalProps {
  canMessage: boolean;
  onClose: () => void;
  onComplete: (options: {
    preferredMode: AccountMode;
    quickAccount?: { name: string; mode: AccountMode; appId?: string; appSecret?: string };
    starterTopic?: string;
  }) => Promise<void>;
}

const STARTER_TOPICS = [
  {
    tag: 'AI 效率 · 日系治愈漫',
    title: '为什么越来越多开发者开始用 AI 工作台写公众号？3 分钟看懂零折腾工作流',
  },
  {
    tag: '职场科普 · 轻漫四格',
    title: '开会 2 小时结论 0 条？用 4 张动漫分镜讲透高效沟通的 3 个黄金法则',
  },
  {
    tag: '科技趋势 · 赛博霓虹',
    title: '2026 个人超级个体指南：一个人 + 一套 AI 动漫工作台如何做到稳定日更',
  },
];

export function OnboardingModal({ canMessage, onClose, onComplete }: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mode, setMode] = useState<AccountMode>('manual');
  const [accName, setAccName] = useState('');
  const [appId, setAppId] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(STARTER_TOPICS[0].title);
  const [submitting, setSubmitting] = useState(false);

  const finish = async (withTopic: boolean) => {
    setSubmitting(true);
    try {
      const quickAccount =
        mode !== 'manual' && accName.trim()
          ? {
              name: accName.trim(),
              mode,
              appId: mode === 'direct_api' ? appId.trim() : undefined,
              appSecret: mode === 'direct_api' ? appSecret.trim() : undefined,
            }
          : undefined;
      await onComplete({
        preferredMode: mode,
        quickAccount,
        starterTopic: withTopic ? selectedTopic : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ws-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ws-modal ws-modal-lg">
        <div className="ws-modal-header">
          <div className="ws-row">
            <span className="ws-brand-dot">W</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>欢迎使用 WeChat Studio 新手引导</div>
              <div className="ws-muted" style={{ fontSize: 11.5 }}>
                3 步快速上手 · 直调 Antigravity 模型与生图 · 本地管理 0 Token 消耗
              </div>
            </div>
          </div>
          <button className="ws-icon-btn" onClick={onClose} title="跳过引导">
            <X size={16} />
          </button>
        </div>

        {/* Stepper */}
        <div className="ws-stepper">
          {[
            { n: 1 as const, label: '1. 选择接入方式' },
            { n: 2 as const, label: '2. 了解 0 Token 工作流' },
            { n: 3 as const, label: '3. 选个灵感立刻试跑' },
          ].map((item) => (
            <button
              key={item.n}
              className={`ws-step-pill ${step === item.n ? 'active' : step > item.n ? 'done' : ''}`}
              onClick={() => setStep(item.n)}
            >
              {step > item.n && <CheckCircle2 size={12} />}
              {item.label}
            </button>
          ))}
        </div>

        <div className="ws-modal-body">
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="ws-muted">
                先选一种最适合你的公众号接入方式（随时可以在「账号与发布」中切换或添加多个账号）：
              </div>

              <div className="ws-mode-grid">
                <button
                  className={`ws-mode-card ${mode === 'manual' ? 'active' : ''}`}
                  onClick={() => setMode('manual')}
                >
                  <div className="ws-between">
                    <span className="ws-mode-icon green">
                      <Copy size={16} />
                    </span>
                    <span className="ws-pill ok">最简单 · 推荐体验</span>
                  </div>
                  <strong>免配置立即开始</strong>
                  <p>
                    无需 AppID，无需认证。写完后点「复制微信富文本」直接去公众号后台 Cmd+V，样式 100% 保留。
                  </p>
                </button>

                <button
                  className={`ws-mode-card ${mode === 'direct_api' ? 'active' : ''}`}
                  onClick={() => setMode('direct_api')}
                >
                  <div className="ws-between">
                    <span className="ws-mode-icon blue">
                      <Send size={16} />
                    </span>
                    <span className="ws-pill">已认证号 · 全自动</span>
                  </div>
                  <strong>API 直连推送草稿箱</strong>
                  <p>
                    填入 AppID / AppSecret，一键自动上传封面与动漫插图到微信素材库，直接推送草稿箱与发布。
                  </p>
                </button>

                <button
                  className={`ws-mode-card ${mode === 'browser_bridge' ? 'active' : ''}`}
                  onClick={() => setMode('browser_bridge')}
                >
                  <div className="ws-between">
                    <span className="ws-mode-icon purple">
                      <Globe size={16} />
                    </span>
                    <span className="ws-pill">个人未认证号</span>
                  </div>
                  <strong>浏览器桥接自动填入</strong>
                  <p>
                    无需 API 权限或 IP 白名单。一键唤起 Antigravity 内置浏览器，扫码后自动填好标题、正文和封面。
                  </p>
                </button>
              </div>

              {mode !== 'manual' && (
                <div className="ws-callout">
                  <div style={{ fontWeight: 700, marginBottom: 8 }}>
                    快速登记你的公众号（可选，也可以跳过稍后在「账号与发布」配置）
                  </div>
                  <div className="ws-row">
                    <input
                      className="ws-input"
                      style={{ flex: 1 }}
                      placeholder="公众号名称（例如：柚子的 AI 漫记）"
                      value={accName}
                      onChange={(e) => setAccName(e.target.value)}
                    />
                    {mode === 'direct_api' && (
                      <>
                        <input
                          className="ws-input"
                          style={{ flex: 1 }}
                          placeholder="AppID (wx...)"
                          value={appId}
                          onChange={(e) => setAppId(e.target.value)}
                        />
                        <input
                          className="ws-input"
                          style={{ flex: 1 }}
                          type="password"
                          placeholder="AppSecret"
                          value={appSecret}
                          onChange={(e) => setAppSecret(e.target.value)}
                        />
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="ws-flow-grid">
                <div className="ws-flow-card">
                  <div className="ws-flow-badge green">0 Token 本地运行</div>
                  <strong>日常管理、排版与预览</strong>
                  <p>
                    文章列表、Markdown 编辑、5 套微信主题切换、手机模拟器预览、账号配置与微信草稿箱推送全部走本地 MCP 工具，模型完全不可见，不消耗任何 Token。
                  </p>
                </div>
                <div className="ws-flow-card">
                  <div className="ws-flow-badge purple">按需直调 Antigravity</div>
                  <strong>一键创作与单图重绘</strong>
                  <p>
                    点击「一键 AI 生成」或「AI 重绘此图」时，工作台通过官方 MCP App 接口派发独立后台会话：模型写图文 + 内置生图画动漫插画 + 自动回填工作台。
                  </p>
                </div>
                <div className="ws-flow-card">
                  <div className="ws-flow-badge amber">画风一致性秘诀</div>
                  <strong>风格模板 + 角色设定卡</strong>
                  <p>
                    在「动漫资产」中维护主角外貌锚点（发型、瞳色、服装）和画风提示词，每次生成都会自动拼接，保证整篇甚至连载系列画风统一。
                  </p>
                </div>
              </div>

              <div className={`ws-callout ${canMessage ? 'ok' : 'warn'}`}>
                <Zap size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  {canMessage ? (
                    <>
                      <strong>当前面板已具备 AI 直连能力！</strong> 你现在正处于右侧辅助面板（aux_pane），可以直接点击按钮一键触发 Antigravity 生成文章与动漫插画。
                    </>
                  ) : (
                    <>
                      <strong>提示：当前为左侧全屏管理视图（global）。</strong> 可以自由管理文章、排版预览和推送微信；如需点击按钮一键唤起 AI 写作/生图，请从右侧面板点击 <code>+ → WeChat Studio</code> 打开。
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="ws-muted">
                选一个示例选题自动填入左侧创作台（或者直接进入工作台输入你自己的选题）：
              </div>
              {STARTER_TOPICS.map((item) => (
                <button
                  key={item.title}
                  className={`ws-topic-option ${selectedTopic === item.title ? 'active' : ''}`}
                  onClick={() => setSelectedTopic(item.title)}
                >
                  <span className="ws-pill">{item.tag}</span>
                  <span style={{ fontWeight: 600, textAlign: 'left' }}>{item.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ws-modal-footer">
          <button className="ws-btn" onClick={() => void finish(false)} disabled={submitting}>
            跳过引导，直接进入
          </button>
          <div className="ws-row">
            {step > 1 && (
              <button className="ws-btn" onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}>
                <ArrowLeft size={13} /> 上一步
              </button>
            )}
            {step < 3 ? (
              <button
                className="ws-btn ws-btn-primary"
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              >
                下一步 <ArrowRight size={13} />
              </button>
            ) : (
              <button
                className="ws-btn ws-btn-ai"
                disabled={submitting}
                onClick={() => void finish(true)}
              >
                <Sparkles size={13} /> 填入该选题并开始创作
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
