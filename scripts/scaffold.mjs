#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Sanitizes a user-provided slug into strict lowercase kebab-case.
 * Prevents path traversal or invalid filenames.
 */
export function sanitizeSlug(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/\.mdx?$/i, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function formatLocalDate(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeNextProjectOrder(projectsDir) {
  if (!fs.existsSync(projectsDir)) return 1;
  let maxOrder = 0;
  for (const name of fs.readdirSync(projectsDir)) {
    if (!/\.mdx?$/i.test(name)) continue;
    const raw = fs.readFileSync(path.join(projectsDir, name), 'utf-8');
    const match = raw.match(/^order:\s*(\d+)/m);
    if (match) {
      maxOrder = Math.max(maxOrder, Number.parseInt(match[1], 10));
    }
  }
  return maxOrder + 1;
}

export function buildProjectTemplate({ slug, order }) {
  const padded = String(order).padStart(2, '0');
  const humanTitleEn = slug
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');

  return `---
# 排序权重：数字越小越靠前（首页代表项目自动按 order 升序排列）
order: ${order}
tier: 1 # 1: 电化学与DFT | 2: AI Agent与超算 | 3: 硬件与网络

# 左侧极简索引编号与方向标签（中英双语）
indexTag:
  zh: "${padded} · 研究与工程"
  en: "${padded} · RESEARCH / ENG"
domain:
  zh: "请填写归属领域（如：第一性原理计算 / AI 科研工程）"
  en: "Domain label (e.g. First-Principles DFT / AI Research Eng)"

# 项目标题与一句话摘要（将直接展示在首页手风琴条目）
title:
  zh: "请填写项目中文标题（${slug}）"
  en: "${humanTitleEn}"
summary:
  zh: "一句话概括核心问题、技术方案与工程结果。"
  en: "One-sentence summary of the core problem, architecture, and outcome."

# 关键技术栈（首页以极简点号分隔呈现）
stack:
  - "Python"
  - "First-Principles / Automation"

# 可选：指向具体项目仓库或个人 GitHub 主页
repoUrl: "https://github.com/miaojinQWQ"

# 结构化四段工程详情（背景痛点 / 工程架构 / 核心方法 / 交付形态）
details:
  context:
    zh: "描述该项目针对的真实科研痛点或工程瓶颈。"
    en: "Describe the concrete scientific or engineering problem being solved."
  architecture:
    zh: "概括整体系统架构与关键模块划分。"
    en: "Summarize the overall system architecture and module decomposition."
  methodology:
    zh: "提炼核心方法论、验证口径或工程约束。"
    en: "Outline the core methodology, verification rules, or engineering constraints."
  # 可选：若流程包含清晰的多阶段步骤，可取消注释以下字段
  # architectureStages:
  #   - step: "01"
  #     title:
  #       zh: "阶段一标题"
  #       en: "Stage 01 Title"
  #     detail:
  #       zh: "阶段一核心实现细节。"
  #       en: "Key implementation detail for stage 01."
  deliverable:
    zh: "说明最终沉淀的工具包、流水线或工程交付物。"
    en: "Describe the resulting toolkit, pipeline, or engineering deliverable."

# 可选视觉实证图集：留空 [] 时页面完全静默，不留空白占位框
# 支持单图 (kind: "single") 与双图滑动对比 (kind: "compare")
visuals: []
# visuals:
#   - kind: "single"
#     src: "/media/projects/${slug}/render.webp"
#     alt:
#       zh: "Blender 机理渲染图"
#       en: "Blender mechanism render"
#     caption:
#       zh: "图 1 · 程序化 Blender 渲染示意。"
#       en: "Fig. 1 · Procedural Blender mechanism render."
#     aspect: "16/9"
#   - kind: "compare"
#     beforeSrc: "/media/projects/${slug}/raw.webp"
#     afterSrc: "/media/projects/${slug}/annotated.webp"
#     beforeLabel:
#       zh: "原始 HRTEM"
#       en: "Raw HRTEM"
#     afterLabel:
#       zh: "FFT 定量标注"
#       en: "FFT Annotated"
#     alt:
#       zh: "HRTEM 原始图与 FFT 标注对比"
#       en: "Before and after HRTEM FFT annotation comparison"
---

{/* 提示：保持正文为空时，首页只展示手风琴面板、自动隐藏「阅读完整案例 →」链接。
    当你准备好完整复盘长文后，直接在此处编写 Markdown / KaTeX 公式 / 代码块，
    首页即会自动出现跳转到 /projects/${slug} 的完整案例阅读入口。 */}
`;
}

export function buildNoteTemplate({ slug, date }) {
  const humanTitleEn = slug
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');

  return `---
title: "请填写笔记中文标题（${slug}）"
title_en: "${humanTitleEn}"
summary: "一句话核心摘要，将展示在 /notes 列表页与页面 SEO 描述中。"
summary_en: "Concise one-sentence summary for the /notes archive and metadata."
date: ${date}
category: "DFT / HPC" # 推荐分类：DFT / HPC | AI Agents | Hardware | Engineering
tags:
  - "Obsidian"
  - "工程笔记"
lang: "zh"
draft: true # 默认草稿（仅 npm run dev 可见）；完成脱敏并自检后改为 false 即公开发布
---

## 背景与问题定位

在此直接粘贴你的 Obsidian 笔记正文。支持标准 Markdown 标题、表格、引用与列表，右侧目录栏（TOC）会自动提取 \`##\` 与 \`###\` 标题。

## 数学与物理公式示例（KaTeX）

行内公式示例：吸附能 $\\Delta E_{\\text{ads}}$ 与截断能 $E_{\\text{cut}}$。

块级公式示例：

$$
\\Delta E_{\\text{ads}} = E_{\\text{slab+adsorbate}} - E_{\\text{slab}} - E_{\\text{adsorbate}}
$$

## 代码与命令记录（Shiki 双主题高亮 + 一键复制）

\`\`\`bash
# 发布前执行本地全量质检（Vitest + Astro Check + Build）
npm run test && npx astro check && npm run build
\`\`\`

## 结论与可复用检查单

- 确认所有数据、路径、主机名与未发表结果均已完成脱敏。
- 将 Frontmatter 中的 \`draft: true\` 改为 \`draft: false\` 并推送至 \`main\`，顶部 \`Notes\` 入口将自动点亮。
`;
}

function printUsage() {
  console.log(`
Usage:
  npm run new:project -- <slug>   Create a new project MDX in src/content/projects/
  npm run new:note -- <slug>      Create a new note MDX in src/content/notes/

Examples:
  npm run new:project -- zn-anode-sei
  npm run new:note -- cp2k-bsse-pitfalls
`);
}

function main() {
  const [, , rawType, ...rest] = process.argv;
  const type = rawType?.toLowerCase();
  const rawSlug = rest.find((arg) => !arg.startsWith('--'));

  if (type !== 'project' && type !== 'note') {
    console.error('[scaffold] Invalid type. Expected "project" or "note".');
    printUsage();
    process.exit(1);
  }

  const slug = sanitizeSlug(rawSlug ?? '');
  if (!slug) {
    console.error('[scaffold] Please provide a valid English kebab-case slug (e.g. my-new-entry).');
    printUsage();
    process.exit(1);
  }

  const targetDir = path.join(
    ROOT_DIR,
    'src',
    'content',
    type === 'project' ? 'projects' : 'notes',
  );
  fs.mkdirSync(targetDir, { recursive: true });

  const targetFile = path.join(targetDir, `${slug}.mdx`);
  if (fs.existsSync(targetFile)) {
    console.error(`[scaffold] File already exists: ${path.relative(ROOT_DIR, targetFile)}`);
    process.exit(1);
  }

  const content =
    type === 'project'
      ? buildProjectTemplate({ slug, order: computeNextProjectOrder(targetDir) })
      : buildNoteTemplate({ slug, date: formatLocalDate() });

  fs.writeFileSync(targetFile, content, 'utf-8');
  console.log(`✓ Created ${path.relative(ROOT_DIR, targetFile)}`);
  if (type === 'note') {
    console.log('  Tip: Created with draft: true (visible in npm run dev). Set draft: false to publish.');
  } else {
    console.log('  Tip: Edit frontmatter to appear on the homepage; add prose body to unlock /projects/' + slug);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
