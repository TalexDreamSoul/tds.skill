# tds.skill

TalexDreamSoul 的个人协作内核与 Skill 路由中枢（`v2.3.0`）。

核心原则：**模型本身已具备的能力绝不靠长篇规章反复教导**。[`SKILL.md`](SKILL.md) 保持极轻（约 6 KB），只放三样东西：

1. **动手前四自问**：区分「探索赛马（零摩擦多路并行）」与「生产交接（单线闭环与 Bus Factor）」、拉齐物理实测边界、多视角开工前自砍加法、默认直接推进仅对不可逆/硬冲突亮牌对质。
2. **模型猜不到的硬雷区**：授权边界、凭据不回显与云台/桌面工具自主推进（`tds-secret` / `ego-browser` / `agent-desktop`）、防 AI 假绿灯测试红线、飞书 CLI profile 隔离、磁盘 `<10% / 15GB` 防爆与 `-x` 约束、管理系统默认形态、Slidev 默认载体。
3. **按需路由表**：具体专项规范与工具语法全部下沉到 `references/` 或对应外部 Skill，不污染默认上下文。

## 参考（按需读取）

- [`references/web-report.md`](references/web-report.md)：极简交互网页报告与总结页规范（报告默认首选），含两类形态选型、[定量图表模板](assets/web-report/index.html)、内联 SVG 图表、脱敏发布清单与零依赖无头 Chrome CDP 验收脚本（[`scripts/verify-web-report.mjs`](scripts/verify-web-report.mjs)）。
- [`references/web-report-editorial.md`](references/web-report-editorial.md)：瑞士编辑极简审计与路线图报告规范（明暗双主题、零投影 `1px` 网格、域对标评分矩阵、多维筛选、三视图切换与详情抽屉），附[离线单文件模板](assets/web-report/editorial.html)。
- [`references/html-canvas.md`](references/html-canvas.md)：多版本 HTML 原型/报告同屏画布对比、演进连线与图钉批注闭环（内置 [tt-a1i/html-canvas](https://github.com/tt-a1i/html-canvas) 零依赖运行时，MIT）。
- [`references/employer-project-delivery.md`](references/employer-project-delivery.md)：雇主与商业项目的最小真实闭环、Bus Factor 交接存活、风险待办、分批提交与向上汇报。
- [`references/testing-safety-net.md`](references/testing-safety-net.md)：防 AI 弱化断言、四层验证诚实边界（物理真机不可冒充）、密封防闪烁铁律与深水测试精准分流。
- [`references/repo-convergence.md`](references/repo-convergence.md)：仓库级完整收敛、脏 worktree 保全、清理授权边界与长任务 16:9 前后图解。
- [`references/executive-critique.md`](references/executive-critique.md)：动手前五视角隐式自检（技术/架构/业务/雷军/乔布斯）与阶段末低频锐评规范。
- [`references/answer-me-with-html-plus.md`](references/answer-me-with-html-plus.md)：按需可选的 Answer Me with HTML `v0.6.4` 多图渲染器（窄场景用于时序/分步故事化图解；常规报告走极简报告风，密集工程大表写原生极简 HTML）。
- [`references/obsidian-keynote-deck.md`](references/obsidian-keynote-deck.md)：黑曜石发布会风演示稿与暗黑发光线稿规范（默认限定 Slidev，附 16:9 PDF 导出脚本）。
- [`references/chinese-tech-writing.md`](references/chinese-tech-writing.md)：中文技术文档结构、排版与 14 条 AI 腔自检（整理自 [leter/zh-tech-writing](https://github.com/leter/zh-tech-writing)，MIT）。
- [`references/open-source-contribution.md`](references/open-source-contribution.md)：贡献协议与 AI 条款门禁、最小 PR 范围与三轮独立审查。
- [`references/cloudflare-deploy.md`](references/cloudflare-deploy.md)：Workers Static Assets 配置与部署闭环。
- [`references/secret-vault.md`](references/secret-vault.md)：零订阅全局凭据库规范（`gopass + age` 封装 [`scripts/tds-secret`](scripts/tds-secret)），支持 `ls/has/exec` 无明文环境变量注入与命名空间约定。
- [`references/macos-performance.md`](references/macos-performance.md)：只读诊断基线、磁盘防爆清理、`-x` 防挂起与进程回收顺序。

## 内置分发（Touch Pie 与 Tuffer）

`@talex-touch/touch-pie` 与 Tuffer（`dsh-tuffer`）均内置该 Skill，内置副本由发版时同步，不要单独修改。

## 安装与复用

```bash
git clone https://github.com/TalexDreamSoul/tds.skill ~/.pi/agent/skills/tds.skill
ln -s ~/.pi/agent/skills/tds.skill ~/.claude/skills/tds-skill
ln -s ~/.pi/agent/skills/tds.skill ~/.codex/skills/tds-skill
ln -s ~/.claude/skills/tds-skill ~/.omp/agent/skills/tds-skill
```

License: MIT
