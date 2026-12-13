import test from 'node:test';
import assert from 'node:assert/strict';
import { compileWeChatHtml } from '../dist/test/formatter.mjs';

const baseTheme = {
  id: 'anime-coral',
  name: '元气珊瑚',
  description: '清新少女漫感',
  accent: '#ec4899',
  accentSoft: '#fdf2f8',
  textColor: '#1e293b',
  mutedColor: '#64748b',
  bgColor: '#ffffff',
  quoteBg: '#fdf2f8',
  codeBg: '#f8fafc',
  codeColor: '#0f172a',
  borderColor: '#fbcfe8',
  headingStyle: 'pill',
};

test('compileWeChatHtml renders structured 4-panel comic markup', () => {
  const article = {
    id: 'art_test_comic',
    title: '测试四格漫画',
    author: 'Media Studio',
    digest: '四格测试',
    contentType: 'comic',
    platform: 'wechat',
    themeId: 'anime-coral',
    includeAiBadge: false,
    status: 'draft',
    markdown: [
      '## 第1格｜起：清晨醒来',
      '[[IMAGE_1: 橘猫趴在键盘上]]',
      '> **旁白**：早上八点，准时踩奶。',
      '- **麻薯**：「起床喂罐头了喵！」',
      '',
      '## 第2格｜承：打开电脑',
      '[[IMAGE_2: 主人端着咖啡]]',
      '- **林远**：「先让我写完这行代码……」',
    ].join('\n'),
    images: [
      { slotIndex: 1, label: '第1格', caption: '清晨醒来', prompt: '', localFile: 'p1.jpg' },
      { slotIndex: 2, label: '第2格', caption: '打开电脑', prompt: '', localFile: 'p2.jpg' },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const html = compileWeChatHtml(article, {
    theme: baseTheme,
    resolveImageSrc: (slot) => `https://example.com/${slot.localFile}`,
    showPlaceholders: true,
  });

  assert.match(html, /data-comic-strip="1"/);
  assert.match(html, /data-comic-panel="1"/);
  assert.match(html, />起<\/span>/);
  assert.match(html, /清晨醒来/);
  assert.match(html, /#01/);
  assert.match(html, /https:\/\/example\.com\/p1\.jpg/);
  assert.match(html, /https:\/\/example\.com\/p2\.jpg/);
  assert.match(html, /起床喂罐头了喵/);
});

test('compileWeChatHtml renders standard illustrated article with AI badge', () => {
  const article = {
    id: 'art_test_article',
    title: '测试图文',
    author: 'Tester',
    digest: '摘要',
    contentType: 'article_illustrated',
    platform: 'wechat',
    themeId: 'anime-coral',
    includeAiBadge: true,
    status: 'draft',
    markdown: '## 第一节\n\n这是**加粗**测试段落。\n\n[[IMAGE_1: 测试插图]]',
    images: [{ slotIndex: 1, label: '插图1', caption: '测试插图', prompt: '' }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const html = compileWeChatHtml(article, {
    theme: baseTheme,
    resolveImageSrc: () => undefined,
    showPlaceholders: true,
  });

  assert.match(html, /AI 辅助创作/);
  assert.match(html, /第一节/);
  assert.match(html, /<strong[^>]*>加粗<\/strong>/);
  assert.match(html, /动漫插图槽位 #1（待生成）/);
});
