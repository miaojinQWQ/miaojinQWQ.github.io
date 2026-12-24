# 个人主页维护手册（MAINTENANCE.md）

> 面向未来的自己与协作 AI Agent 的零门槛运维手册。  
> 站点基于 **Astro 5 + React 19 + Tailwind CSS v4 + Astro Content Collections (MDX + Zod) + 插件化 3D 接力引擎** 构建，所有改动均受 Vitest、Astro Check 与 GitHub Actions CI 兜底保护。

---

## 0. 日常本地开发与质检速查

```bash
npm run dev          # 本地热更新预览（会显示 draft: true 的笔记草稿）
npm run test         # 运行 Vitest 防线（时间轴边界、中英字典对齐、隐私洁癖扫描）
npx astro check      # 校验 Astro / MDX / Zod Schema 与 TypeScript 类型
npm run build        # 生成静态生产包 dist/（自动隐藏 draft: true 笔记与裸 [TODO]）
npm run preview      # 启动生产产物本地预览
```

> **提交铁律**：每次改动内容或代码后，运行 `npm run test && npx astro check && npm run build` 全部全绿即可安心推送，GitHub Actions（`.github/workflows/ci.yml`）会在 `main` 分支与 PR 中自动复验同一流水线。

---

## 1. 1 分钟更新个人履历、邮箱、简历 PDF 或新增代表项目

### 1.1 更新个人履历、邮箱与简历 PDF
1. **核心个人事实源**：编辑 `context/persona.yaml`
   - 邮箱：`contacts.order.email`（可直接写成 `you@domain.com`）
   - GitHub：`contacts.order.github`
   - 简历 PDF：将导出好的 PDF 放入 `public/files/Chenggan_Deng_CV.pdf`，再在 `context/persona.yaml` 中将 `contacts.order.cv_pdf` 改为 `"/files/Chenggan_Deng_CV.pdf"`（若文件不存在，页面会自动隐藏简历按钮，绝不出现 404 死链）。
   - 个人简介 / 三梯队科研方向文案：同步更新 `context/persona.yaml` 与 `src/lib/i18n.ts` 的 `zh` / `en` 对应字段。
2. **中英漏翻保护**：修改 `src/lib/i18n.ts` 后运行 `npm run test`，`tests/i18n-parity.test.ts` 会立即拦截任何漏翻字段或空字符串。

### 1.2 3 秒新增一个代表项目
首页「代表工作与工程索引」与 `/projects/[slug]` 详页全部由 `src/content/projects/*.mdx` 驱动，并受 `src/content/config.ts` 的 Zod Schema 强校验：

```bash
npm run new:project -- my-new-project
```

1. 脚本会自动在 `src/content/projects/my-new-project.mdx` 生成带自动递增 `order` 权重与完整中英双语注释的模板。
2. 填写 Frontmatter 中的 `title`、`summary`、`stack`、`details`（背景痛点 / 工程架构 / 核心方法 / 交付形态）。
3. **控制是否出现「阅读完整案例 →」链接**：
   - 若只填写 Frontmatter、正文保持为空（或仅有 `{/* 注释 */}`），首页只展示优雅的展开面板，**自动隐藏跳转链接**，不产生空页。
   - 当你在 Frontmatter 下方写入真实 Markdown / MDX 正文后，首页展开面板会自动点亮 **「阅读完整案例 →」**，跳转至无边框全屏详页 `/projects/my-new-project`。

---

## 2. 把 Obsidian 里的公式 / 排坑笔记直接丢进 `/notes` 发布

`/notes` 专栏原生兼容 Obsidian Markdown 语法，支持 **KaTeX 数学/化学公式**与 **Shiki 双主题代码高亮**（自动跟随 `#000000` 纯黑与 `#FAF9F5` 米白切换，自带一键复制、右侧极细目录与阅读进度条）。

### 操作步骤
1. 一键生成标准草稿文件：
   ```bash
   npm run new:note -- cp2k-bsse-checklist
   ```
