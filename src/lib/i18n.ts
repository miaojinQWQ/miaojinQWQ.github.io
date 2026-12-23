import type { SiteLang } from './types';

export interface Dictionary {
  topNav: {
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
      scrollHint: string;
      acts: [string, string, string, string];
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
      mdxSlotLabel: string;
    };
    caseStudies: Record<
      string,
      {
        indexTag: string;
        context: string;
        architecture: string;
        architectureStages?: { step: string; title: string; detail: string }[];
        stack: string[];
        deliverable: string;
      }
    >;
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
    tierNames: Record<number, string>;
    statusLabels: Record<string, string>;
    bridgeEyebrow: string;
    bridgeTitle: string;
    bridgeSubtitle: string;
    bridgeCta: string;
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
  index: {
    eyebrow: string;
    lead: string;
    enterSandbox: string;
    enterAether: string;
    note: string;
  };
}

export const DICTIONARY: Record<SiteLang, Dictionary> = {
  zh: {
    topNav: {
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
      toggleToDarkAria: '切换为纯黑背景',
      toggleToLightAria: '切换为画廊纯白背景',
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
      placeholder: '输入指令：切换形态、纯黑/纯白、中英文或跳转章节…',
      placeholderOrderOnly: '输入指令：切换纯黑/米白、中英文或跳转章节…',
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
        jumpCh2: 'ORDER · 02 3D AI Agent 盲审引擎',
        jumpCh3: 'ORDER · 03 ATX PC 硬件 CAD 爆炸',
        jumpIndex: 'ORDER · 04 代表项目案例库',
        jumpAbout: 'ORDER · 履历坐标与能力图谱',
        jumpConnect: 'ORDER · 联系与合作交流',
        jumpNotes: 'ORDER · 技术笔记与排坑专栏 (/notes)',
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
      hero: {
        manifesto: '用工程自动化放大科研精度，用底层原理理解软硬件系统。',
        bio: '华南农业大学材料科学与工程本科在读（广州）。横跨手套箱电化学实验、ORCA / CP2K 第一性原理计算、多智能体超算流水线与桌面硬件底层维护。',
        githubLabel: 'GitHub',
        copyEmailLabel: '复制邮箱',
        copiedLabel: '已复制',
        scrollCue: '向下滑动 · 启动模型接力',
      },
      relayRuler: ['00 PROFILE', '01 COIN → DFT', '02 AGENT AUDIT', '03 SUPER ASSEMBLY'],
      oneShot: {
        scrollHint: '向下滚动 · 穿透宏观至原子尺度',
        acts: ['01 MACRO', '02 EXPLODED', '03 DIVE-IN', '04 DFT LATTICE'],
        layers: {
          housing: '外封装壳体',
          cathode: '正极活性体系',
          separator: '隔膜与电解液界面',
          anode: '负极与集流体系',
          base: '底壳与力学封装',
        },
        layersSub: {
          housing: 'Cell Housing',
          cathode: 'Active Cathode',
          separator: 'Interphase & Separator',
          anode: 'Anode & Collector',
          base: 'Structural Base',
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
        audit: '5-STEP PERIODIC AUDIT CORRIDOR',
        hpc: 'COMPUTE CORE · HPC / SLURM EXECUTION',
        guardLabel: 'submit_guard',
        triadNodes: ['AGENT · BUILDER', 'AGENT · CRITIC A', 'AGENT · CRITIC B'],
        triadNodesShort: ['BUILDER', 'CRITIC A', 'CRITIC B'],
        specFreezeTag: 'SPEC FROZEN · v1.0',
        defectTag: '[INTERCEPTED · VACUUM LRC / IMAGE CLASH]',
        defectTagShort: '[INTERCEPTED · GEOM / PHYS]',
        verifiedTag: '[5/5 VERIFIED]',
        arbitrationTag: 'PAW / QE ARBITRATION FALLBACK',
        gates: ['01 SPEC', '02 CONV', '03 GEOM', '04 PHYS', '05 ARCHIVE'],
        pillars: [
          { en: 'Cross-Debate & Spec Freeze', sub: '多 Agent 交叉辩论与口径封板' },
          { en: 'Pre-Flight Cost & Env Guard', sub: '提交前核时预算与环境护栏' },
          { en: '5-Step Periodic Physics Audit', sub: '五步周期性几何与物理自动审计' },
          { en: 'Cross-Engine Verification', sub: '多方法交叉仲裁与血缘归档' },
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
          '01 · 分子顶点汇聚为多 Agent 交叉辩论三角阵',
          '02 · 口径封板 → submit_guard 护栏 → 五步物理光廊扫描',
          '03 · 拦截几何与物理隐患 → 高空抛物线回环重构 → [5/5 VERIFIED]',
          '04 · 全量 5/5 验真总线直连旗舰多核处理器算力核心',
        ],
      },
      hardwareStage: {
        eyebrow: '03 / HARDWARE & ELECTRONICS',
        scrollCaption: '继续向下滚动，触发全屏硬件精准合体与通电自检',
        postReadyTag: 'POST · BIOS READY',
        captions: [
          '01 · CPU 核心居中接力 → 全屏 PC 硬件超精细大散开',
          '02 · 阶段 A · ATX 主板居中托举，处理器沿导轨精准落入 LGA 插槽',
          '03 · 阶段 B · M.2 NVMe 与 4× DDR5 错峰落槽，PCB 总线同步点亮',
          '04 · 阶段 C · 双塔热管压合，三风扇旗舰显卡切入 PCIe x16',
          '05 · 阶段 D · 封盖合体 · POST / BIOS READY 自检点亮与风道建立',
        ],
        callouts: {
          cpu: 'CPU / VRM',
          gpu: 'GPU FIN-STACK',
          ddr5: 'DDR5 BUS',
          bios: 'BIOS / WOL',
        },
        subLabels: {
          cpu: 'LGA 核心 · 双塔热管 · 供电相',
          gpu: '三轴流弯叶 · 密集散热鳍片',
          ddr5: '4× DIMM · 高密度等长走线',
          bios: 'CMOS · 固件调优 · 远程唤醒',
        },
      },
      indexEyebrow: '04 / SELECTED WORKS',
      indexTitle: '代表工作与工程索引',
      indexSubtitle: '跨越第一性原理计算、自动化科研工程与底层硬件实践的代表性沉淀。',
      indexHoverHint: '点击任意条目展开完整项目说明',
      about: {
        eyebrow: 'PROFILE & CAPABILITIES · 履历与能力',
        sectionTitle: '履历坐标与能力图谱',
        pullQuote: '用工程自动化放大科研精度，用底层原理理解软硬件系统。',
        paragraphs: [
          '我是邓成淦，华南农业大学材料科学与工程本科在读（广州）。日常研究横跨湿法/干法电极制备、手套箱扣式电池装配与电化学测试，以及基于 ORCA 6.1 与 CP2K 2023.2 的有限团簇和周期性体系第一性原理（DFT）模拟。',
          '在实验与计算之外，我长期投入多智能体自动化科研流水线、超算 Slurm 作业调度与桌面级计算机硬件维护（校计算机维护队成员）。这几条看似分散的线索其实指向同一个习惯：穿透表层参数，把重复而脆弱的步骤沉淀为严谨、可复现的工程系统。',
        ],
        credentialsHeading: '履历与坐标',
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
            secondary: '多智能体超算审计工作流 · 桌面硬件诊断与 BIOS/固件调优 · 跨网段 Wake-on-LAN 与自托管网络架构',
          },
        ],
        capabilitiesHeading: '能力图谱',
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
        visualEvidence: '视觉实证',
        deepDive: '完整工程复盘',
        prevProject: '上一代表项目',
        nextProject: '下一代表项目',
        expandHint: '展开详情',
        collapseHint: '收起',
        mdxSlotLabel: '后续将接入完整渲染图与长文笔记。',
      },
      caseStudies: {
        'periodic-dft-audit': {
          indexTag: '01 · 计算化学与超算',
          context:
            '周期性 DFT 计算核时成本高、软件环境与物理参数高度耦合；单一模型生成的输入文件极易隐蔽遗漏截断能与基组口径、周期镜像防撞距离、真空层偶极校正、BSSE 规则或 SCF 收敛判据，导致无效排队与不可复现结果。',
          architecture:
            '围绕 CP2K 2023.2 与 Slurm 超算集群打造四阶段对抗式工程管线，将经验化的口头复核沉淀为可机检、可阻断、可追溯的自动化闭环：',
          architectureStages: [
            {
              step: '01',
              title: '交叉辩论与双盲口径封板',
              detail: '引入 Builder / Critic A / Critic B 异构多 Agent 交叉质询与双盲对标协议，在起算前统一泛函、基组、色散与收敛阈值并锁定版本化 Spec。',
            },
            {
              step: '02',
              title: '提交前防烧钱护栏（submit_guard）',
              detail: '在投递 Slurm 队列前强制校验核时预算上限、节点配额、环境变量与输入文件完整性，从源头阻断配置误写与异常作业烧机。',
            },
            {
              step: '03',
              title: '五步周期性物理自动审计（check_cp2k）',
              detail: '作业产出后自动逐层体检：01 SPEC 身份口径 → 02 CONV 收敛判据 → 03 GEOM 周期几何与镜像防撞 → 04 PHYS 截断能/BSSE/真空偶极与色散规则 → 05 ARCHIVE 算术复核。',
            },
            {
              step: '04',
              title: '跨引擎仲裁与血缘归档',
              detail: '针对边界敏感体系预留 PAW / QE 跨引擎三方仲裁备选通道，并自动固化参数哈希、审计日志与输入输出血缘清单。',
            },
          ],
          stack: [
            'CP2K 2023.2',
            'Slurm HPC',
            'Multi-Agent Cross-Debate',
            'submit_guard',
            'check_cp2k (5-Step)',
            'PAW / QE Cross-Check',
            'Lineage Archive',
          ],
          deliverable:
            '多智能体交叉辩论与口径封板规范、submit_guard 提交前核时与环境护栏脚本、check_cp2k 五步周期性物理验收工具链与全流程可追溯血缘归档体系。',
        },
        'zn-i2-orca-kit': {
          indexTag: '02 · 团簇计算与工具链',
          context:
            '水系锌碘电池中多碘化物宿主体筛选涉及多组有限团簇吸附构型，手动准备输入、解析能量与校验收敛极易出错且难以复现。',
          architecture:
            '围绕 16 组宿主体-碘物种吸附体系开展 ORCA 6.1 有限团簇计算，将输入模板生成、作业校验与结果后处理封装为结构清晰的 Python CLI 工具链并配齐单元测试。',
          stack: ['ORCA 6.1', 'Python CLI', 'Zero-Dependency', 'Unit Tests', 'Zn–I₂ Batteries'],
          deliverable: 'orca-cluster-kit 零依赖命令行工具包与标准化计算工作流。',
        },
        'hrtem-fft-blender': {
          indexTag: '03 · 表征分析与可视化',
          context:
            '传统高分辨透射电镜晶面间距标注与科研机理示意图高度依赖手工操作，测量一致性与视觉表达效率难以兼顾。',
          architecture:
            '开发基于 Python FFT 的 HRTEM 晶格条纹定量分析与标注工具，并结合 Blender 程序化 bpy 脚本自动化生成发表级三维机理渲染场景。',
          stack: ['Python', 'FFT Analysis', 'HRTEM', 'Blender bpy', 'Scientific Rendering'],
          deliverable: '可复用的晶格条纹 FFT 定量标注工具与程序化 Blender 机理渲染脚本。',
        },
        'hardware-ops-notes': {
          indexTag: '04 · 硬件架构与网络',
          context:
            '跨校区科研协作与日常主机维护中，频繁面临桌面硬件故障排查、远程唤醒稳定性以及多端接口路由监控需求。',
          architecture:
            '沉淀高校计算机维护实战诊断方法，搭建跨城 Wake-on-LAN 远程唤醒链路与自托管 API 网关监控方案，配合桌面端自动化工具链保障长期稳定运行。',
          stack: ['Hardware Diagnostics', 'BIOS & Firmware', 'Wake-on-LAN', 'Self-Hosted Routing', 'Desktop Automation'],
          deliverable: '硬件排障与固件调优实践笔记、远程唤醒与自托管网关运维方案。',
        },
      },
      connect: {
        eyebrow: '05 / CONNECT & COLLABORATION',
        title: '开放交流，欢迎联系。',
        desc: '欢迎围绕电化学与第一性原理计算、AI 科研自动化流水线，以及计算机硬件与底层网络工程展开探讨或协作。',
        copyEmail: '复制邮箱',
        copiedEmail: '已复制到剪贴板',
        openMail: '直接发邮件',
        visitGithub: '访问 GitHub',
        aetherPrompt: '另一面：光影、声学评测与游戏美学',
        aetherCta: '进入 AETHER（淼金QWQ）',
      },
      tierNames: {
        1: 'TIER 01',
        2: 'TIER 02',
        3: 'TIER 03',
      },
      statusLabels: {
        'In Progress': '进行中',
        Completed: '已完成',
        Ongoing: '持续维护',
      },
      bridgeEyebrow: 'PHASE TRANSITION',
      bridgeTitle: '进入另一重维度',
      bridgeSubtitle: '离开克制的学术秩序，步入新海诚暮色天空下的无边界精神空间。',
      bridgeCta: '进入 AETHER',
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
      emptyManifestoProd: '个人信条与欣赏的品牌将在 persona.yaml 填写完成后自然浮现。',
      devFootnote: 'DEV · 待在 persona.yaml 补充',
      returnEyebrow: 'RETURN TO ORDER',
      returnTitle: '回归精密的秩序与留白',
      returnCta: '返回 ORDER',
    },
    index: {
      eyebrow: 'PHASE TRANSITION · DUAL-MODE HOMEPAGE',
      lead: 'V2 无边界极简画廊与电影感精神空间样板间已就绪，请直接进入 /sandbox 体验两种截然不同的浏览维度。',
      enterSandbox: '进入 /sandbox · ORDER',
      enterAether: '以 AETHER 形态进入',
      note: '支持 ?mode=aether URL 直达 · 无闪烁首屏 · View Transitions 径向相变',
    },
  },
  en: {
    topNav: {
      orderLinks: [
        { id: 'order-hero', label: 'Overview' },
        { id: 'order-dft', label: 'Research & Eng' },
        { id: 'order-profile', label: 'Profile & Skills' },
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
      toggleToDarkAria: 'Switch to pure black canvas',
      toggleToLightAria: 'Switch to gallery pure white canvas',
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
      placeholder: 'Type to switch mode, palette, language, or jump to a chapter…',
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
        jumpCh2: 'ORDER · 02 3D AI Agent Audit Engine',
        jumpCh3: 'ORDER · 03 ATX PC Hardware CAD Explosion',
        jumpIndex: 'ORDER · 04 Selected Works Archive',
        jumpAbout: 'ORDER · Credentials & Capability Map',
        jumpConnect: 'ORDER · Connect & Collaboration',
        jumpNotes: 'ORDER · Technical Notes Column (/notes)',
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
      hero: {
        manifesto: 'Amplifying research precision through engineered automation, and understanding software and hardware from first principles.',
        bio: 'Undergraduate researcher in Materials Science & Engineering at South China Agricultural University (Guangzhou). Working across glovebox electrochemistry, ORCA / CP2K first-principles DFT, multi-agent HPC workflows, and low-level PC hardware.',
        githubLabel: 'GitHub',
        copyEmailLabel: 'Copy email',
        copiedLabel: 'Copied',
        scrollCue: 'Scroll to begin the 3D relay',
      },
      relayRuler: ['00 PROFILE', '01 COIN → DFT', '02 AGENT AUDIT', '03 SUPER ASSEMBLY'],
      oneShot: {
        scrollHint: 'Scroll to descend into atomic scale',
        acts: ['01 MACRO', '02 EXPLODED', '03 DIVE-IN', '04 DFT LATTICE'],
        layers: {
          housing: 'Cell Housing',
          cathode: 'Active Cathode',
          separator: 'Interphase & Separator',
          anode: 'Anode & Collector',
          base: 'Structural Base',
        },
        layersSub: {
          housing: 'Outer Bevel & Seal',
          cathode: 'Dive-In Target Layer',
          separator: 'Porous Membrane',
          anode: 'Current Collector',
          base: 'Tension Wave Base',
        },
        act2Eyebrow: '01 / COIN CELL ARCHITECTURE',
        act2Title: 'Engineered from Glovebox Assembly',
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
        audit: '5-STEP PERIODIC AUDIT CORRIDOR',
        hpc: 'COMPUTE CORE · HPC / SLURM EXECUTION',
        guardLabel: 'submit_guard',
        triadNodes: ['AGENT · BUILDER', 'AGENT · CRITIC A', 'AGENT · CRITIC B'],
        triadNodesShort: ['BUILDER', 'CRITIC A', 'CRITIC B'],
        specFreezeTag: 'SPEC FROZEN · v1.0',
        defectTag: '[INTERCEPTED · VACUUM LRC / IMAGE CLASH]',
        defectTagShort: '[INTERCEPTED · GEOM / PHYS]',
        verifiedTag: '[5/5 VERIFIED]',
        arbitrationTag: 'PAW / QE ARBITRATION FALLBACK',
        gates: ['01 SPEC', '02 CONV', '03 GEOM', '04 PHYS', '05 ARCHIVE'],
        pillars: [
          { en: 'Cross-Debate & Spec Freeze' },
          { en: 'Pre-Flight Cost & Env Guard' },
          { en: '5-Step Periodic Physics Audit' },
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
          '01 · Molecular vertices coalesce into the adversarial debate triad',
          '02 · Spec freeze → submit_guard → 5-step periodic physics corridor',
          '03 · Geometry & physics hazard caught → parabolic return → [5/5 VERIFIED]',
          '04 · Verified 5/5 multi-lane buses drive the 3D compute processor',
        ],
      },
      hardwareStage: {
        eyebrow: '03 / HARDWARE & ELECTRONICS',
        scrollCaption: 'Scroll to trigger full-screen precision Super Assembly & POST ignition',
        postReadyTag: 'POST · BIOS READY',
        captions: [
          '01 · Compute CPU relay center-lock → Full-screen exploded CAD showcase',
          '02 · Phase A · ATX PCB glides center & CPU drops onto LGA socket',
          '03 · Phase B · M.2 NVMe & 4× DDR5 staggered snap with PCB bus ignition',
          '04 · Phase C · Dual-tower cooler press & triple-fan GPU docks PCIe x16',
          '05 · Phase D · Top cover closure · POST / BIOS READY & thermal airflow',
        ],
        callouts: {
          cpu: 'CPU / VRM',
          gpu: 'GPU FIN-STACK',
          ddr5: 'DDR5 BUS',
          bios: 'BIOS / WOL',
        },
        subLabels: {
          cpu: 'LGA Die · Dual-Tower · VRM Phases',
          gpu: 'Triple Curved-Blade · Fin Array',
          ddr5: '4× DIMM · Signal Bus Traces',
          bios: 'CMOS · Firmware · Remote Wake',
        },
      },
      indexEyebrow: '04 / SELECTED WORKS',
      indexTitle: 'Selected Works',
      indexSubtitle: 'Representative work spanning first-principles computation, automated research engineering, and low-level hardware craft.',
      indexHoverHint: 'Select any entry to expand structured case details',
      about: {
        eyebrow: 'PROFILE & CAPABILITIES',
        sectionTitle: 'Credentials & Capability Map',
        pullQuote: 'Amplifying research precision through engineered automation, and understanding software and hardware from first principles.',
        paragraphs: [
          'I am Chenggan Deng, an undergraduate researcher in Materials Science & Engineering at South China Agricultural University (Guangzhou). My work spans wet and dry electrode fabrication, glovebox coin-cell assembly, and electrochemical testing alongside finite-cluster (ORCA 6.1) and periodic (CP2K 2023.2) first-principles DFT modeling.',
          'Beyond the lab bench and compute cluster, I design rule-driven multi-agent HPC workflows and maintain desktop PC hardware with the SCAU Computer Maintenance Team. These threads share one habit: looking past surface parameters and turning fragile, repetitive steps into rigorous, reproducible systems.',
        ],
        credentialsHeading: 'Credentials & Coordinates',
        credentials: [
          {
            label: 'Education',
            primary: 'South China Agricultural University · B.Eng. Candidate in Materials Science & Engineering',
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
            secondary: 'Multi-agent Slurm audit pipelines · PC diagnostics & BIOS/firmware tuning · Cross-city Wake-on-LAN & self-hosted routing',
          },
        ],
        capabilitiesHeading: 'Capability Map',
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
        backToProjects: 'Back to Selected Works',
        visualEvidence: 'Visual Evidence',
        deepDive: 'Full Engineering Breakdown',
        prevProject: 'Previous Work',
        nextProject: 'Next Work',
        expandHint: 'Expand',
        collapseHint: 'Collapse',
        mdxSlotLabel: 'Reserved for full renders and MDX essays.',
      },
      caseStudies: {
        'periodic-dft-audit': {
          indexTag: '01 · COMPUTATIONAL / HPC',
          context:
            'Periodic DFT calculations carry steep compute budgets and tightly coupled physical settings. Single-model input generation frequently overlooks cutoff consistency, periodic image-clash clearance, vacuum dipole corrections, BSSE rules, or SCF convergence criteria, risking wasted HPC queue hours and non-reproducible results.',
          architecture:
            'Architected a four-stage adversarial engineering pipeline on CP2K 2023.2 and Slurm HPC, turning ad-hoc manual review into a deterministic, blockable, and auditable closed loop:',
          architectureStages: [
            {
              step: '01',
              title: 'Cross-Debate & Double-Blind Spec Freeze',
              detail: 'Heterogeneous Builder / Critic A / Critic B agents cross-examine modeling choices under double-blind review, locking functionals, basis sets, dispersion, and thresholds into a versioned spec prior to runs.',
            },
            {
              step: '02',
              title: 'Pre-Flight Guardrail (submit_guard)',
              detail: 'Enforces core-hour budgets, partition/resource ceilings, environment readiness, and input integrity checks right before Slurm submission to prevent runaway jobs.',
            },
            {
              step: '03',
              title: '5-Step Periodic Physics Audit (check_cp2k)',
              detail: 'Automated post-run inspection across 01 SPEC identity → 02 CONV SCF/geometry convergence → 03 GEOM periodic image-clash clearance → 04 PHYS cutoff/BSSE/vacuum dipole & dispersion rules → 05 ARCHIVE arithmetic check.',
            },
            {
              step: '04',
              title: 'Cross-Engine Arbitration & Lineage Archive',
              detail: 'Maintains a PAW / QE cross-engine arbitration fallback for sensitive edge cases while archiving parameter hashes, audit reports, and full input-output provenance.',
            },
          ],
          stack: [
            'CP2K 2023.2',
            'Slurm HPC',
            'Multi-Agent Cross-Debate',
            'submit_guard',
            'check_cp2k (5-Step)',
            'PAW / QE Cross-Check',
            'Lineage Archive',
          ],
          deliverable:
            'Multi-agent blind-audit & spec-freeze protocol, pre-flight submit_guard cost/env gate, 5-step check_cp2k automated physics verifier, and provenance-tracked archival toolchain.',
        },
        'zn-i2-orca-kit': {
          indexTag: '02 · COMPUTATIONAL / CLI',
          context:
            'Screening polyiodide host adsorption in aqueous Zn–I₂ batteries spans many cluster configurations where manual input preparation and parsing are error-prone and hard to reproduce.',
          architecture:
            'Completed a 16-system host–iodine finite-cluster adsorption study in ORCA 6.1 and packaged input generation, validation, and post-processing into a zero-dependency Python CLI toolkit with unit tests.',
          stack: ['ORCA 6.1', 'Python CLI', 'Zero-Dependency', 'Unit Tests', 'Zn–I₂ Batteries'],
          deliverable: 'orca-cluster-kit zero-dependency CLI toolkit and reproducible adsorption workflow.',
        },
        'hrtem-fft-blender': {
          indexTag: '03 · IMAGING / VISUAL',
          context:
            'Manual HRTEM lattice-fringe spacing measurement and schematic scientific figure creation often struggle to balance quantitative consistency with visual clarity.',
          architecture:
            'Developed a Python FFT toolkit for quantitative HRTEM lattice-fringe annotation alongside procedural Blender (bpy) scripts for publication-grade 3D mechanism renders.',
          stack: ['Python', 'FFT Analysis', 'HRTEM', 'Blender bpy', 'Scientific Rendering'],
          deliverable: 'Reusable FFT lattice-spacing annotation toolkit and procedural Blender rendering scripts.',
        },
        'hardware-ops-notes': {
          indexTag: '04 · HARDWARE / INFRA',
          context:
            'Cross-campus research and daily workstation upkeep require dependable fault isolation, reliable remote wake paths, and observable multi-endpoint routing.',
          architecture:
            'Documented campus PC repair diagnostics alongside cross-city Wake-on-LAN infrastructure, self-hosted API gateway monitoring, and desktop automation tooling.',
          stack: ['Hardware Diagnostics', 'BIOS & Firmware', 'Wake-on-LAN', 'Self-Hosted Routing', 'Desktop Automation'],
          deliverable: 'Practical diagnostics notes, remote-wake architecture, and self-hosted gateway tooling.',
        },
      },
      connect: {
        eyebrow: '05 / CONNECT & COLLABORATION',
        title: 'Open to thoughtful exchange & collaboration.',
        desc: 'Always glad to connect on computational electrochemistry, AI research automation pipelines, or desktop hardware and low-level networking engineering.',
        copyEmail: 'Copy email',
        copiedEmail: 'Copied to clipboard',
        openMail: 'Send email',
        visitGithub: 'Visit GitHub',
        aetherPrompt: 'The counterpart: twilight cinema, audio notes & games',
        aetherCta: 'Enter AETHER (淼金QWQ)',
      },
      tierNames: {
        1: 'TIER 01',
        2: 'TIER 02',
        3: 'TIER 03',
      },
      statusLabels: {
        'In Progress': 'In Progress',
        Completed: 'Completed',
        Ongoing: 'Ongoing',
      },
      bridgeEyebrow: 'PHASE TRANSITION',
      bridgeTitle: 'Enter Another Dimension',
      bridgeSubtitle: 'Step away from restrained precision into a borderless dusk sky.',
      bridgeCta: 'Enter AETHER',
    },
    notes: {
      eyebrow: 'NOTES · TECHNICAL & RESEARCH LOG',
      title: 'Engineering & Research Notes',
      subtitle: 'Obsidian-authored notes on first-principles DFT, multi-agent HPC engineering, and hardware troubleshooting.',
      filterAll: 'All',
      emptyTitle: 'Notes Archive Preparing',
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
      originalLangHint: 'Article body authored primarily in Chinese.',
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
      emptyManifestoProd: 'Personal principles and admired brands will emerge once completed in persona.yaml.',
      devFootnote: 'DEV · Fill in persona.yaml',
      returnEyebrow: 'RETURN TO ORDER',
      returnTitle: 'Return to Precision & Stillness',
      returnCta: 'Return ORDER',
    },
    index: {
      eyebrow: 'PHASE TRANSITION · DUAL-MODE HOMEPAGE',
      lead: 'The V2 borderless gallery and cinematic space showcase is ready. Open /sandbox to experience both distinct dimensions.',
      enterSandbox: 'Open /sandbox · ORDER',
      enterAether: 'Enter AETHER Mode',
      note: 'Supports ?mode=aether URL entry · Zero-FOUC boot · Radial View Transitions',
    },
  },
};

export function getDictionary(lang: SiteLang): Dictionary {
  return DICTIONARY[lang];
}
