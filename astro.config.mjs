import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

function hasPublishedNotes() {
  const notesDir = path.resolve(process.cwd(), 'src/content/notes');
  if (!fs.existsSync(notesDir)) return false;
  for (const file of fs.readdirSync(notesDir)) {
    if (!/\.mdx?$/i.test(file)) continue;
    const raw = fs.readFileSync(path.join(notesDir, file), 'utf-8');
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!fm) continue;
    if (!/^\s*draft\s*:\s*true\s*$/m.test(fm[1])) {
      return true;
    }
  }
  return false;
}

const includeNotesInSitemap = hasPublishedNotes();

export default defineConfig({
  site: 'https://miaojinqwq.github.io',
  integrations: [
    react(),
    mdx(),
    sitemap({
      filter: (page) => {
        if (page.endsWith('/sandbox/')) return false;
        if (!includeNotesInSitemap && page.endsWith('/notes/')) return false;
        return true;
      },
    }),
  ],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark-high-contrast',
      },
      defaultColor: false,
      wrap: false,
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
