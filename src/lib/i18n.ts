import type { SiteLang } from './types';

export interface Dictionary {
  topNav: {
    navAria: string;
    skipToMain: string;
    orderLinks: { id: string; label: string }[];
    aetherLinks: { id: string; label: string }[];
    enterAether: string;
    enterOrder: string;
    enterAetherAria: string;
    enterOrderAria: string;
    toggleToDarkAria: string;
    toggleToLightAria: string;
    langAria: string;
    cmdAria: string;
    mobileMenuAria: string;
    githubAria: string;
    emailCopyAria: string;
    emailCopiedToast: string;
    notesLabel: string;
  };
  commandPalette: {
    title: string;
    placeholder: string;
    placeholderOrderOnly: string;
    closeAria: string;
    emptyText: string;
    footerHint: string;
    groups: {
      mode: string;
      theme: string;
      lang: string;
      jump: string;
    };
    actions: {
      toggleMode: string;
      toOrder: string;
      toAether: string;
      themeLight: string;
      themeDark: string;
      themeSystem: string;
      langZh: string;
      langEn: string;
      jumpCh0: string;
      jumpCh1: string;
      jumpCh2: string;
      jumpCh3: string;
      jumpIndex: string;
      jumpAbout: string;
      jumpConnect: string;
      jumpNotes: string;
      copyEmail: string;
      openGithub: string;
      jumpAetherOpening: string;
      jumpAetherFilmstrip: string;
      jumpAetherManifesto: string;
    };
    activeTag: string;
  };
  order: {
    identityEyebrowPrefix: string;
    relayRulerAria: string;
    hero: {
      manifesto: string;
      bio: string;
      githubLabel: string;
      copyEmailLabel: string;
      copiedLabel: string;
      scrollCue: string;
    };
    relayRuler: [string, string, string, string];
    oneShot: {
      layers: {
        housing: string;
        cathode: string;
        separator: string;
        anode: string;
        base: string;
      };
      layersSub: {
        housing: string;
        cathode: string;
        separator: string;
        anode: string;
        base: string;
      };
      act2Eyebrow: string;
      act2Title: string;
      act2Desc: string;
      act4Eyebrow: string;
      act4Title: string;
      act4SchematicTag: string;
      capabilityMatrix: {
        title: string;
        subtitle: string;
        desc: string;
      }[];
    };
    agentStage: {
      eyebrow: string;
      local: string;
      audit: string;
      hpc: string;
      guardLabel: string;
      triadNodes: [string, string, string];
      triadNodesShort: [string, string, string];
      specFreezeTag: string;
      defectTag: string;
      defectTagShort: string;
      verifiedTag: string;
      arbitrationTag: string;
      gates: [string, string, string, string, string];
      pillars: { en: string; sub?: string }[];
      telemetrySteps: [string, string, string, string, string];
      telemetryStatuses: [string, string, string, string, string];
      captions: [string, string, string, string];
    };
    hardwareStage: {
      eyebrow: string;
      scrollCaption: string;
      postReadyTag: string;
      captions: [string, string, string, string, string];
      callouts: {
        cpu: string;
        gpu: string;
        ddr5: string;
        bios: string;
      };
      subLabels: {
        cpu: string;
        gpu: string;
        ddr5: string;
        bios: string;
      };
    };
    indexEyebrow: string;
    indexTitle: string;
    indexSubtitle: string;
    indexHoverHint: string;
    about: {
      eyebrow: string;
      sectionTitle: string;
      pullQuote: string;
      paragraphs: [string, string];
      credentialsHeading: string;
      credentials: { label: string; primary: string; secondary: string }[];
      capabilitiesHeading: string;
      capabilities: { index: string; title: string; items: string[] }[];
      contactStrip: {
        githubLabel: string;
        copyEmailLabel: string;
        copiedLabel: string;
        cvLabel: string;
      };
    };
    caseStudyLabels: {
      context: string;
      architecture: string;
      methodology: string;
      stack: string;
      deliverable: string;
      repoLink: string;
      readFullCase: string;
      backToProjects: string;
      visualEvidence: string;
      deepDive: string;
      prevProject: string;
      nextProject: string;
      expandHint: string;
      collapseHint: string;
    };
    connect: {
      eyebrow: string;
      title: string;
      desc: string;
      copyEmail: string;
      copiedEmail: string;
      openMail: string;
      visitGithub: string;
      aetherPrompt: string;
      aetherCta: string;
    };
  };
  notes: {
    eyebrow: string;
    title: string;
    subtitle: string;
    filterAll: string;
    emptyTitle: string;
    emptyDesc: string;
    backHome: string;
    backToList: string;
    tocTitle: string;
    readingTimeSuffix: string;
    updatedPrefix: string;
    draftTag: string;
    prevNote: string;
    nextNote: string;
    copyCode: string;
    copiedCode: string;
    originalLangHint: string;
  };
  aether: {
    englishNotice: string;
    scrollCue: string;
    musicPrefix: string;
    musicCycleHint: string;
    pauseSky: string;
    resumeSky: string;
    filmstripEyebrow: string;
    filmstripTitle: string;
    filmstripHint: string;
    filterAll: string;
    filterAnime: string;
    prevSlideAria: string;
    nextSlideAria: string;
    emptyAudioProd: string;
    manifestoEyebrow: string;
    manifestoTitle: string;
    voiceBeats: [string, string];
    brandsHeading: string;
    emptyManifestoProd: string;
    devFootnote: string;
    returnEyebrow: string;
    returnTitle: string;
    returnCta: string;
  };
}

