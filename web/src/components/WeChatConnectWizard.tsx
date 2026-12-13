import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type { BootstrapPayload, ClientAccount } from '../types';

type WizardStep =
  | 'q1_has_account'
  | 'register_guide'
  | 'q2_account_type'
  | 'path_a_qr'
  | 'path_b_api'
  | 'path_c_bridge'
  | 'aha_moment';

interface WeChatConnectWizardProps {
  callTool: <T = Record<string, unknown>>(name: string, args?: Record<string, unknown>) => Promise<T>;
  openExternalUrl: (url: string, label?: string) => Promise<void>;
  onCopyText: (text: string, notice: string) => Promise<void>;
  onDispatchAi: (prompt: string, successNotice: string, title?: string) => Promise<void>;
  onBootstrapUpdate: (boot: BootstrapPayload) => void;
  onToast: (text: string, isError?: boolean) => void;
  onClose: () => void;
}

const LINKS = {
  register: 'https://mp.weixin.qq.com/cgi-bin/registermidpage?action=index&lang=zh_CN',
  portal: 'https://mp.weixin.qq.com/',
  devPlatform: 'https://developers.weixin.qq.com/platform/',
  tokenDoc: 'https://developers.weixin.qq.com/doc/offiaccount/Basic_Information/Get_access_token.html',
};

