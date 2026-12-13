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

export function compileWeChatHtml(article: Article, options: FormatOptions): string {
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