2. 用 Obsidian 或编辑器打开 `src/content/notes/cp2k-bsse-checklist.mdx`，直接粘贴你的笔记正文：
   - **行内公式**：使用 `$E_{\text{ads}}$`、`$I_3^-$`
   - **块级公式**：使用 `$$ ... $$`
   - **代码块**：使用标准围栏代码（如 ```` ```python ````、```` ```bash ````、```` ```yaml ````）
   - **推荐分类（`category`）**：`DFT / HPC`、`AI Agents`、`Hardware`、`Engineering`
3. **草稿机制与顶部 `Notes` 自动开关**：
   - 新建笔记默认 `draft: true`，**仅在 `npm run dev` 开发环境可见**，不会被构建进生产包。
   - 确认已脱敏（无真实 IP/端口、无私钥、无未发表原始数据）后，将 `draft: true` 改为 `draft: false`。
   - **自动点亮入口**：当公开文章数为 `0` 时，顶部导航栏与 `⌘K` 命令面板自动隐藏 `Notes` 入口；只要有至少 1 篇 `draft: false` 的文章，顶部 `笔记 / Notes` 入口会自动点亮。

---

## 3. 向已有项目插入真实 Blender 渲染图或 HRTEM 对比图

项目 Schema 预留了零占位框的 `visuals` 字段：数组为空 `[]` 时页面静默不渲染；一旦填入真实图片路径，首页展开面板与 `/projects/[slug]` 详页会自动呈现无边框高清图集。

### 3.1 放置压缩后的图片资源
- 将优化后的 `.webp` / `.avif` / `.png` 放进 `public/media/projects/<slug>/`（严禁直接提交几十 MB 的未压缩原图或视频）。
- 例如：`public/media/projects/hrtem-fft-blender/raw.webp` 与 `annotated.webp`。

### 3.2 在对应项目 `.mdx` 的 `visuals` 中声明
- **单张展示图（Blender 渲染图 / 终端截图）**：
  ```yaml
  visuals:
    - kind: "single"
      src: "/media/projects/periodic-dft-audit/blender-slab.webp"
      alt:
        zh: "Zn–I₂ 周期性表面吸附机理 Blender 渲染图"
        en: "Blender render of Zn–I₂ periodic slab adsorption mechanism"
      caption:
        zh: "图 1 · 程序化 bpy 脚本生成的界面吸附构型。"
        en: "Fig. 1 · Interfacial adsorption geometry rendered via procedural bpy."
      aspect: "16/9" # 可选：16/9 | 4/3 | 3/2 | auto
  ```
- **双图滑动对比（HRTEM 原始图 vs FFT 定量标注）**：
  ```yaml
  visuals:
    - kind: "compare"
      beforeSrc: "/media/projects/hrtem-fft-blender/raw.webp"
      afterSrc: "/media/projects/hrtem-fft-blender/annotated.webp"
      beforeLabel:
        zh: "原始 HRTEM"
        en: "Raw HRTEM"
      afterLabel:
        zh: "FFT 定量标注"
        en: "FFT Annotated"
      alt:
        zh: "HRTEM 晶格条纹处理前后对比"
        en: "Before and after HRTEM lattice-fringe FFT annotation"
      caption:
        zh: "拖动中轴对比原始电镜图像与 Python FFT 晶面间距自动标注。"
        en: "Drag the hairline scrubber to compare raw HRTEM with automated FFT lattice annotation."
  ```

---

## 4. 利用 `src/engine/registry.ts` 插入、替换或重排 3D 一镜到底分镜

3D 接力引擎由 `RelayDirector` + DOM 轨道时间轴（`src/engine/core/timeline.ts`）驱动，**全站不存在全局硬编码百分比**。每个分镜只关心自己的局部进度 `localProgress ∈ [0, 1]`、跨幕权重 `transitionAlpha`、统一色板 `frameState.palette` 与交接棒 `handoff`。

### 三步插入一幕全新 3D 场景（例如插入在 `02` 与 `03` 之间）

1. **新建分镜插件文件**：`src/engine/scenes/02b-crystal-interlude.ts`
   ```ts
   import { project3D } from '../../lib/canvas3d';
   import type { HandoffState, RelayFrameState, RelayScenePlugin } from '../core/types';

   export const crystalInterludeScene: RelayScenePlugin = {
     id: 'crystal-interlude',
     navAnchor: 'order-crystal',
     trackSelector: '[data-relay-scene="crystal-interlude"]',
     trackMode: 'sticky',
     defaultJumpProgress: 0.3,

     render(ctx, frameState, handoff) {
       const { w, h, palette, scene } = frameState;
       if (scene.transitionAlpha <= 0.001) return;

       // 1. 可读取上一幕传来的交接棒（如 handoff.cpuCore / handoff.activeAnchor3D）
       const p = scene.localProgress; // 严格属于 [0, 1]，双向可逆

       // 2. 严禁硬编码颜色：全部从 palette 读取纯黑/米白色板
       ctx.save();
       ctx.globalAlpha = scene.transitionAlpha;
       ctx.strokeStyle = palette.accent;
       ctx.beginPath();
       ctx.arc(w * 0.5, h * 0.5, 40 + p * 80, 0, Math.PI * 2);
       ctx.stroke();
       ctx.restore();

       // 3. 更新交接棒交给下一幕
       handoff.activeAnchor3D = [0, 0, 0];
       handoff.activeScreenAnchor = project3D([0, 0, 0], {
         cx: w * 0.5, cy: h * 0.5, scale: 1, yaw: 0, pitch: 0, fov: 800, camZ: 700,
       });
     },
   };
   ```
2. **注册到单一有序注册表**：打开 `src/engine/registry.ts`，按目标顺序插入 `RELAY_SCENE_REGISTRY`（调换顺序或删除分镜也只需调整该数组）。
3. **放置对应的 DOM 滚动轨道**：在 `src/components/order/OrderUnifiedRelay.tsx` 对应位置加入：
   ```tsx
   <section
     id="order-crystal"
     data-relay-scene="crystal-interlude"
     className="relative z-10 h-[300svh] w-full scroll-mt-12 md:h-[320vh]"
   >
     <div className="pointer-events-none sticky top-0 h-svh w-full overflow-hidden md:h-dvh">
       {/* 该幕文字 HUD（可选） */}
     </div>
   </section>
   ```

4. **设置吸附画面**：在场景插件里加 `pacing`，页面轨道高度用 `trackHeight('<id>')` 自动算出，不必手写。
   - `knots`：`[滚动像素, 动画进度]` 列表，从 `[0, 0]` 到 `[总像素, 1]`。
     画面变化剧烈的进度段多给像素，几乎不动的段少给，过渡才不会忽快忽慢。
   - `beats`：每个 `beat` 是一个吸附点，一次滑动最多前进一个；相邻两个建议相隔 300–660px。
   - `beats[].enter`：从上一个画面过来时怎么播。`sec` 是秒数（建议 1–1.7），`feel` 是速度曲线：
     - `settle`：起步快、收尾长，适合展开、文字浮现；
     - `dive`：先蓄势、中段快，适合镜头推进；
     - `steady`：匀速推进、末尾轻落，适合一步步发生的过程。
   - 三种曲线的参数、触发距离等在 `src/engine/core/scroll-feel.ts` 顶部；触控板惯性的识别在 `src/engine/core/wheel-intent.ts`。

`ResizeObserver` 会自动重新测量并计算所有相邻幕的交接权重；修改后执行 `npm run test` 验证时间轴单调性与无硬编码颜色守卫。

---

## 5. 一键重新激活 `AETHER` 个性空间模式

`AETHER` 模式的所有视觉组件（`src/components/aether/*`）、暮色光影画布、横向胶片长廊、宣言样式与中英词条均已完整保留，仅由集中式特性开关静默封印。

### 重新激活前检查清单
1. **补齐个性化内容**：打开 `context/persona.yaml`，把 `identity.aether`、`contacts.aether` 与 `mode_aether` 中仍带占位提示的条目替换为真实内容（签名、歌单、耳机/数码评测、个人理念与欣赏的品牌）。
2. **可选：接入真实循环视频 / 头像**：
   - 将压缩好的 `.webm` / `.mp4` 与 `.webp` 首帧封面放进 `public/media/`；
   - 在 `context/media_manifest.json` 中把对应条目的 `"status"` 从 `"pending"` 改为 `"ready"`。
3. **打开总开关**：修改 `src/config/features.ts`：
   ```ts
   export const ENABLE_AETHER_MODE = true;
   ```
4. **本地验收**：运行 `npm run test && npx astro check && npm run build && npm run preview`，确认顶部导航呼吸光球、View Transitions 径向相变以及 `/?mode=aether` URL 直达全部丝滑生效。
