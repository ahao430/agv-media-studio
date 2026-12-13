import type { Article, ArticleImageSlot, WeChatTheme } from './types.js';

export interface FormatOptions {
  theme: WeChatTheme;
  /** Resolve an image slot to an `<img src>` URL (data: URI for preview, mmbiz.qpic.cn for WeChat API, or relative path for export). */
  resolveImageSrc: (slot: ArticleImageSlot) => string | undefined;
  /** Whether to render visual placeholders when an image slot hasn't been generated yet. */
  showPlaceholders?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdown(text: string, theme: WeChatTheme): string {
  let out = escapeHtml(text);

  // Inline code
  out = out.replace(/`([^`]+)`/g, (_m, code: string) => {
    return `<code style="background:${theme.accentSoft};color:${theme.accent};padding:2px 6px;border-radius:4px;font-size:13px;font-family:Menlo,Monaco,Consolas,monospace;">${code}</code>`;
  });

  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, (_m, bold: string) => {
    return `<strong style="color:${theme.textColor};font-weight:700;">${bold}</strong>`;
  });

  // Italic
  out = out.replace(/\*([^*]+)\*/g, (_m, italic: string) => {
    return `<em style="font-style:italic;color:${theme.textColor};">${italic}</em>`;
  });

  // Links (WeChat strips external hrefs on non-verified accounts, so style cleanly)
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_m, label: string, url: string) => {
    return `<a href="${url}" style="color:${theme.accent};text-decoration:underline;word-break:break-all;">${label}</a>`;
  });

  return out;
}

function renderHeading(level: number, content: string, theme: WeChatTheme): string {
  const inner = renderInlineMarkdown(content, theme);
  if (level === 1) {
    return `<h1 style="margin:26px 0 14px;font-size:20px;line-height:1.4;font-weight:700;color:${theme.textColor};letter-spacing:0.4px;">${inner}</h1>`;
  }
  if (level === 2) {
    if (theme.headingStyle === 'pill') {
      return `<section style="margin:26px 0 14px;"><span style="display:inline-block;background:${theme.accent};color:#FFFFFF;font-size:15px;font-weight:700;padding:5px 14px;border-radius:999px;line-height:1.4;letter-spacing:0.5px;">${inner}</span></section>`;
    }
    if (theme.headingStyle === 'underline') {
      return `<h2 style="margin:26px 0 14px;padding-bottom:6px;border-bottom:2px solid ${theme.accent};font-size:17px;line-height:1.45;font-weight:700;color:${theme.textColor};">${inner}</h2>`;
    }
    if (theme.headingStyle === 'minimal') {
      return `<h2 style="margin:26px 0 12px;font-size:17px;line-height:1.45;font-weight:700;color:${theme.textColor};letter-spacing:0.5px;">${inner}</h2>`;
    }
    // bar
    return `<h2 style="margin:26px 0 14px;padding-left:10px;border-left:4px solid ${theme.accent};font-size:17px;line-height:1.45;font-weight:700;color:${theme.textColor};">${inner}</h2>`;
  }
  return `<h3 style="margin:20px 0 10px;font-size:15px;line-height:1.45;font-weight:700;color:${theme.accent};">${inner}</h3>`;
}

function renderImageFigure(
  slot: ArticleImageSlot | undefined,
  fallbackCaption: string,
  slotNumber: number,
  options: FormatOptions,
): string {
  const { theme, resolveImageSrc, showPlaceholders } = options;
  const caption = slot?.caption || fallbackCaption;
  const src = slot ? resolveImageSrc(slot) : undefined;

  if (src) {
    return `<figure style="margin:18px 0;text-align:center;">
  <img src="${src}" alt="${escapeHtml(caption || `插图 ${slotNumber}`)}" style="display:block;width:100%;height:auto;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,0.06);" />
  ${
    caption
      ? `<figcaption style="margin-top:8px;font-size:12px;line-height:1.5;color:${theme.mutedColor};text-align:center;">▲ ${escapeHtml(caption)}</figcaption>`
      : ''
  }
</figure>`;
  }

  if (!showPlaceholders) {
    return '';
  }

  return `<section style="margin:18px 0;padding:24px 16px;border:1.5px dashed ${theme.borderColor};border-radius:10px;background:${theme.accentSoft};text-align:center;">
  <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:${theme.accent};">动漫插图槽位 #${slotNumber}（待生成）</p>
  <p style="margin:0;font-size:12px;line-height:1.5;color:${theme.mutedColor};">${escapeHtml(caption || '点击右侧「重绘此图」或左侧「一键 AI 生成」即可生成插画')}</p>
</section>`;
}

interface ComicLine {
  kind: 'narration' | 'dialogue' | 'sfx' | 'note';
  speaker?: string;
  text: string;
}

interface ComicPanel {
  index: number;
  actBadge: string;
  title: string;
  slotNumber?: number;
  imageCaption?: string;
  lines: ComicLine[];
}

function stripOuterQuotes(s: string): string {
  return s.replace(/^[「“"『]+/, '').replace(/[」”"』]+$/, '').trim();
}

function stripBold(s: string): string {
  return s.replace(/\*\*/g, '').trim();
}

function parseComicLine(rawLine: string): ComicLine | null {
  const cleaned = rawLine.trim();
  if (!cleaned || /^(-{3,}|\*{3,}|_{3,})$/.test(cleaned)) return null;

  // Blockquote -> narration (or trailer/epilogue handled at panel level)
  if (cleaned.startsWith('>')) {
    const inner = cleaned.replace(/^>\s?/, '').trim();
    const m = /^(?:\*\*|【)?(?:旁白|画外音|场景|解说)(?:\*\*|】)?\s*[:：]\s*(.+)$/.exec(inner);
    return { kind: 'narration', text: stripBold(m ? m[1] : inner) };
  }

  // Strip leading list marker
  const line = cleaned.replace(/^[-*+]\s+/, '').trim();

  // SFX / 拟声词 / 音效
  const sfxMatch = /^(?:\*\*|【)?(?:拟声词|音效|SFX|声效)(?:\*\*|】)?\s*[:：]\s*(.+)$/i.exec(line);
  if (sfxMatch) {
    return { kind: 'sfx', text: stripBold(sfxMatch[1]) };
  }

  // Narration in list or plain line
  const narMatch = /^(?:\*\*|【)?(?:旁白|画外音|场景|镜头|动作)(?:\*\*|】)?\s*[:：]\s*(.+)$/.exec(line);
  if (narMatch) {
    return { kind: 'narration', text: stripBold(narMatch[1]) };
  }

  // Dialogue: **角色名**：「台词」 or 【角色名】：台词 or 角色名：「台词」
  const dlgMatch = /^(?:\*\*([^*\n]{1,18})\*\*|【([^】\n]{1,18})】|([^\s:：*#\[\]]{1,12}))\s*[:：]\s*(.+)$/.exec(line);
  if (dlgMatch) {
    const speaker = (dlgMatch[1] || dlgMatch[2] || dlgMatch[3] || '').trim();
    const content = stripOuterQuotes(stripBold(dlgMatch[4]));
    if (speaker && content) {
      return { kind: 'dialogue', speaker, text: content };
    }
  }

  return { kind: 'note', text: stripBold(line) };
}

function extractActBadge(heading: string, fallbackIndex: number): { badge: string; title: string } {
  const actMatch = /第\s*\d+\s*格\s*[｜|·\-：:]?\s*(起|承|转|合)?\s*[：:｜|\-]?\s*(.*)$/.exec(heading);
  if (actMatch) {
    const act = actMatch[1] || `0${fallbackIndex}`.slice(-2);
    const title = (actMatch[2] || heading).trim();
    return { badge: act, title };
  }
  const simpleAct = /^(起|承|转|合)\s*[：:｜|\-]\s*(.*)$/.exec(heading);
  if (simpleAct) {
    return { badge: simpleAct[1], title: (simpleAct[2] || simpleAct[1]).trim() };
  }
  return { badge: `0${fallbackIndex}`.slice(-2), title: heading.trim() };
}

function compileComicHtml(article: Article, options: FormatOptions): string {
  const { theme, resolveImageSrc, showPlaceholders } = options;
  const rawLines = (article.markdown || '').replace(/\r\n/g, '\n').split('\n');

  const panels: ComicPanel[] = [];
  let introLines: string[] = [];
  let epilogueLines: string[] = [];
  let current: ComicPanel | null = null;

  const createPanel = (title?: string): ComicPanel => {
    const idx = panels.length + 1;
    const { badge, title: cleanTitle } = title
      ? extractActBadge(title, idx)
      : { badge: `0${idx}`.slice(-2), title: `第 ${idx} 格` };
    const panel: ComicPanel = {
      index: idx,
      actBadge: badge,
      title: cleanTitle,
      lines: [],
    };
    panels.push(panel);
    return panel;
  };

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Trailing epilogue / next episode teaser
    if (
      /^>\s*(?:\*\*|【)?(?:下集预告|彩蛋|下期预告|作者吐槽)(?:\*\*|】)?\s*[:：]/.test(trimmed) ||
      /^(?:\*\*|【)?(?:下集预告|彩蛋|下期预告)(?:\*\*|】)?\s*[:：]/.test(trimmed)
    ) {
      epilogueLines.push(trimmed.replace(/^>\s?/, ''));
      continue;
    }

    // Panel heading
    const headingMatch = /^#{1,3}\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      current = createPanel(headingMatch[1].trim());
      continue;
    }

    // Image slot
    const slotMatch = /^\[\[IMAGE_(\d+)(?:\s*[:：]\s*(.+?))?\]\]$/.exec(trimmed);
    if (slotMatch) {
      const slotNum = Number.parseInt(slotMatch[1], 10);
      const cap = (slotMatch[2] || '').trim();
      if (!current || current.slotNumber !== undefined) {
        current = createPanel(`第 ${panels.length + 1} 格`);
      }
      current.slotNumber = slotNum;
      current.imageCaption = cap;
      continue;
    }

    if (!current) {
      introLines.push(trimmed);
      continue;
    }

    const parsed = parseComicLine(trimmed);
    if (parsed) {
      current.lines.push(parsed);
    }
  }

  // Fallback: if no panels were parsed from markdown, build panels from image slots 1..N
  if (panels.length === 0) {
    const contentSlots = article.images.filter((img) => img.slotIndex > 0);
    for (const slot of contentSlots) {
      const p = createPanel(slot.label || `第 ${slot.slotIndex} 格`);
      p.slotNumber = slot.slotIndex;
      p.imageCaption = slot.caption;
    }
  }

  const speakerPalette = [
    { bg: '#FFFFFF', border: '#1E293B', tagBg: theme.accent, tagColor: '#FFFFFF' },
    { bg: '#F8FAFC', border: '#334155', tagBg: '#1E293B', tagColor: '#FFFFFF' },
    { bg: '#FEFCE8', border: '#CA8A04', tagBg: '#CA8A04', tagColor: '#FFFFFF' },
  ];
  const speakerMap = new Map<string, number>();

  const panelHtmlList = panels.map((panel) => {
    const slotNum = panel.slotNumber ?? panel.index;
    const slot = article.images.find((img) => img.slotIndex === slotNum);
    const src = slot ? resolveImageSrc(slot) : undefined;
    const caption = slot?.caption || panel.imageCaption || '';

    const artBlock = src
      ? `<div style="position:relative;background:#0F172A;border-bottom:2px solid #1E293B;overflow:hidden;">
  <img src="${src}" alt="${escapeHtml(caption || panel.title)}" style="display:block;width:100%;height:auto;" />
</div>`
      : showPlaceholders
        ? `<div style="padding:36px 16px;background:linear-gradient(135deg,${theme.accentSoft} 0%,#F8FAFC 100%);border-bottom:2px solid #1E293B;text-align:center;">
  <div style="display:inline-block;padding:3px 10px;border-radius:999px;background:${theme.accent};color:#FFFFFF;font-size:11px;font-weight:800;margin-bottom:8px;">PANEL #${slotNum} · 待绘制漫格</div>
  <p style="margin:0;font-size:12.5px;line-height:1.55;color:${theme.mutedColor};">${escapeHtml(caption || '点击左侧「一键 AI 生成」或配图槽「AI 重绘」生成全彩漫格')}</p>
</div>`
        : '';

    const scriptBlocks = panel.lines
      .map((item) => {
        if (item.kind === 'narration') {
          return `<div style="margin:8px 0;padding:8px 11px;background:#FFFBEB;border:1.5px solid #1E293B;border-left:4px solid ${theme.accent};border-radius:6px;font-size:13px;line-height:1.65;color:#1E293B;">
  <span style="font-weight:800;color:${theme.accent};margin-right:4px;">旁白</span>${renderInlineMarkdown(item.text, theme)}
</div>`;
        }
        if (item.kind === 'sfx') {
          return `<div style="margin:6px 0;text-align:right;">
  <span style="display:inline-block;padding:2px 10px;background:#1E293B;color:#FDE047;border-radius:999px;font-size:12px;font-weight:900;letter-spacing:1px;font-style:italic;">✦ ${escapeHtml(item.text)}</span>
</div>`;
        }
        if (item.kind === 'dialogue' && item.speaker) {
          if (!speakerMap.has(item.speaker)) {
            speakerMap.set(item.speaker, speakerMap.size % speakerPalette.length);
          }
          const idx = speakerMap.get(item.speaker) ?? 0;
          const style = speakerPalette[idx];
          const isRight = idx % 2 === 1;
          return `<div style="margin:9px 0;display:flex;flex-direction:column;align-items:${isRight ? 'flex-end' : 'flex-start'};">
  <span style="display:inline-block;margin-bottom:4px;padding:1px 8px;border-radius:999px;background:${style.tagBg};color:${style.tagColor};font-size:11px;font-weight:700;">${escapeHtml(item.speaker)}</span>
  <div style="max-width:92%;padding:9px 13px;background:${style.bg};border:1.8px solid ${style.border};border-radius:${isRight ? '14px 4px 14px 14px' : '4px 14px 14px 14px'};box-shadow:2px 2px 0 rgba(15,23,42,0.12);font-size:14px;line-height:1.65;color:#111827;font-weight:500;">${renderInlineMarkdown(item.text, theme)}</div>
</div>`;
        }
        return `<p style="margin:6px 0;font-size:13px;line-height:1.6;color:${theme.mutedColor};">${renderInlineMarkdown(item.text, theme)}</p>`;
      })
      .join('\n');

    return `<section data-comic-panel="1" style="margin:0 0 18px;background:#FFFFFF;border:2px solid #1E293B;border-radius:12px;overflow:hidden;box-shadow:4px 4px 0 rgba(15,23,42,0.12);">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;background:#1E293B;color:#FFFFFF;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="display:inline-block;padding:1px 8px;border-radius:6px;background:${theme.accent};color:#FFFFFF;font-size:11.5px;font-weight:800;letter-spacing:0.5px;">${escapeHtml(panel.actBadge)}</span>
      <span style="font-size:13px;font-weight:700;color:#F8FAFC;">${escapeHtml(panel.title)}</span>
    </div>
    <span style="font-size:11px;color:#94A3B8;font-weight:700;">#${String(panel.index).padStart(2, '0')}</span>
  </div>
  ${artBlock}
  ${
    scriptBlocks
      ? `<div style="padding:10px 12px 12px;background:#FAFAFA;">${scriptBlocks}</div>`
      : ''
  }
</section>`;
  });

  const introBlock =
    introLines.length > 0
      ? `<div style="margin:0 0 14px;padding:9px 12px;background:${theme.accentSoft};border:1.5px dashed ${theme.accent};border-radius:10px;font-size:13px;line-height:1.65;color:${theme.textColor};">${introLines.map((l) => renderInlineMarkdown(l, theme)).join('<br />')}</div>`
      : '';

  const epilogueBlock =
    epilogueLines.length > 0
      ? `<section style="margin:14px 0 6px;padding:11px 14px;background:#1E293B;color:#F8FAFC;border-radius:10px;font-size:13px;line-height:1.65;box-shadow:3px 3px 0 ${theme.accent};">${epilogueLines.map((l) => renderInlineMarkdown(l, theme)).join('<br />')}</section>`
      : '';

  const aiBadge = article.includeAiBadge
    ? `<section style="margin:18px 0 4px;padding:8px 12px;border-radius:8px;background:${theme.accentSoft};border:1px solid ${theme.borderColor};font-size:11.5px;line-height:1.5;color:${theme.mutedColor};text-align:center;">✨ 本篇漫画分镜与全彩插画由 AI 辅助创作生成</section>`
    : '';

  return `<section style="background:${theme.bgColor};color:${theme.textColor};font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;padding:4px 2px;word-break:break-word;">
${introBlock}
<div data-comic-strip="1">${panelHtmlList.join('\n')}</div>
${epilogueBlock}
${aiBadge}
</section>`;
}

export function compileWeChatHtml(article: Article, options: FormatOptions): string {
  if (article.contentType === 'comic') {
    return compileComicHtml(article, options);
  }
  const { theme } = options;
  const lines = (article.markdown || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(
        `<pre style="margin:16px 0;padding:14px 16px;background:${theme.codeBg};color:${theme.codeColor};border-radius:8px;overflow-x:auto;font-size:12.5px;line-height:1.6;font-family:Menlo,Monaco,Consolas,monospace;"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`,
      );
      continue;
    }

    // Custom anime image slot: [[IMAGE_1: caption]]
    const slotMatch = /^\[\[IMAGE_(\d+)(?:\s*[:：]\s*(.+?))?\]\]$/.exec(trimmed);
    if (slotMatch) {
      const slotNum = Number.parseInt(slotMatch[1], 10);
      const cap = (slotMatch[2] || '').trim();
      const slot = article.images.find((img) => img.slotIndex === slotNum);
      const fig = renderImageFigure(slot, cap, slotNum, options);
      if (fig) blocks.push(fig);
      i++;
      continue;
    }

    // Standard markdown image ![alt](url)
    const mdImgMatch = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (mdImgMatch) {
      const alt = mdImgMatch[1].trim();
      const url = mdImgMatch[2].trim();
      blocks.push(
        `<figure style="margin:18px 0;text-align:center;">
  <img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" style="display:block;width:100%;height:auto;border-radius:10px;" />
  ${alt ? `<figcaption style="margin-top:8px;font-size:12px;color:${theme.mutedColor};">▲ ${escapeHtml(alt)}</figcaption>` : ''}
</figure>`,
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(`<hr style="margin:22px 0;border:none;border-top:1px solid ${theme.borderColor};" />`);
      i++;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push(renderHeading(headingMatch[1].length, headingMatch[2].trim(), theme));
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const quoteHtml = quoteLines
        .map((ql) => renderInlineMarkdown(ql, theme))
        .join('<br />');
      blocks.push(
        `<blockquote style="margin:16px 0;padding:12px 14px;background:${theme.quoteBg};border-left:3.5px solid ${theme.accent};border-radius:0 8px 8px 0;color:${theme.textColor};font-size:14px;line-height:1.75;">${quoteHtml}</blockquote>`,
      );
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[-*+]\s+/, '');
        items.push(
          `<li style="margin:6px 0;font-size:15px;line-height:1.75;color:${theme.textColor};">${renderInlineMarkdown(itemText, theme)}</li>`,
        );
        i++;
      }
      blocks.push(`<ul style="margin:12px 0;padding-left:20px;">${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, '');
        items.push(
          `<li style="margin:6px 0;font-size:15px;line-height:1.75;color:${theme.textColor};">${renderInlineMarkdown(itemText, theme)}</li>`,
        );
        i++;
      }
      blocks.push(`<ol style="margin:12px 0;padding-left:20px;">${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (merge consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s|```|>|[-*+]\s|\d+\.\s|\[\[IMAGE_|!\[|-{3,}$|\*{3,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const isNovel = article.contentType === 'novel';
    blocks.push(
      `<p style="margin:${isNovel ? '12px 0' : '14px 0'};font-size:15.5px;line-height:${isNovel ? '1.95' : '1.8'};color:${theme.textColor};letter-spacing:0.4px;text-align:justify;${isNovel ? 'text-indent:2em;' : ''}">${renderInlineMarkdown(paraLines.join(''), theme)}</p>`,
    );
  }

  if (article.includeAiBadge) {
    blocks.push(
      `<section style="margin:28px 0 8px;padding:10px 14px;border-radius:8px;background:${theme.accentSoft};border:1px solid ${theme.borderColor};font-size:12px;line-height:1.6;color:${theme.mutedColor};text-align:center;">✨ 本文部分文案与动漫插画由 AI 辅助创作生成</section>`,
    );
  }

  return `<section style="background:${theme.bgColor};color:${theme.textColor};font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif;padding:4px 2px;word-break:break-word;">${blocks.join('\n')}</section>`;
}
