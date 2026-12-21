# 瑞士编辑极简审计与路线图报告

交付物为**架构差距审计、系统重构评审、数十至上百条任务/闭环/缺陷索引、多维筛选与分阶段路线图**时使用。定量压测、A/B 对比与单组趋势折线仍优先用[定量图表报告模板](web-report.md)（`assets/web-report/index.html`）。

从[瑞士编辑极简单文件模板](../assets/web-report/editorial.html)复制到交付目录，替换 `<script id="report-data" type="application/json">` 中的数据、元信息与结论，在源文件中搜索「示例」复核。默认单文件零 CDN、零远程字体、零构建、可离线打开，保留模板的 CSP、`no-referrer` 与 `noindex,nofollow,noarchive`。

## 1. 设计准则与禁区

- **风格定位**：Swiss Editorial Minimalism（参考 Linear、Stripe Press、Dieter Rams）。靠 `1px` 细线网格、字阶与留白建立层次。
- **硬禁区**：**不要**霓虹渐变、**不要**毛玻璃、**不要**厚重卡片投影、**不要**装饰性背景纹理或营销大 Banner。
- **色彩克制**：进度条与主结构用纯墨色，彩色只做语义信号（P0–P3 优先级微圆点/淡底徽标、实现态图形符与目标刻度线）。
- **等宽数字对齐**：编号（`D01` / `L001`）、分数、差值、基线 SHA、工作量、路径与协议名全部走等宽字体 + `font-variant-numeric: tabular-nums`。

## 2. 视觉 Token（明暗双主题）

聊方案时只交代结构与筛选维度，具体色值按模板落地，不在对话中逐项罗列。

- **浅色默认**：画布 `#fafafa`，表层 `#ffffff`，悬停/浅底 `#f4f4f5`，细边 `rgba(17,17,17,0.085)`，强边 `rgba(17,17,17,0.16)`；墨阶 `#111111` / `#4b4b53` / `#767680` / `#9e9ea8`；进度条 `#18181b` + 目标刻度线 `#1d4ed8`。
- **深色切换**：画布 `#0b0c0e`，表层 `#121417`，悬停 `#181b20`，细边 `rgba(255,255,255,0.085)`；墨阶 `#f4f4f5` / `#b4b4be` / `#84848f` / `#5c5c66`；进度条 `#e4e4e7` + 目标刻度线 `#60a5fa`。
- **语义优先级**：`P0 #dc2626`（暗 `#f87171`）、`P1 #d97706`（暗 `#fbbf24`）、`P2 #2563eb`（暗 `#60a5fa`）、`P3 #71717a`（暗 `#9ca3af`），徽标配 7%–11% 淡底与 22%–28% 细边。
- **实现态图符**：`missing` 空心红圈、`partial` 半实琥珀圈、`prototype` 虚线靛圈、`gated` 实心绿点。
- **圆角与版心**：小圆角 `3px` / `5px` / `7px`；最大宽度 `1280px`，顶栏高 `52px`，抽屉宽 `690px`。
- **字体栈（零外联）**：正文 `'Inter', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif`；等宽 `'JetBrains Mono', ui-monospace, 'SFMono-Regular', Menlo, Monaco, Consolas, monospace`。

## 3. 四区信息架构

1. **极简顶栏（52px 吸顶）**：左侧品牌圆点 + 审计名 + 日期 + 四章锚点；右侧基线 `SHA` chip、`?` 快捷键、导出 MD/JSON、明暗主题切换。
2. **01 概览（Hero + 四格一体 Pulse 带）**：eyebrow 元信息行 + 结论标题 + 摘要，下方 4 格用 `1px` 竖线拼接——综合对标分与目标刻度线、闭环总数与核验标签、优先级占比条与可点击筛选账本、实现态占比条与可点击筛选账本。
3. **02 能力域对标矩阵（Scoreboard）**：每域一行（`D01` 编号 + 中英标题 + 条数/P0 徽标 + 深墨进度条与目标刻度线 + 分数/差值），点击展开执行摘要、子维度对标表与「核心阻塞 / 既有优势」切换面板。
4. **03 全景索引与路线图（Explorer + 详情抽屉）**：
   - 吸顶筛选栏：域 Tab（带动态匹配数）、`/` 多词空格 AND 全文检索（`<mark>` 高亮）、优先级/状态分段 pill、阶段/工作量/排序下拉与一键重置。
   - 三视图切换：`1` 紧凑瑞士索引表 / `2` 编辑卡片（含现状与差距双栏 + `01 触发 → 02 执行 → 03 验证 → 04 门禁` 四栏流程）/ `3` Phase 1–4 路线图（带 P0 关键路径开关）。
   - 右滑详情抽屉：前后步进（`j`/`k`）、点击依赖 chip 互跳并支持回退、正反向依赖图谱、可单条复制的源码证据列表、复制直达锚点链接（`#L001`）与单条 Markdown。

## 4. 数据契约与超大规模扩展

单文件模式直接替换 `<script id="report-data" type="application/json">`；`stats` 可省略，运行时自动按 `domains` 与 `loops` 聚合计算：

```json
{
  "meta": { "brand": "AUDIT", "eyebrow": "...", "title": "...", "subtitle": "...", "reportDate": "2026-01-01", "baselineSha": "a1b2c3d", "targetScore": 95, "exportPrefix": "audit-loops", "manifest": { "dedupeCheck": "PASS", "evidenceCheck": "PASS", "verifiedAt": "2026-01-01" } },
  "domains": [{ "domainId": "d1", "titleZh": "...", "titleEn": "...", "parityScore": 58, "targetScore": 95, "executiveSummary": "...", "keyStrengths": [], "topBlockers": [], "subDimensions": [{ "id": "s1", "name": "...", "currentScore": 60, "upstreamScore": 95, "gapNote": "..." }] }],
  "loops": [{ "id": "L001", "domainId": "d1", "subDimension": "...", "title": "...", "priority": "P0", "phase": "Phase 1 (0-2周)", "status": "partial", "effort": "M", "upstreamRef": "...", "currentState": "...", "gap": "...", "closedLoop": { "trigger": "...", "execution": "...", "verification": "...", "acceptance": "..." }, "evidenceFiles": [], "dependencies": [], "impact": "..." }]
}
```

超过 100 条或多路并行产出 JSON 时，可保留同套页面，将合并后的对象以 `window.__REPORT_DATA__ = ...` 注入外部 `data.js`，再打包进独立静态目录部署。

## 5. 视觉自检与发布门禁

除遵守[交互报告参考](web-report.md)的脱敏、Cloudflare 部署与线上回读清单外，交付前必须用内置零依赖脚本跑一次无头 Chrome CDP 自检并**亲眼读图**修复折行、溢出或对比度细节：

```bash
node scripts/verify-web-report.mjs --file ./report.html --screenshots-dir /tmp/report-shots
# 线上验收：
node scripts/verify-web-report.mjs --url https://your-report.pages.dev --screenshots-dir /tmp/report-shots
```

脚本会自动校验 HTTP 200、0 控制台/未捕获异常、0 资源 4xx/5xx、本地模式 0 意外外联、桌面 `1440×900` 与手机 `390×844` 均无横向溢出，以及三视图切换、暗色模式与抽屉展开；看完截图后随手删除 `/tmp/report-shots`。