export const DICTIONARY: Record<SiteLang, Dictionary> = {
  zh: {
    topNav: {
      navAria: '主导航',
      skipToMain: '跳至正文内容',
      orderLinks: [
        { id: 'order-hero', label: '概览' },
        { id: 'order-dft', label: '科研与工程' },
        { id: 'order-profile', label: '履历与能力' },
        { id: 'order-index', label: '代表项目' },
        { id: 'order-connect', label: '联系' },
      ],
      aetherLinks: [
        { id: 'aether-opening', label: '天色' },
        { id: 'aether-filmstrip', label: '长廊' },
        { id: 'aether-manifesto', label: '宣言' },
      ],
      enterAether: 'AETHER',
      enterOrder: 'ORDER',
      enterAetherAria: '进入 AETHER 电影感精神空间',
      enterOrderAria: '返回 ORDER 极简学术画廊',
      toggleToDarkAria: '切换为深色主题',
      toggleToLightAria: '切换为浅色主题',
      langAria: '切换中英文语言',
      cmdAria: '打开命令面板（Ctrl/Cmd + K）',
      mobileMenuAria: '打开章节目录与快捷切换',
      githubAria: '打开 GitHub 主页',
      emailCopyAria: '复制联系邮箱',
      emailCopiedToast: '已复制邮箱',
      notesLabel: '笔记',
    },
    commandPalette: {
      title: '全局命令面板',
      placeholder: '输入指令：切换形态、纯黑/米白、中英文或跳转章节…',
      placeholderOrderOnly: '输入指令：切换深色/浅色、中英文或跳转章节…',
      closeAria: '关闭命令面板',
      emptyText: '未找到匹配的指令',
      footerHint: '↑↓ 选择 · ↵ 执行 · Esc 关闭',
      groups: {
        mode: '形态相变',
        theme: '秩序配色',
        lang: '语言',
        jump: '章节直达',
      },
      actions: {
        toggleMode: '相变切换（ORDER ⇄ AETHER）',
        toOrder: 'ORDER · 极简学术画廊',
        toAether: 'AETHER · 电影感精神空间',
        themeLight: '画廊米白（#FAF9F5）',
        themeDark: '极简纯黑（#000000）',
        themeSystem: '跟随系统色板',
        langZh: '简体中文（ZH）',
        langEn: 'English (EN)',
        jumpCh0: 'ORDER · 00 个人名片与扣式电池',
        jumpCh1: 'ORDER · 01 扣式电池 → 分子深空',
        jumpCh2: 'ORDER · 02 多智能体超算审计',
        jumpCh3: 'ORDER · 03 桌面硬件架构装机',
        jumpIndex: 'ORDER · 04 代表工作与项目索引',
        jumpAbout: 'ORDER · 履历背景与能力专长',
        jumpConnect: 'ORDER · 联系与合作交流',
        jumpNotes: 'ORDER · 技术笔记专栏 (/notes)',
        copyEmail: '复制联系邮箱',
        openGithub: '打开 GitHub 主页',
        jumpAetherOpening: 'AETHER · 黄昏开篇',
        jumpAetherFilmstrip: 'AETHER · 评测与影像长廊',
        jumpAetherManifesto: 'AETHER · 理念与品牌宣言',
      },
      activeTag: '当前',
    },
    order: {
      identityEyebrowPrefix: 'ORDER',
      relayRulerAria: '3D 叙事阶段进度',
      hero: {
        manifesto: '用工程自动化放大科研精度，用底层原理理解软硬件系统。',
        bio: '华南农业大学材料科学与工程本科在读（广州）。横跨手套箱电化学实验、ORCA / CP2K 第一性原理计算、多智能体超算流水线与桌面硬件底层维护。',
        githubLabel: 'GitHub',
        copyEmailLabel: '复制邮箱',
        copiedLabel: '已复制',
        scrollCue: '向下滑动 · 开始探索',
      },
      relayRuler: ['00 PROFILE', '01 COIN → DFT', '02 AGENT AUDIT', '03 SYSTEM BUILD'],
      oneShot: {
        layers: {
          housing: '外封装壳体',
          cathode: '正极活性体系',
          separator: '隔膜与电解液界面',
          anode: '负极与集流体系',
          base: '底壳与力学封装',
        },
        layersSub: {
          housing: 'Cell Housing',
          cathode: 'Active Composite Layer',
          separator: 'Separator & Electrolyte',
          anode: 'Anode & Current Collector',
          base: 'Spacer & Wave Spring',
        },
        act2Eyebrow: '01 / COIN CELL ARCHITECTURE',
        act2Title: '从扣式电池装配到微观表征',
        act2Desc: '湿法 / 干法电极制备 · 手套箱扣式电池组装 · 电化学测试',
        act4Eyebrow: '01 / ELECTROCHEMISTRY & FIRST-PRINCIPLES DFT',
        act4Title: '电化学储能与第一性原理计算',
        act4SchematicTag: 'COMPUTATIONAL SCHEMATIC · E(z) & SCF CONVERGENCE',
        capabilityMatrix: [
          {
            title: 'ORCA 6.1',
            subtitle: '有限团簇计算',
            desc: '16 组宿主体-碘物种吸附研究与 orca-cluster-kit 零依赖工具链',
          },
          {
            title: 'CP2K 2023.2',
            subtitle: '周期性第一性原理',
            desc: '面向国家超算互联网的周期性表面吸附与机理建模',
          },
          {
            title: 'Zn–I₂',
            subtitle: '水系锌碘储能体系',
            desc: '从电极构筑到多碘化物宿主体吸附机理与界面调控',
          },
          {
            title: 'HRTEM FFT',
            subtitle: '晶格条纹定量分析',
            desc: '基于 Python FFT 的高分辨透射电镜晶面间距定量标注工具',
          },
          {
            title: 'Blender bpy',
            subtitle: '科研机理可视化',
            desc: '程序化脚本驱动的三维微观结构与发表级机理渲染',
          },
          {
            title: 'Glovebox',
            subtitle: '实验全流程闭环',
            desc: '湿法 / 干法电极制备、手套箱扣式装配与电化学性能测试',
          },
        ],
      },
      agentStage: {
        eyebrow: '02 / AI AGENT WORKFLOWS & HPC QA',
        local: 'ADVERSARIAL DEBATE TRIAD',
        audit: '5-GATE PERIODIC PHYSICS AUDIT',
        hpc: 'COMPUTE CORE · HPC / SLURM EXECUTION',
        guardLabel: 'submit_guard',
        triadNodes: ['AGENT · BUILDER', 'AGENT · CRITIC A', 'AGENT · CRITIC B'],
        triadNodesShort: ['BUILDER', 'CRITIC A', 'CRITIC B'],
        specFreezeTag: 'SPEC FROZEN · v1.0',
        defectTag: '[INTERCEPTED · DIPOLE CORRECTION / PERIODIC-IMAGE OVERLAP]',
        defectTagShort: '[INTERCEPTED · GEOM / PHYS]',
        verifiedTag: '[5/5 VERIFIED]',
        arbitrationTag: 'INDEPENDENT PLANE-WAVE CROSS-CHECK (QE · PAW)',
        gates: ['01 SPEC', '02 CONV', '03 GEOM', '04 PHYS', '05 ARCHIVE'],
        pillars: [
          { en: 'Cross-Debate & Spec Freeze', sub: '多 Agent 交叉辩论与口径封板' },
          { en: 'Pre-Flight Cost & Env Guard', sub: '提交前核时预算与环境护栏' },
          { en: '5-Gate Periodic Physics Audit', sub: '五步周期性几何与物理自动审计' },
          { en: 'Cross-Engine Verification', sub: '独立平面波方法交叉复核与血缘归档' },
        ],
        telemetrySteps: [
          'CROSS-DEBATE',
          'DOUBLE-BLIND SPEC',
          'submit_guard',
          'check_cp2k (5-STEP)',
          'SLURM HPC',
        ],
        telemetryStatuses: [
          'TRIAD DEBATE · BUILDER ⇄ CRITIC A/B',
          'SPEC FROZEN · v1.0 BENCHMARK LOCKED',
          'PRE-FLIGHT · COST & ENV GUARD PASSED',
          'AUDIT GATE 04/05 · PHYS & BSSE CHECK',
          'ALL GATES PASSED · SLURM HPC DISPATCH',
        ],
        captions: [
          '01 · 三异构智能体对建模假设与参数口径交叉质询',
          '02 · 口径封板 → submit_guard 核时与环境预检 → 五步周期物理审计',
          '03 · 拦截周期镜像重叠与偶极设定缺陷 → 回环修订并复核通过（5/5）',
          '04 · 全量验真后的输入作业自动投递至 Slurm 超算集群执行',
        ],
      },
      hardwareStage: {
        eyebrow: '03 / HARDWARE & ELECTRONICS',
        scrollCaption: '继续向下滚动，完成主机系统装配与加电自检',
        postReadyTag: 'POST · BIOS READY',
        captions: [
          '01 · 核心算力处理器就位 → 桌面主机系统拆解视角',
          '02 · 阶段 A · ATX 主板供电与插槽就位，处理器装入 LGA 插槽',
          '03 · 阶段 B · M.2 NVMe 固态与 4× DDR5 内存落槽，高速信号总线连通',
          '04 · 阶段 C · 双塔热管散热器压合，三风扇独立显卡装入 PCIe x16 插槽',
          '05 · 阶段 D · 机箱封盖完成 · POST / BIOS 自检通过，风道稳定建立',
        ],
        callouts: {
          cpu: 'CPU / VRM',
          gpu: 'GPU HEATSINK',
          ddr5: 'DDR5 BUS',
          bios: 'BIOS / WOL',
        },
        subLabels: {
          cpu: 'LGA 插槽 · 双塔风冷 · 供电相',
          gpu: '三风扇 · 密集散热鳍片',
          ddr5: '4× DIMM · 等长信号走线',
          bios: 'UEFI 调优 · 远程唤醒',
        },
      },
      indexEyebrow: '04 / SELECTED WORKS',
      indexTitle: '代表工作与工程索引',
      indexSubtitle: '跨越第一性原理计算、自动化科研工程与底层硬件实践的代表性沉淀。',
      indexHoverHint: '点击任意条目展开完整项目说明',
      about: {
        eyebrow: 'PROFILE & CAPABILITIES · 履历与能力',
        sectionTitle: '履历背景与能力专长',
        pullQuote: '用工程自动化放大科研精度，用底层原理理解软硬件系统。',
        paragraphs: [
          '我是邓成淦，华南农业大学材料科学与工程本科在读（广州）。日常研究横跨湿法/干法电极制备、手套箱扣式电池装配与电化学测试，以及基于 ORCA 6.1 与 CP2K 2023.2 的有限团簇和周期性体系第一性原理（DFT）模拟。',
          '在实验与计算之外，我长期投入多智能体自动化科研流水线、超算 Slurm 作业调度与桌面级计算机硬件维护（校计算机维护队成员）。这些方向共享同一个习惯：透过表面参数看底层机制，把重复而脆弱的步骤沉淀为严谨、可复现的工程系统。',
        ],
        credentialsHeading: '履历背景',
        credentials: [
          {
            label: '教育背景',
            primary: '华南农业大学 · 材料科学与工程（本科在读）',
            secondary: '中国 · 广州',
          },
          {
            label: '科研方向',
            primary: '电化学储能体系表征与第一性原理计算（DFT）',
            secondary: '水系锌碘体系 · ORCA 6.1 团簇计算 · CP2K 2023.2 周期性模拟 · HRTEM FFT 定量分析与 Blender bpy 机理可视化',
          },
          {
            label: '工程与社团',
            primary: '华南农业大学计算机维护队成员',
            secondary: '多智能体超算审计工作流 · 桌面硬件诊断与 BIOS/固件调优 · 跨网段 Wake-on-LAN 与策略路由运维',
          },
        ],
        capabilitiesHeading: '能力专长',
        capabilities: [
          {
            index: '01',
            title: '实验与表征',
            items: [
              '湿法 / 干法电极制备',
              '手套箱扣式电池组装',
              '电化学性能测试流程',
              'HRTEM 晶格条纹定量 FFT 标注',
            ],
          },
          {
            index: '02',
            title: '理论计算与可视化',
            items: [
              'ORCA 6.1 有限团簇吸附计算',
              'CP2K 2023.2 周期性体系建模',
              '水系 Zn–I₂ 宿主体机理分析',
              'Blender (bpy) 程序化科研渲染',
            ],
          },
          {
            index: '03',
            title: 'AI Agent 与软件工程',
            items: [
              '规则约束多智能体管线设计',
              '跨模型盲审与质量审计协议',
              'SCNet 超算 Slurm 作业调度',
              '零依赖 Python CLI 与单元测试',
            ],
          },
          {
            index: '04',
            title: '硬件诊断与网络运维',
            items: [
              'PC 硬件选型装机与故障定位',
              'BIOS 与固件底层参数调优',
              '跨城 Wake-on-LAN 远程唤醒',
              '自托管 API 路由监控与运维',
            ],
          },
        ],
        contactStrip: {
          githubLabel: 'GitHub 主页',
          copyEmailLabel: '复制邮箱',
          copiedLabel: '已复制',
          cvLabel: '简历 PDF',
        },
      },
      caseStudyLabels: {
        context: '背景痛点',
        architecture: '工程架构',
        methodology: '核心方法',
        stack: '关键技术栈',
        deliverable: '交付形态与入口',
        repoLink: '在 GitHub 查看相关代码与动态',
        readFullCase: '阅读完整案例',
        backToProjects: '返回代表工作索引',
        visualEvidence: '图文实证',
        deepDive: '深度复盘',
        prevProject: '上一项目',
        nextProject: '下一项目',
        expandHint: '展开详情',
        collapseHint: '收起',
      },
      connect: {
        eyebrow: '05 / CONNECT & COLLABORATION',
        title: '开放交流，欢迎联系。',
        desc: '欢迎围绕电化学与第一性原理计算、AI 科研自动化流水线，以及桌面硬件与底层网络工程展开探讨或协作。',
        copyEmail: '复制邮箱',
        copiedEmail: '已复制到剪贴板',
        openMail: '直接发邮件',
        visitGithub: '访问 GitHub',
        aetherPrompt: '另一面：光影、声学评测与游戏美学',
        aetherCta: '进入 AETHER',
      },
    },
    notes: {
      eyebrow: 'NOTES · TECHNICAL & RESEARCH LOG',
      title: '技术笔记与排坑记录',
      subtitle: '源自本地 Obsidian 的第一性原理计算、AI Agent 工程与底层硬件长文沉淀。',
      filterAll: '全部',
      emptyTitle: '公开笔记整理中',
      emptyDesc: '目前尚无公开发布的笔记条目；待首篇脱敏笔记发布后，将自动呈现于此并点亮顶部导航入口。',
      backHome: '返回首页',
      backToList: '返回笔记列表',
      tocTitle: '本页目录',
      readingTimeSuffix: '分钟阅读',
      updatedPrefix: '更新于',
      draftTag: 'DEV 草稿',
      prevNote: '上一篇',
      nextNote: '下一篇',
      copyCode: '复制',
      copiedCode: '已复制',
      originalLangHint: '本文正文以中文撰写。',
    },
    aether: {
      englishNotice: '英文导航已启用；AETHER 空间正文默认保持中文原声。',
      scrollCue: '向下步入胶片长廊',
      musicPrefix: 'NOW IN MIND',
      musicCycleHint: '点击切换',
      pauseSky: '暂停天色',
      resumeSky: '恢复天色',
      filmstripEyebrow: 'HORIZONTAL FILMSTRIP',
      filmstripTitle: '评测、游戏与影像长廊',
      filmstripHint: '横向滑览 · 滚轮或拖拽',
      filterAll: '全部',
      filterAnime: '动画与原声',
      prevSlideAria: '向左滚动长廊',
      nextSlideAria: '向右滚动长廊',
      emptyAudioProd: '耳机与声学评测整理中，待后续补充。',
      manifestoEyebrow: 'MANIFESTO',
      manifestoTitle: '理念、审美与欣赏的品牌',
      voiceBeats: [
        '真诚、敏锐、有独立审美与极客幽默感，',
        '拒绝空泛鸡汤和营销号腔调。',
      ],
      brandsHeading: '欣赏的品牌与工程哲学',
      emptyManifestoProd: '个人信条与欣赏的品牌将在后续补充后自然浮现。',
      devFootnote: 'DEV · 待在 persona.yaml 补充',
      returnEyebrow: 'RETURN TO ORDER',
      returnTitle: '回归精密的秩序与留白',
      returnCta: '返回 ORDER',
    },
  },
  en: {
    topNav: {
      navAria: 'Primary navigation',
      skipToMain: 'Skip to main content',
      orderLinks: [
        { id: 'order-hero', label: 'Overview' },
        { id: 'order-dft', label: 'Research' },
        { id: 'order-profile', label: 'Background' },
        { id: 'order-index', label: 'Projects' },
        { id: 'order-connect', label: 'Connect' },
      ],
      aetherLinks: [
        { id: 'aether-opening', label: 'Sky' },
        { id: 'aether-filmstrip', label: 'Filmstrip' },
        { id: 'aether-manifesto', label: 'Manifesto' },
      ],
      enterAether: 'AETHER',
      enterOrder: 'ORDER',
      enterAetherAria: 'Enter AETHER cinematic space',
      enterOrderAria: 'Return to ORDER gallery',
      toggleToDarkAria: 'Switch to dark theme',
      toggleToLightAria: 'Switch to light theme',
      langAria: 'Switch language',
      cmdAria: 'Open Command Palette (Ctrl/Cmd + K)',
      mobileMenuAria: 'Open sections & quick switcher',
      githubAria: 'Open GitHub profile',
      emailCopyAria: 'Copy email address',
      emailCopiedToast: 'Email copied',
      notesLabel: 'Notes',
    },
    commandPalette: {
      title: 'Command Palette',
      placeholder: 'Type to switch mode, theme, language, or jump to a section…',
      placeholderOrderOnly: 'Type to switch theme, language, or jump to a section…',
      closeAria: 'Close command palette',
      emptyText: 'No matching commands',
      footerHint: '↑↓ Select · ↵ Run · Esc Close',
      groups: {
        mode: 'Phase Mode',
        theme: 'Appearance',
        lang: 'Language',
        jump: 'Jump To',
      },
      actions: {
        toggleMode: 'Phase Shift (ORDER ⇄ AETHER)',
        toOrder: 'ORDER · Minimalist Academic Gallery',
        toAether: 'AETHER · Cinematic Spirit Space',
        themeLight: 'Gallery Ivory (#FAF9F5)',
        themeDark: 'Space Black (#000000)',
        themeSystem: 'Follow System Scheme',
        langZh: '简体中文 (ZH)',
        langEn: 'English (EN)',
        jumpCh0: 'ORDER · 00 Profile Card & Coin Cell',
        jumpCh1: 'ORDER · 01 Coin Cell → Molecular Deep Space',
        jumpCh2: 'ORDER · 02 Multi-Agent HPC Audit',
        jumpCh3: 'ORDER · 03 Exploded PC Build',
        jumpIndex: 'ORDER · 04 Selected Work',
        jumpAbout: 'ORDER · Background & Expertise',
        jumpConnect: 'ORDER · Connect & Collaboration',
        jumpNotes: 'ORDER · Notes (/notes)',
        copyEmail: 'Copy Email Address',
        openGithub: 'Open GitHub Profile',
        jumpAetherOpening: 'AETHER · Twilight Opening',
        jumpAetherFilmstrip: 'AETHER · Horizontal Filmstrip',
        jumpAetherManifesto: 'AETHER · Manifesto & Brands',
      },
      activeTag: 'Active',
    },
    order: {
      identityEyebrowPrefix: 'ORDER',
      relayRulerAria: '3D story stage progress',
      hero: {
        manifesto: 'I build automation that makes research more rigorous—and reason about hardware and software from first principles.',
        bio: 'Undergraduate researcher in Materials Science & Engineering at South China Agricultural University (Guangzhou). Working across glovebox electrochemistry, ORCA / CP2K first-principles DFT, multi-agent HPC workflows, and hands-on PC hardware down to the firmware.',
        githubLabel: 'GitHub',
        copyEmailLabel: 'Copy email',
        copiedLabel: 'Copied',
        scrollCue: 'Scroll to explore',
      },
      relayRuler: ['00 PROFILE', '01 COIN → DFT', '02 AGENT AUDIT', '03 SYSTEM BUILD'],
      oneShot: {
        layers: {
          housing: 'Cell Housing',
          cathode: 'Active Cathode',
          separator: 'Separator & Electrolyte',
          anode: 'Anode & Current Collector',
          base: 'Bottom Case',
        },
        layersSub: {
          housing: 'Crimp-Sealed Can & Gasket',
          cathode: 'Active Composite Layer',
          separator: 'Porous Membrane',
          anode: 'Metal Foil Collector',
          base: 'Spacer & Wave Spring',
        },
        act2Eyebrow: '01 / COIN CELL ARCHITECTURE',
        act2Title: 'From Coin-Cell Assembly to Microscale Characterization',
        act2Desc: 'Wet & dry electrode fabrication · Glovebox coin-cell assembly · Electrochemical testing',
        act4Eyebrow: '01 / ELECTROCHEMISTRY & FIRST-PRINCIPLES DFT',
        act4Title: 'Electrochemistry & First-Principles DFT',
        act4SchematicTag: 'COMPUTATIONAL SCHEMATIC · E(z) & SCF CONVERGENCE',
        capabilityMatrix: [
          {
            title: 'ORCA 6.1',
            subtitle: 'Finite-Cluster DFT',
            desc: '16-system host–iodine adsorption study & zero-dependency Python CLI toolkit',
          },
          {
            title: 'CP2K 2023.2',
            subtitle: 'Periodic First-Principles',
            desc: 'Periodic slab & interfacial adsorption modeling on SCNet HPC clusters',
          },
          {
            title: 'Zn–I₂',
            subtitle: 'Aqueous Zn–I₂ Batteries',
            desc: 'Electrode engineering and polyiodide host-adsorption mechanism study',
          },
          {
            title: 'HRTEM FFT',
            subtitle: 'Quantitative Lattice FFT',
            desc: 'Python FFT toolkit for quantitative lattice-fringe spacing annotation',
          },
          {
            title: 'Blender bpy',
            subtitle: 'Scientific Visualization',
            desc: 'Procedural bpy scripts for publication-grade 3D mechanism rendering',
          },
          {
            title: 'Glovebox',
            subtitle: 'End-to-End Fabrication',
            desc: 'Wet & dry electrode prep, glovebox coin-cell assembly & electrochemical testing',
          },
        ],
      },
      agentStage: {
        eyebrow: '02 / AI AGENT WORKFLOWS & HPC QA',
        local: 'ADVERSARIAL DEBATE TRIAD',
        audit: '5-GATE PERIODIC PHYSICS AUDIT',
        hpc: 'COMPUTE CORE · HPC / SLURM EXECUTION',
        guardLabel: 'submit_guard',
        triadNodes: ['AGENT · BUILDER', 'AGENT · CRITIC A', 'AGENT · CRITIC B'],
        triadNodesShort: ['BUILDER', 'CRITIC A', 'CRITIC B'],
        specFreezeTag: 'SPEC FROZEN · v1.0',
        defectTag: '[INTERCEPTED · DIPOLE CORRECTION / PERIODIC-IMAGE OVERLAP]',
        defectTagShort: '[INTERCEPTED · GEOM / PHYS]',
        verifiedTag: '[5/5 VERIFIED]',
        arbitrationTag: 'INDEPENDENT PLANE-WAVE CROSS-CHECK (QE · PAW)',
        gates: ['01 SPEC', '02 CONV', '03 GEOM', '04 PHYS', '05 ARCHIVE'],
        pillars: [
          { en: 'Cross-Debate & Spec Freeze' },
          { en: 'Pre-Flight Cost & Env Guard' },
          { en: '5-Gate Periodic Physics Audit' },
          { en: 'Cross-Engine Verification' },
        ],
        telemetrySteps: [
          'CROSS-DEBATE',
          'DOUBLE-BLIND SPEC',
          'submit_guard',
          'check_cp2k (5-STEP)',
          'SLURM HPC',
        ],
        telemetryStatuses: [
          'TRIAD DEBATE · BUILDER ⇄ CRITIC A/B',
          'SPEC FROZEN · v1.0 BENCHMARK LOCKED',
          'PRE-FLIGHT · COST & ENV GUARD PASSED',
          'AUDIT GATE 04/05 · PHYS & BSSE CHECK',
          'ALL GATES PASSED · SLURM HPC DISPATCH',
        ],
        captions: [
          '01 · Three heterogeneous agents cross-examine the model setup',
          '02 · Spec frozen → submit_guard pre-flight → five-gate physics audit',
          '03 · Geometry/physics defect intercepted, revised, re-verified (5/5)',
          '04 · Verified inputs dispatched to the HPC cluster',
        ],
      },
      hardwareStage: {
        eyebrow: '03 / HARDWARE & ELECTRONICS',
        scrollCaption: 'Keep scrolling to assemble the system and boot to POST',
        postReadyTag: 'POST · BIOS READY',
        captions: [
          '01 · The CPU takes center stage → full exploded view',
          '02 · Phase A · Motherboard in place; CPU seats into the LGA socket',
          '03 · Phase B · M.2 NVMe and 4× DDR5 DIMMs slot in; traces light up',
          '04 · Phase C · Dual-tower air cooler mounted; triple-fan GPU seats in the PCIe x16 slot',
          '05 · Phase D · Case closed · POST passed · airflow established',
        ],
        callouts: {
          cpu: 'CPU / VRM',
          gpu: 'GPU HEATSINK',
          ddr5: 'DDR5 BUS',
          bios: 'BIOS / WOL',
        },
        subLabels: {
          cpu: 'LGA Socket · Dual-Tower Cooler · VRM',
          gpu: 'Triple-Fan · Dense Fin Stack',
          ddr5: '4× DIMM · Length-Matched Traces',
          bios: 'UEFI Tuning · Wake-on-LAN',
        },
      },
      indexEyebrow: '04 / SELECTED WORK',
      indexTitle: 'Selected Work',
      indexSubtitle: 'Representative work spanning first-principles computation, automated research engineering, and hands-on hardware craft.',
      indexHoverHint: 'Select an entry to expand',
      about: {
        eyebrow: 'BACKGROUND & EXPERTISE',
        sectionTitle: 'Background & Expertise',
        pullQuote: 'I build automation that makes research more rigorous—and reason about hardware and software from first principles.',
        paragraphs: [
          'I am Chenggan Deng, an undergraduate researcher in Materials Science and Engineering at South China Agricultural University (SCAU, Guangzhou). My work spans wet and dry electrode fabrication, glovebox coin-cell assembly, and electrochemical testing alongside finite-cluster (ORCA 6.1) and periodic (CP2K 2023.2) first-principles DFT modeling.',
          'What ties these together is a habit: look past the spec sheet to the underlying mechanism, then turn fragile, repetitive steps into reproducible systems—whether in multi-agent Slurm audit pipelines or hands-on desktop PC hardware with the SCAU Computer Maintenance Team.',
        ],
        credentialsHeading: 'Background',
        credentials: [
          {
            label: 'Education',
            primary: 'South China Agricultural University (SCAU) · B.Eng. student in Materials Science and Engineering',
            secondary: 'Guangzhou, China',
          },
          {
            label: 'Research',
            primary: 'Electrochemical Energy Storage & First-Principles DFT',
            secondary: 'Aqueous Zn–I₂ systems · ORCA 6.1 clusters · CP2K 2023.2 periodic slabs · Quantitative HRTEM FFT & Blender bpy visualization',
          },
          {
            label: 'Engineering',
            primary: 'Member, SCAU Computer Maintenance Team',
            secondary: 'Multi-agent Slurm audit pipelines · PC diagnostics & BIOS/firmware tuning · Cross-city Wake-on-LAN & policy-based routing',
          },
        ],
        capabilitiesHeading: 'Expertise',
        capabilities: [
          {
            index: '01',
            title: 'Experiment & Characterization',
            items: [
              'Wet & dry electrode fabrication',
              'Glovebox coin-cell assembly',
              'Electrochemical testing workflows',
              'Quantitative HRTEM lattice FFT',
            ],
          },
          {
            index: '02',
            title: 'Simulation & Visualization',
            items: [
              'ORCA 6.1 finite-cluster DFT',
              'CP2K 2023.2 periodic modeling',
              'Zn–I₂ host–iodine mechanisms',
              'Procedural Blender (bpy) renders',
            ],
          },
          {
            index: '03',
            title: 'AI Agents & Software',
            items: [
              'Rule-driven multi-agent pipelines',
              'Cross-model blind QA protocols',
              'SCNet HPC Slurm automation',
              'Zero-dep Python CLI & unit tests',
            ],
          },
          {
            index: '04',
            title: 'Hardware & Networking',
            items: [
              'PC builds & fault diagnostics',
              'BIOS & firmware-level tuning',
              'Cross-city Wake-on-LAN setup',
              'Self-hosted API gateway routing',
            ],
          },
        ],
        contactStrip: {
          githubLabel: 'GitHub',
          copyEmailLabel: 'Copy email',
          copiedLabel: 'Copied',
          cvLabel: 'CV PDF',
        },
      },
      caseStudyLabels: {
        context: 'Context & Problem',
        architecture: 'System Architecture',
        methodology: 'Core Methodology',
        stack: 'Key Stack',
        deliverable: 'Deliverables & Links',
        repoLink: 'Explore code & updates on GitHub',
        readFullCase: 'Read full case study',
        backToProjects: 'Back to Selected Work',
        visualEvidence: 'Figures',
        deepDive: 'Deep Dive',
        prevProject: 'Previous Project',
        nextProject: 'Next Project',
        expandHint: 'Expand',
        collapseHint: 'Collapse',
      },
      connect: {
        eyebrow: '05 / CONNECT & COLLABORATION',
        title: 'Open to conversations and collaboration.',
        desc: 'Happy to talk computational electrochemistry, AI-driven research automation, or PC hardware and networking.',
        copyEmail: 'Copy email',
        copiedEmail: 'Copied to clipboard',
        openMail: 'Send email',
        visitGithub: 'Visit GitHub',
        aetherPrompt: 'The counterpart: twilight cinema, audio notes & games',
        aetherCta: 'Enter AETHER',
      },
    },
    notes: {
      eyebrow: 'NOTES · TECHNICAL & RESEARCH LOG',
      title: 'Engineering & Research Notes',
      subtitle: 'Obsidian-authored notes on first-principles DFT, multi-agent HPC engineering, and hardware troubleshooting.',
      filterAll: 'All',
      emptyTitle: 'Notes coming soon',
      emptyDesc: 'No public notes have been published yet. Once the first note is marked public, it appears here automatically.',
      backHome: 'Return Home',
      backToList: 'Back to Notes',
      tocTitle: 'On This Page',
      readingTimeSuffix: 'min read',
      updatedPrefix: 'Updated',
      draftTag: 'DEV DRAFT',
      prevNote: 'Previous Note',
      nextNote: 'Next Note',
      copyCode: 'Copy',
      copiedCode: 'Copied',
      originalLangHint: 'This article is written in Chinese.',
    },
    aether: {
      englishNotice: 'English navigation active; AETHER salon copy remains authored in Chinese.',
      scrollCue: 'Scroll into the filmstrip',
      musicPrefix: 'NOW IN MIND',
      musicCycleHint: 'Click to cycle',
      pauseSky: 'Pause sky',
      resumeSky: 'Resume sky',
      filmstripEyebrow: 'HORIZONTAL FILMSTRIP',
      filmstripTitle: 'Reviews & Culture Filmstrip',
      filmstripHint: 'Scroll horizontally · Wheel or drag',
      filterAll: 'All',
      filterAnime: 'Anime & OST',
      prevSlideAria: 'Scroll filmstrip left',
      nextSlideAria: 'Scroll filmstrip right',
      emptyAudioProd: 'Headphone and DAC reviews are being curated.',
      manifestoEyebrow: 'MANIFESTO',
      manifestoTitle: 'Values & Admired Brands',
      voiceBeats: [
        '真诚、敏锐、有独立审美与极客幽默感，',
        '拒绝空泛鸡汤和营销号腔调。',
      ],
      brandsHeading: 'Admired Brands & Engineering Philosophy',
      emptyManifestoProd: 'Personal principles and admired brands will emerge once completed.',
      devFootnote: 'DEV · Fill in persona.yaml',
      returnEyebrow: 'RETURN TO ORDER',
      returnTitle: 'Return to Precision & Stillness',
      returnCta: 'Back to ORDER',
    },
  },
};

export function getDictionary(lang: SiteLang): Dictionary {
  return DICTIONARY[lang];
}
