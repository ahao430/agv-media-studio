import type { ArticleImageSlot } from './types';

interface ComicPanelData {
  slotIndex: number;
  title: string;
  imageUrl: string;
  captionLines: string[];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    if (ch === '\n') {
      if (current) lines.push(current);
      current = '';
      continue;
    }
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) break;
    } else {
      current = next;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Parse panel titles and compact dialogue lines from comic markdown,
 * pairing each panel with its rendered preview image data URL.
 */
function extractComicPanels(
  markdown: string,
  slots: ArticleImageSlot[],
  imagePreviews: Record<number, string>,
): ComicPanelData[] {
  const sections = markdown.split(/(?=^##\s+)/m).filter((s) => s.trim().startsWith('##'));
  const contentSlots = slots.filter((s) => s.slotIndex > 0).sort((a, b) => a.slotIndex - b.slotIndex);

  if (sections.length === 0) {
    return contentSlots
      .filter((s) => Boolean(imagePreviews[s.slotIndex]))
      .map((s) => ({
        slotIndex: s.slotIndex,
        title: s.label || `第 ${s.slotIndex} 格`,
        imageUrl: imagePreviews[s.slotIndex],
        captionLines: s.caption ? [s.caption] : [],
      }));
  }

  const panels: ComicPanelData[] = [];
  sections.forEach((sec, idx) => {
    const lines = sec.split('\n');
    const heading = lines[0].replace(/^##\s+/, '').trim();
    const slotMatch = sec.match(/\[\[IMAGE_(\d+)(?::[^\]]*)?\]\]/);
    const slotIdx = slotMatch ? Number(slotMatch[1]) : idx + 1;
    const imageUrl = imagePreviews[slotIdx];
    if (!imageUrl) return;

    const captionLines = lines
      .slice(1)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('[[IMAGE_') && !l.startsWith('!['))
      .map((l) => l.replace(/^>\s*/, '').replace(/^[-*]\s*/, '').replace(/\*\*/g, '').trim())
      .slice(0, 3);

    panels.push({
      slotIndex: slotIdx,
      title: heading,
      imageUrl,
      captionLines,
    });
  });

  return panels;
}

/**
 * Composite 4-panel comic strips into a single downloadable PNG
 * in either vertical strip mode or 2x2 grid mode.
 */
export async function exportComicCompositePng(options: {
  title: string;
  author: string;
  markdown: string;
  slots: ArticleImageSlot[];
  imagePreviews: Record<number, string>;
  layout: 'strip' | 'grid';
}): Promise<boolean> {
  const panels = extractComicPanels(options.markdown, options.slots, options.imagePreviews);
  if (panels.length === 0) {
    throw new Error('当前还没有已生成的漫画分格图片，无法合图导出。');
  }

  const loaded = await Promise.all(
    panels.map(async (p) => ({
      panel: p,
      img: await loadImage(p.imageUrl),
    })),
  );

  const isGrid = options.layout === 'grid';
  const padding = 36;
  const gap = 24;
  const headerH = 112;
  const footerH = 44;
  const cardPad = 14;
  const cardTitleH = 38;
  const captionAreaH = 88;
  const panelW = isGrid ? 560 : 760;
  const imgW = panelW - cardPad * 2;
  const imgH = Math.round(imgW * 0.75); // 4:3 comic aspect ratio
  const cardH = cardPad + cardTitleH + imgH + captionAreaH + cardPad;

  const cols = isGrid ? 2 : 1;
  const rows = Math.ceil(loaded.length / cols);
  const canvasW = padding * 2 + cols * panelW + (cols - 1) * gap;
  const canvasH = padding * 2 + headerH + rows * cardH + (rows - 1) * gap + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 Canvas 合图导出');

  // Background
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Header bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(padding, padding, canvasW - padding * 2, headerH - 16);
  ctx.fillStyle = '#ec4899';
  ctx.fillRect(padding, padding + headerH - 20, canvasW - padding * 2, 4);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const titleLines = wrapText(ctx, options.title, canvasW - padding * 2 - 48, 1);
  ctx.fillText(titleLines[0] || options.title, padding + 24, padding + 46);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`Media Studio 四格漫画 · ${options.author || '原创'}`, padding + 24, padding + 78);

  // Panels
  loaded.forEach(({ panel, img }, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padding + col * (panelW + gap);
    const y = padding + headerH + row * (cardH + gap);

    // Comic border card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, panelW, cardH);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, panelW, cardH);

    // Panel badge + title
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + cardPad, y + cardPad, 34, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`#${panel.slotIndex}`, x + cardPad + 7, y + cardPad + 18);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const head = wrapText(ctx, panel.title, panelW - cardPad * 2 - 46, 1)[0] || panel.title;
    ctx.fillText(head, x + cardPad + 44, y + cardPad + 19);

    // Center-crop / cover draw image into 4:3 frame
    const imgX = x + cardPad;
    const imgY = y + cardPad + cardTitleH;
    const scale = Math.max(imgW / img.width, imgH / img.height);
    const sw = imgW / scale;
    const sh = imgH / scale;
    const sx = Math.max(0, (img.width - sw) / 2);
    const sy = Math.max(0, (img.height - sh) / 2);
    ctx.drawImage(img, sx, sy, sw, sh, imgX, imgY, imgW, imgH);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(imgX, imgY, imgW, imgH);

    // Captions
    ctx.fillStyle = '#334155';
    ctx.font = '15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    let textY = imgY + imgH + 24;
    const textMaxW = panelW - cardPad * 2;
    let drawnLines = 0;
    for (const rawLine of panel.captionLines) {
      if (drawnLines >= 3) break;
      const wrapped = wrapText(ctx, rawLine, textMaxW, 3 - drawnLines);
      for (const line of wrapped) {
        ctx.fillText(line, x + cardPad, textY);
        textY += 22;
        drawnLines += 1;
        if (drawnLines >= 3) break;
      }
    }
  });

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(
    `Generated by Media Studio (${isGrid ? '2x2 Grid' : 'Vertical Strip'})`,
    padding,
    canvasH - padding + 10,
  );

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('导出 PNG 失败');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTitle = options.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 32) || 'comic';
  link.href = url;
  link.download = `${safeTitle}_${options.layout}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