export function WeChatConnectWizard({
  callTool,
  openExternalUrl,
  onCopyText,
  onDispatchAi,
  onBootstrapUpdate,
  onToast,
  onClose,
}: WeChatConnectWizardProps) {
  const [step, setStep] = useState<WizardStep>('q1_has_account');
  const [niche, setNiche] = useState('AI 效率与治愈系动漫科普');

  // Path B (API Direct) state
  const [accName, setAccName] = useState('');
  const [appId, setAppId] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [publicIp, setPublicIp] = useState<string | null>(null);
  const [ipLoading, setIpLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{
    ok: boolean;
    errcode?: number;
    detectedIp?: string;
    message: string;
  } | null>(null);

  // Path C (Browser Bridge) state
  const [bridgeName, setBridgeName] = useState('');

  // Bound account for Aha Moment
  const [boundAccount, setBoundAccount] = useState<ClientAccount | null>(null);

  const fetchPublicIp = async () => {
    setIpLoading(true);
    try {
      const res = await callTool<{ ip?: string; error?: string }>('app_get_public_ip');
      if (res.ip) setPublicIp(res.ip);
    } catch {
      // ignore
    } finally {
      setIpLoading(false);
    }
  };

  useEffect(() => {
    if (step === 'path_b_api' && !publicIp) {
      void fetchPublicIp();
    }
  }, [step, publicIp]);

  const handleAiNameSuggestions = async () => {
    const prompt = [
      `我正在注册一个新的微信公众号，领域/定位是：「${niche || 'AI 与动漫内容创作'}」。`,
      `请帮我起 5 个好记、有传播力且不易重名的微信公众号名称，并为每个名称配一段 40 字以内的公众号简介（功能介绍），直接用清晰列表回复我。`,
    ].join('\n');
    await onDispatchAi(prompt, '已让 Antigravity 帮你构思 5 个公众号名称与简介！', '公众号起名助手');
  };

  const handleTestAndBindApi = async () => {
    const cleanName = accName.trim() || '我的认证公众号';
    const cleanAppId = appId.trim();
    const cleanSecret = appSecret.trim();
    if (!cleanAppId || !cleanSecret) {
      onToast('请先填写 AppID 和 AppSecret', true);
      return;
    }
    setTesting(true);
    setTestFeedback(null);
    try {
      const saved = await callTool<{ account: ClientAccount; bootstrap: BootstrapPayload }>(
        'app_save_account',
        {
          name: cleanName,
          platform: 'wechat',
          mode: 'direct_api',
          appId: cleanAppId,
          appSecret: cleanSecret,
          authorDefault: cleanName,
          verified: true,
        },
      );
      onBootstrapUpdate(saved.bootstrap);

      const test = await callTool<{
        ok: boolean;
        errcode?: number;
        detectedIp?: string;
        message: string;
        bootstrap: BootstrapPayload;
      }>('app_test_account', { accountId: saved.account.id });

      if (test.bootstrap) onBootstrapUpdate(test.bootstrap);
      if (test.detectedIp) setPublicIp(test.detectedIp);
      setTestFeedback({
        ok: test.ok,
        errcode: test.errcode,
        detectedIp: test.detectedIp,
        message: test.message,
      });

      if (test.ok) {
        setBoundAccount(saved.account);
        setStep('aha_moment');
      }
    } catch (err) {
      setTestFeedback({
        ok: false,
        message: err instanceof Error ? err.message : '连接测试失败',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSwitchToBridgeFrom48001 = async () => {
    const name = accName.trim() || '我的个人订阅号';
    const saved = await callTool<{ account: ClientAccount; bootstrap: BootstrapPayload }>(
      'app_save_account',
      {
        name,
        platform: 'wechat',
        mode: 'browser_bridge',
        appId: appId.trim() || undefined,
        authorDefault: name,
        verified: false,
        notes: '个人未认证订阅号，已自动切换为浏览器桥接模式。',
      },
    );
    onBootstrapUpdate(saved.bootstrap);
    setBoundAccount(saved.account);
    setStep('aha_moment');
  };

  const handleBindBrowserBridge = async () => {
    const name = bridgeName.trim() || '我的个人订阅号';
    const saved = await callTool<{ account: ClientAccount; bootstrap: BootstrapPayload }>(
      'app_save_account',
      {
        name,
        platform: 'wechat',
        mode: 'browser_bridge',
        authorDefault: name,
        verified: false,
        notes: '个人未认证号，通过浏览器桥接一键填入公众号后台编辑器。',
      },
    );
    onBootstrapUpdate(saved.bootstrap);
    setBoundAccount(saved.account);

    const prompt = [
      `请调用 browser 子智能体打开 https://mp.weixin.qq.com/ 帮我完成微信公众号「${name}」的浏览器会话登录：`,
      `1. 打开登录页后暂停等我手机扫码；`,
      `2. 确认进入公众号后台主页后告诉我「已连接浏览器会话」，之后即可直接一键写入图文草稿。`,
    ].join('\n');
    await onDispatchAi(prompt, '已打开微信公众平台，请扫码登录以建立浏览器会话！', '连接微信浏览器会话');
    setStep('aha_moment');
  };

  const handleQrAutoBind = async () => {
    const prompt = [
      `请帮我执行 Media Studio 的「微信扫码一键配置」：`,
      `1. 调用 browser 子智能体打开 https://mp.weixin.qq.com/ ，暂停等我用管理员微信扫码登录；`,
      `2. 登录后读取「账号设置」中的公众号名称、主体/认证状态与 AppID；如需启用 AppSecret 或配白名单，引导前往微信开发者平台 https://developers.weixin.qq.com/platform/；`,
      `3. 调用 configure_channel_account 回写到 Media Studio，并刷新 open_wechat_studio。`,
    ].join('\n');
    await onDispatchAi(prompt, '已启动微信扫码一键配置，请在浏览器中扫码！', '微信扫码一键配置');
    onClose();
  };

  const handleRunAhaTestDraft = async () => {
    const accInfo = boundAccount
      ? `目标账号：「${boundAccount.name}」(accountId="${boundAccount.id}", mode="${boundAccount.mode}")`
      : '默认公众号';
    const prompt = [
      `请为我执行 Media Studio 的「首篇体验闭环（Aha Moment）」测试草稿：`,
      `- ${accInfo}`,
      `- 内容：创作一篇精简轻快的测试短文（约 400 字，主题：欢迎来到我的 AI 动漫公众号）+ 生成 1 张温暖日系治愈风动漫封面图（slotIndex=0）`,
      `- 步骤：先调用 save_generated_article 保存，再用 image-generator 生成封面图并 attach_article_image，然后调用 open_wechat_studio 刷新预览。`,
      boundAccount?.mode === 'direct_api'
        ? `- 完成后提醒我在右侧面板点击「推送微信草稿箱」，即可在手机微信【订阅号助手】看到首篇草稿！`
        : `- 完成后提醒我点击「浏览器桥接」或「复制微信富文本」即可立刻写入公众号草稿箱！`,
    ].join('\n');
    await onDispatchAi(
      prompt,
      '已启动首篇测试图文生成（短文 + 1 张动漫封面）！完成后可直接在手机微信【订阅号助手】查看。',
      '首篇测试动漫草稿',
    );
    onClose();
  };

  return (
    <div className="ws-modal-backdrop" role="dialog" aria-modal="true">
      <div className="ws-modal ws-modal-lg">
        <div className="ws-modal-header">
          <div className="ws-row">
            <span className="ws-brand-dot">W</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>微信公众号极简接入向导</div>
              <div className="ws-muted" style={{ fontSize: 11.5 }}>
                分流诊断 → 极简配置 → 一键连通性测试 → 首篇体验闭环
              </div>
            </div>
          </div>
          <button className="ws-icon-btn" onClick={onClose} title="关闭">
            <X size={16} />
          </button>
        </div>

        <div className="ws-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* STEP 1: Q1 */}
          {step === 'q1_has_account' && (
            <>
              <div style={{ fontWeight: 700, fontSize: 15 }}>第一步：你是否已经拥有微信公众号？</div>
              <div className="ws-muted">选好后，系统会为你匹配最省事的 0 踩坑路径。</div>
              <div className="ws-mode-grid">
                <button className="ws-mode-card" onClick={() => setStep('register_guide')}>
                  <div className="ws-between">
                    <span className="ws-mode-icon purple">
                      <UserPlus size={16} />
                    </span>
                    <span className="ws-pill ai">0 到 1 引导</span>
                  </div>
                  <strong>还没有公众号</strong>
                  <p>查看极速注册清单、避坑提醒，并用 AI 一键帮你起 5 个高吸引力公众号名称和简介。</p>
                </button>

                <button className="ws-mode-card active" onClick={() => setStep('q2_account_type')}>
                  <div className="ws-between">
                    <span className="ws-mode-icon green">
                      <ShieldCheck size={16} />
                    </span>
                    <span className="ws-pill ok">下一步诊断类型</span>
                  </div>
                  <strong>已有微信公众号</strong>
                  <p>根据你的账号认证类型（个人订阅号 / 已认证号），匹配最适合的接入方式。</p>
                </button>
              </div>
            </>
          )}

          {/* STEP 2: 0-to-1 Registration Guide */}
          {step === 'register_guide' && (
            <>
              <div className="ws-between">
                <div style={{ fontWeight: 700, fontSize: 15 }}>0 到 1 极速注册微信公众号</div>
                <button
                  className="ws-btn ws-btn-primary ws-btn-sm"
                  onClick={() => void openExternalUrl(LINKS.register, '微信公众平台注册页')}
                >
                  打开官方注册页 <ExternalLink size={12} />
                </button>
              </div>

              <div className="ws-steps-inline">
                <div className="ws-step-mini">
                  <strong>1. 提前准备 3 样材料</strong>
                  未绑定过公众号的常用邮箱、本人身份证、常用微信号（用于扫码绑定管理员）。
                </div>
                <div className="ws-step-mini">
                  <strong>2. 选对账号类型（防踩坑）</strong>
                  个人做内容/动漫号选<strong>【订阅号】</strong>即可；企业或个体工商户建议认证，以解锁全自动草稿箱同步 API。
                </div>
                <div className="ws-step-mini">
                  <strong>3. 个人号也能一键发布</strong>
                  个人未认证订阅号无需折腾密钥，注册好后在工作台使用「浏览器桥接」或「一键复制富文本」即可发布。
                </div>
              </div>

              <div className="ws-card" style={{ padding: 12 }}>
                <div className="ws-card-title">
                  <span>✨ 还没想好名字？让 AI 帮你起 5 个公众号名称 + 简介</span>
                </div>
                <div className="ws-row">
                  <input
                    className="ws-input"
                    style={{ flex: 1 }}
                    placeholder="输入你的账号定位（例如：AI 工具科普 + 治愈系漫画）"
                    value={niche}
                    onChange={(e) => setNiche(e.target.value)}
                  />
                  <button className="ws-btn ws-btn-ai ws-btn-sm" onClick={handleAiNameSuggestions}>
                    <Sparkles size={12} /> AI 帮我起名
                  </button>
                </div>
              </div>
            </>
          )}

          {/* STEP 1B: Q2 Account Type */}
          {step === 'q2_account_type' && (
            <>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>第二步：你的公众号属于哪种类型？</div>
                <div className="ws-muted" style={{ marginTop: 3 }}>
                  不确定可在公众号后台 →「设置与开发 → 账号详情」中查看，或直接点
                  <button
                    className="ws-link-btn"
                    style={{ marginLeft: 4 }}
                    onClick={() => void openExternalUrl(LINKS.portal, '微信公众平台')}
                  >
                    打开公众平台查看 <ExternalLink size={11} />
                  </button>
                </div>
              </div>

              <div className="ws-mode-grid">
                <button className="ws-mode-card" onClick={() => setStep('path_c_bridge')}>
                  <div className="ws-between">
                    <span className="ws-mode-icon purple">
                      <Globe size={16} />
                    </span>
                    <span className="ws-pill">免密钥 · 零折腾</span>
                  </div>
                  <strong>不想配密钥或白名单（浏览器桥接）</strong>
                  <p>
                    无需 AppSecret 与 IP 白名单。直接进入「浏览器桥接模式」，扫码登录后即可自动填入公众号编辑器保存草稿。
                  </p>
                </button>

                <button className="ws-mode-card active" onClick={() => setStep('path_b_api')}>
                  <div className="ws-between">
                    <span className="ws-mode-icon green">
                      <KeyRound size={16} />
                    </span>
                    <span className="ws-pill ok">全自动草稿箱</span>
                  </div>
                  <strong>API 直连（已认证号 / 已实名个人号）</strong>
                  <p>
                    填入 AppID/AppSecret + 配置 IP 白名单（或自建固定 IP 中转），全自动传图换链并同步微信草稿箱。
                  </p>
                </button>

                <button className="ws-mode-card" onClick={() => setStep('path_a_qr')}>
                  <div className="ws-between">
                    <span className="ws-mode-icon blue">
                      <QrCode size={16} />
                    </span>
                    <span className="ws-pill ai">自动识别</span>
                  </div>
                  <strong>懒得查？微信扫码自动识别</strong>
                  <p>
                    打开公众号后台扫码登录，自动识别你的认证类型与 AppID，并帮你匹配最佳接入模式。
                  </p>
                </button>
              </div>
            </>
          )}

          {/* PATH A: QR Scan */}
          {step === 'path_a_qr' && (
            <div className="ws-card" style={{ alignItems: 'center', textAlign: 'center', padding: 24 }}>
              <span className="ws-mode-icon green" style={{ width: 46, height: 46, borderRadius: 12 }}>
                <QrCode size={24} />
              </span>
              <h3 style={{ margin: '6px 0 2px' }}>微信扫码一键识别与配置</h3>
              <p className="ws-muted" style={{ maxWidth: 460, margin: 0 }}>
                使用公众号管理员微信号扫码登录公众平台，助手将自动读取公众号昵称、认证状态与 AppID；已认证号与已实名个人号均支持 API 写草稿箱，不想配白名单也可一键选浏览器桥接。
              </p>
              <button className="ws-btn ws-btn-primary" style={{ marginTop: 8 }} onClick={handleQrAutoBind}>
                <QrCode size={15} /> 微信扫码一键配置
              </button>
            </div>
          )}

          {/* PATH B: Developer API Direct (3 mini steps + auto public IP + verify) */}
          {step === 'path_b_api' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="ws-card">
                <div className="ws-card-title">
                  <span>小步 1：获取开发者凭证（AppID 与 AppSecret）</span>
                  <button
                    className="ws-link-btn"
                    onClick={() => void openExternalUrl(LINKS.devPlatform, '微信开发者平台')}
                  >
                    打开微信开发者平台 <ExternalLink size={11} />
                  </button>
                </div>
                <div className="ws-muted">
                  路径：前往 <code>developers.weixin.qq.com/platform/</code> → <strong>基础信息 → 开发密钥</strong>（2025-12 起已从公众平台迁移至此）。启用 AppSecret 后请立即复制保存（粘贴时自动去除首尾空格）。
                </div>
                <div className="ws-row">
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>公众号名称</label>
                    <input
                      className="ws-input"
                      placeholder="例如：柚子的动漫实验室"
                      value={accName}
                      onChange={(e) => setAccName(e.target.value)}
                    />
                  </div>
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>开发者 ID (AppID)</label>
                    <input
                      className="ws-input"
                      placeholder="wx..."
                      value={appId}
                      onChange={(e) => setAppId(e.target.value.trim())}
                    />
                  </div>
                  <div className="ws-field" style={{ flex: 1 }}>
                    <label>开发者密码 (AppSecret)</label>
                    <input
                      className="ws-input"
                      type="password"
                      placeholder="32 位 AppSecret"
                      value={appSecret}
                      onChange={(e) => setAppSecret(e.target.value.trim())}
                    />
                  </div>
                </div>
              </div>

              <div className="ws-card">
                <div className="ws-card-title">
                  <span>小步 2：配置 IP 白名单（最易报错环节）</span>
                  <button className="ws-btn ws-btn-sm" onClick={() => void fetchPublicIp()} disabled={ipLoading}>
                    <RefreshCw size={11} /> {ipLoading ? '检测中...' : '重新检测 IP'}
                  </button>
                </div>
                <div className="ws-between" style={{ background: 'var(--ws-bg)', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--ws-border)' }}>
                  <div>
                    <div className="ws-muted" style={{ fontSize: 11 }}>当前本机公网出口 IP</div>
                    <strong style={{ fontSize: 14, fontFamily: 'Menlo, monospace' }}>
                      {publicIp || (ipLoading ? '正在自动检测...' : '点击测试连接时将自动提取')}
                    </strong>
                  </div>
                  <div className="ws-row">
                    {publicIp && (
                      <button
                        className="ws-btn ws-btn-primary ws-btn-sm"
                        onClick={() =>
                          void onCopyText(
                            publicIp,
                            `已复制本机 IP (${publicIp})！请粘贴到微信开发者平台「基础信息 → 开发密钥 → API IP 白名单」保存。`,
                          )
                        }
                      >
                        <Copy size={12} /> 一键复制本机 IP
                      </button>
                    )}
                    <button
                      className="ws-link-btn"
                      onClick={() => void openExternalUrl(LINKS.tokenDoc, 'IP 白名单官方文档')}
                    >
                      白名单说明 <ExternalLink size={11} />
                    </button>
                  </div>
                </div>
              </div>

              <div className="ws-card">
                <div className="ws-between">
                  <div>
                    <strong>小步 3：一键连通性与草稿箱权限校验</strong>
                    <div className="ws-muted">同时验证 access_token 与草稿箱写入权限，自动翻译 40164 / 40125 / 48001 错误。</div>
                  </div>
                  <button
                    className="ws-btn ws-btn-primary"
                    disabled={testing}
                    onClick={handleTestAndBindApi}
                  >
                    <ShieldCheck size={14} /> {testing ? '校验中...' : '测试连接并绑定'}
                  </button>
                </div>

                {testFeedback && (
                  <div className={`ws-callout ${testFeedback.ok ? 'ok' : 'warn'}`}>
                    <div style={{ flex: 1 }}>
                      <strong>{testFeedback.ok ? '校验通过' : '连接提示'}：</strong>
                      {testFeedback.message}
                      {testFeedback.errcode === 48001 && (
                        <div style={{ marginTop: 8 }}>
                          <button className="ws-btn ws-btn-primary ws-btn-sm" onClick={handleSwitchToBridgeFrom48001}>
                            一键切换为「浏览器桥接模式」
                          </button>
                        </div>
                      )}
                      {testFeedback.detectedIp && (
                        <div style={{ marginTop: 8 }}>
                          <button
                            className="ws-btn ws-btn-sm"
                            onClick={() =>
                              void onCopyText(
                                testFeedback.detectedIp!,
                                `已复制拦截 IP (${testFeedback.detectedIp})，去微信开发者平台加入 IP 白名单后再点一次测试即可（家庭动态 IP 建议在账号编辑里配固定 IP 中转）。`,
                              )
                            }
                          >
                            <Copy size={11} /> 复制被拦截 IP ({testFeedback.detectedIp})
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PATH C: Personal Unverified Browser Bridge */}
          {step === 'path_c_bridge' && (
            <div className="ws-card" style={{ gap: 12 }}>
              <div className="ws-card-title">
                <span>浏览器桥接模式（零密钥 / 免白名单）</span>
                <span className="ws-pill ok">无需 AppID / 无需白名单</span>
              </div>
              <div className="ws-muted">
                无需配置任何 API 密钥或 IP 白名单。填写你的公众号名称并点击下方按钮，工作台会打开 <code>mp.weixin.qq.com</code>，你扫码登录一次即可一键把 AI 生成的动漫图文填入编辑器。
              </div>
              <div className="ws-field">
                <label>你的公众号名称</label>
                <input
                  className="ws-input"
                  placeholder="例如：柚子的日常漫记"
                  value={bridgeName}
                  onChange={(e) => setBridgeName(e.target.value)}
                />
              </div>
              <div className="ws-row">
                <button className="ws-btn ws-btn-primary" onClick={handleBindBrowserBridge}>
                  <Globe size={14} /> 保存并打开微信后台扫码连接
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Aha Moment */}
          {step === 'aha_moment' && (
            <div className="ws-card" style={{ alignItems: 'center', textAlign: 'center', padding: 24 }}>
              <CheckCircle2 size={42} color="var(--ws-brand)" />
              <h3 style={{ margin: '8px 0 4px' }}>
                接入成功！已绑定「{boundAccount?.name || '微信公众号'}」
              </h3>
              <p className="ws-muted" style={{ maxWidth: 460, margin: 0 }}>
                是否立即用 AI 生成你的<strong>第一篇测试草稿（精简短文 + 1 张动漫封面图）</strong>并体验同步到微信后台？完成后可在手机微信【订阅号助手】或电脑端草稿箱直接查看效果！
              </p>
              <div className="ws-row" style={{ marginTop: 10 }}>
                <button className="ws-btn ws-btn-ai" onClick={handleRunAhaTestDraft}>
                  <Sparkles size={14} /> 立即生成首篇测试动漫草稿
                </button>
                <button className="ws-btn" onClick={onClose}>
                  稍后再试，先逛逛工作台
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="ws-modal-footer">
          <div>
            {step !== 'q1_has_account' && step !== 'aha_moment' && (
              <button
                className="ws-btn"
                onClick={() =>
                  setStep(
                    step === 'register_guide' || step === 'q2_account_type'
                      ? 'q1_has_account'
                      : 'q2_account_type',
                  )
                }
              >
                <ArrowLeft size={13} /> 返回上一步
              </button>
            )}
          </div>
          <div className="ws-row">
            {step === 'register_guide' && (
              <button className="ws-btn ws-btn-primary" onClick={() => setStep('q2_account_type')}>
                我已注册完成，下一步接入 →
              </button>
            )}
            <button className="ws-btn" onClick={onClose}>
              关闭
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
