# dsh-session-git 完整执行清单（0 → 发布）

> 调研日期：2026-08-16  
> 对照上游：本地 `agent_harness/deepseek-harness` **0.1.0-rc.5**  
> 结论：**可行**。本清单按阶段顺序执行；未勾选前一阶段的“出门标准”，不要进入下一阶段。  
> 产品边界：只做**对话谱系 Git**（任意稳定轮次分叉 / 家族树）。**不做**工作区文件回退，**不做**真合并，**不改** harness 源码。  
> **稳定性**：UI 只允许走 `executeFork` / `planFork` / `buildFamilyTree`。禁止省略 `atSeq`、禁止 `increaseTitle: true`、禁止归档源会话。

图示报告见 Cursor Canvas `session-git-feasibility.canvas.tsx`。

---

## 0.9 稳定性契约（已落地，后续阶段不得回退）

出门标准：`pnpm test` 全绿。升级 harness 后若 `host-boundary` 测试红，停止发版。

- [x] **0.9.1** 复制 rc.5 `session.fork` 边界选择到 `src/policy/host-boundary.ts`（省略 / 越界 → 最后一轮；turn 中间 → unavailable，不往回裁）。
- [x] **0.9.2** `planFork` 只发送精确整数 `turn/end` seq；拒绝小数（客户端会 `Math.floor`）、未加载历史、非单调日志、会静默改切点的请求。
- [x] **0.9.3** `executeFork` 是唯一可调宿主 fork 的函数：RPC 不带 `increaseTitle`；先拿到 childId 再 rename；rename / open 失败仍标明「子会话可能已存在」。
- [x] **0.9.4** `FORK_SIDE_EFFECTS`：不归档、不 cancel、不自动 prompt、不预填。
- [x] **0.9.5** `selectHistoricalTurnTail`：transcript 末轮不渲染本插件按钮。
- [x] **0.9.6** `buildFamilyTree`：归档父节点 `missing`；subagent 不重写到外祖；环标 `cycle`；兄弟序 `updatedAt` desc + `id` asc。
- [x] **0.9.7** 文案禁「回滚 / 撤销」；每个 refuse/fail 码都有中英 `messageKey`。

---

## 0. 先读完再动手（0.5 人天）

出门标准：能用自己的话讲清「官方已经有什么、我们补什么、绝不碰什么」。

- [x] **0.1** 通读本仓库 `PLAN.md`，把原计划里过时的三句话划掉：
  - 「官方只支持从最新完成轮次分叉」→ **API 已支持 `atSeq`，Web UI 只在对话尾部 / 侧栏最新轮暴露。**
  - 「社区没有从任意历史点分叉的产品」→ **`dsh-turn-rewind` 的 Branch、`dsh-rewind` 已按用户消息 fork；缺的是谱系树 + 分支 diff + Git 隐喻。**
  - 「Host 必须自己包一层 fork 辅助 API」→ **MVP 只需客户端 `ISessions.fork`；Web RPC 对冷会话会先 `inspect` 再 fork。**
- [x] **0.2** 打开并对照这些上游文件（不要凭记忆写类型）：
  - `packages/client/runtime/src/client/contract/sessions.ts` → `ISessions.fork({ sessionId, atSeq?, increaseTitle? })`
  - `packages/host/apiproxy/src/api/sessions.schema.ts` → `session.fork` 的 `atSeq`
  - `packages/host/apiproxy/src/api-proxy.ts` 的 `fork()`：`atSeq` 对齐到 **第一个 `seq >= atSeq` 的 `turn/end`**；切点再向前吃掉直到下一个 `turn/start` 之前的独立事件（标题等）
  - `packages/client/ui-conversation/src/client/apply.ts` → 官方 `forkAt(seq)` 已存在
  - `packages/client/ui-conversation/src/client/chat/TurnTailNodeView.tsx` → 官方「在新对话中分支」在**有后续 chat node 时禁用**
  - `packages/client/ui-workspace/README.zh.md` → 侧栏 fork = 最后一轮；子会话**扁平并列**，谱系不投影到标题栏
  - `packages/core/session/README.md` Known Limitations → 官方明确 **defer「Session branching/tree」**
  - `packages/client/AGENTS.md` → slots 四份 props、`ctx.slots.inject`、组件不见 `ctx`
- [x] **0.3** 竞品划界（写进 README「非目标」）：
  - 官方：尾部分叉 + 侧栏最新轮分叉
  - `Anionex/dsh-turn-rewind`：文件回退 + 可选 Branch（对话分支、文件不动）
  - `2501136589/dsh-rewind`：文件回退 + fork + **默认归档原会话**
  - `LingLambda/dsh-undo`：依赖未发布 `surface/rewind`，今天不可用
- [x] **0.4** 钉死 v1 / 0.1 范围：
  - **0.1 做**：历史完成轮次分叉、打开子会话、标题旁谱系入口、家族树、卸载无残留
  - **0.2 做**：两分支事件 diff、家族树导出
  - **不做**：改 harness、monkey-patch、文件快照/回退、真 merge、pi-style entry tree 替代官方侧栏、覆盖官方尾部 Branch 按钮
- [x] **0.5** 选定形态：**可发布 bundle**（路径 B），不是仓库内 workspace 包，也不是 `cordis_define` 临时插件。
- [x] **0.6** 选定运行面：**Web profile 优先**。Host 半边 MVP 为空 `apply()`（与 `dsh-client-ui-jobs` 相同）。`/branch` 斜杠命令放到发布后可选。
- [x] **0.7** 选定 UI 插槽（不要发明新 slot）：
  - 谱系入口 → `conversation.session.header.utilities`（参考 `session-log-export`，避免挤占 actions 里的 jobs/subagent）
  - 历史轮次「从此处新建分支」→ `conversation.chat.turnTail`（chain；官方 Branch 只在尾部可用，我们补历史轮）。chain 用 `priority` 不是 `order`；本插件 50，避免盖掉产物文件。
  - **不要**占用 `conversation.chat.assistant-actions`（那是按 `messageId` 的反馈条，拿不到 `seq`）
- [x] **0.8** 写下失败语义备忘：
  - `fork-unavailable`：锚点所在轮次未结束，或会话没有任何 `turn/end`
  - 官方策略：**不向后裁剪**到更早的完成轮，必须等该轮结束
  - 源会话保持原样（append-only）；「回滚」= fork 新会话，绝不 truncate

---

## 1. 仓库与包骨架（1 人天）

出门标准：`dsh plugin --profile web add <本目录>` 后，`--dump-config` 能看到本包一层；Web 启动不红。

- [x] **1.1** 确认本目录已是 git 仓库；若无则 `git init`。不要改全局 git config。
- [x] **1.2** 建目录：`src/index.ts`、`src/client/`、`cordis.patch.yml`、`package.json`、`tsconfig.json`、`tsdown.config.ts`、`README.md`。
- [x] **1.3** `package.json` 必填字段（`dsh.bundle` + `dsh.client` + `exports["./client"]` + peers）。
- [x] **1.4** Host 入口 `src/index.ts`：命名导出 `name` + 空 `apply`。
- [x] **1.5** Client 入口：`inject = ['slots', 'locale', 'sessions']`，`locale.register` + Spike 按钮。
- [x] **1.6** `cordis.patch.yml`：`id: session-git`，`name: dsh-session-git`。
- [x] **1.7** tsdown 打 Host ESM + Client CJS bundle；`prepare` 自包含、不做 typecheck。
- [x] **1.8** 本地 `tsconfig` paths 指向旁边的 harness；发布入口不用这些路径。
- [x] **1.9** 中英 locale：`NS = 'session-git'`，含 `action.label` 与全部 error keys。
- [x] **1.10** 安装验证：`dsh plugin --profile web add` 后 dump-config 能看到层。
- [x] **1.11** 启动 Web UI：无 FAILED fiber；卸载后面层消失。
  - 正式 `~/.dsh` web 已加载插件。卸载在**隔离 `DSH_HOME`** 验证（临时 web profile：add → 本机 13081 启动无 `FAILED` → `remove` 后 dump-config 不再有本包一层）。未对正式 profile 执行 `plugin remove`。
- [x] **1.12** `README.md` 安装段；LICENSE MIT。

---

## 2. Spike：证明官方 fork 可被第三方插件调用（0.5 人天）

出门标准：点一下我们的按钮，能打开一个带 `parentSessionId` 的子会话；关掉插件后子会话仍在。

- [x] **2.1** 在 client `apply` 里 `ctx.slots.inject('conversation.session.header.utilities', ...)` 注册一个临时按钮。必须用 `inject` 等待 slot 声明，禁止裸 `slots.register`。
- [x] **2.2** 组件 props 只用四份 shares：`useSessions` / `sessionId` 来自 runtime share；`fork`/`open` 从 `apply` 的 inject 回调传入。**.tsx 内禁止出现 `ctx`。**
- [x] **2.3** 点击后**只**调用 `executeFork`（不要直接 `sessions.fork`）。传入当前会话已加载事件上的一个精确 `turn/end` seq。禁止省略 `atSeq`，禁止 `increaseTitle: true`。
- [x] **2.4** 失败时把 `outcome.messageKey` 打到按钮旁。禁止空 `catch`。
- [x] **2.5** 手工验证：
  - [x] 空白会话（无 `turn/end`）→ `no-completed-turn`，不崩 UI，不发 RPC
  - [x] 进行中的轮次 → 不能从该轮切开；更早的完成轮可以（policy + 真实两轮会话里历史轮才有「从此处新建分支」）
  - [x] 子会话列表行有 `parentId`（正式 web：`parentSession` 已写入子日志，标题「好 (1)」/「甲 (1)」）
  - [x] 标题在 fork **之后** 才尝试递增（`session.fork` 后再 `session.rename`）；改名失败仍打开子会话（成功路径已测）
- [x] **2.6** 卸载插件：子会话仍是普通会话，可打开、可再被官方「分叉会话」。隔离 `DSH_HOME` 上 `remove` 只拆层、不删会话数据；正式 profile 未卸载（仍链着本仓库）。
- [x] **2.7** 把 Spike 按钮改名/加注释：`id: 'session-git-lineage'`，避免以后和正式入口抢 id。

---

## 3. MVP：从任意已完成轮次分叉（2–3 人天）

出门标准：用户能选第 N 轮（不是只能选最后一轮），fork 后新会话历史恰好停在该轮结束（含该轮后、下一轮前的独立事件）。

- [x] **3.1** 用 `listForkableTurns(events)` 收集锚点。只使用已加载日志里的 **`turn/end` seq**。跳过未结束轮；未 `loadOlder` 的更早轮不要列出来。
- [x] **3.2** 每个锚点展示：轮次号、用户消息摘要（截断）、时间。锚点必须是该轮 **`turn/end` seq**，不要把 assistant 消息 seq / tool seq 交给 API（宿主会找 `seq >= atSeq` 的第一个 `turn/end`，消息 seq 虽然常能对上，但不能依赖；客户端还会把小数 `Math.floor`）。
- [x] **3.3** 实现两条入口，默认都做，可用 Config 关掉 turnTail：
  1. Header utilities：打开「选择分叉点」列表（长对话可滚动；超过窗口要提示 `loadOlder`）
  2. `conversation.chat.turnTail`：在**非尾部**已完成轮次显示「从此处新建分支」。尾部留给官方按钮，避免两个 Branch 并排。
- [x] **3.4** 末轮不出现本插件 turnTail：组件用 `selectHistoricalTurnTail` 隐藏；`planFork` 仍拒绝 `official-owns-tail`。chain 的 `select` 只能看见这一轮的 `turn.end`，看不到「是不是最后一轮」。
- [x] **3.5** 调用 `executeFork`，由它传入 `{ sessionId, atSeq }`。历史未加载到所选 `turn/end` 时预检拒绝 `unknown-boundary`，先 `loadOlder`。
- [x] **3.6** 覆盖这些用例（手工 + 组件测试）：
  - 从第 1 轮 fork（前面没有更早的 `turn/end` 也可以）— 真实 web：甲/乙 两轮，从第 1 轮得到「甲 (1)」，无乙
  - 从中间轮 fork，子会话看不到后续轮的 user/assistant/tool
  - 源会话正在跑下一轮时，仍能从更早的完成轮 fork（policy）
  - 点在未完成轮 → 不出现按钮，或出现禁用 + `fork-unavailable` 文案（`select` 跳过 open）
  - 历史未加载完：先 `session.loadOlder()` 再列出更早轮次；失败时说明「更早消息未加载」
- [x] **3.7** 子会话打开后，Header 显示只读「父会话」芯片：标题或 id 截断，点击 `sessions.open(parentId)`。客户端列表字段是 `parentId`（不是 wire 的 `parentSessionId`）。
- [x] **3.8** 普通 fork 与 `origin: 'subagent'` 子会话分开：本插件**不**把 subagent 目录当 Git 分支（官方 header.actions 已有 subagent 树）。树与列表都过滤 `origin === 'subagent'`。
- [x] **3.9** 样式：只用 `--dsw-*` token / 官方 primitives，禁止自带色板、Tailwind、emoji 图标。文案中文产品、英文 locale 同步。
- [x] **3.10** 组件测试用 TestSessions **形**双（官方 `@deepseek-ai/dsh-client-test-runtime` 是 unpublished workspace 包）：断言 `fork` 的 args 含 `atSeq`，成功后调用 `open`。jsdom spec 文件第一行加 `// @vitest-environment jsdom`。
- [x] **3.11** 真实组合冒烟：已安装的 web profile 里走一遍 3.6。不要手搭 `ctx.plugin` 冒充组合测试。
- [x] **3.12** README 补「与官方 Branch 的关系」截图说明。

---

## 4. 分支谱系树（2–3 人天）

出门标准：同一 fork 家族能看出谁是根、谁从哪轮分出；点击节点打开该会话。不做替代官方侧栏的全局树。

- [x] **4.1** 纯函数 `buildFamilyTree(list, currentId)`（已在 `src/policy/family-tree.ts`）：
  - 输入：会话列表 + 当前 id
  - 边：`parentId`（subagent 不重写到外祖）
  - 从 current 向上走到普通根，再收集后代
  - 归档/不可见的父节点：`missing` 占位，不崩溃
- [x] **4.2** 单测这棵树：兄弟排序、归档父节点、subagent 不重写、环、重复 id、当前不在列表。
- [x] **4.3** Header 入口从「按钮」升级为 popover：上半家族树，下半「从此处分叉」列表。
- [x] **4.4** 当前节点高亮；运行中节点用现有 list 的 `running` 位，不要自己轮询 RPC。
- [x] **4.5** 节点次要信息：`updatedAt`、是否 blank。`seedLength` **不在** `SessionSummary` 里——v1 树不显示「从 seq N 切开」，除非后续加 Host inspect。在 README 把这记为已知限制。
- [x] **4.6** 点击节点：`sessions.open(id)`。当前已打开则只关闭 popover。
- [x] **4.7** 官方侧栏仍然扁平——这是官方设计，不要用 CSS 去改别人的 slot。我们的树只活在自己的 popover。
- [x] **4.8** 空家族（从未 fork）：popover 只显示「还没有分支」+ 分叉入口，不要画一个单节点伪 Git 图充数。
- [x] **4.9** 性能：列表规模按官方侧栏量级（几十～几百）。禁止为画树去 `session.history` 全量拉日志。
- [x] **4.10** 卸载：树 UI 消失；`parentSessionId` 仍在摘要里，官方行为不变。隔离 profile `remove` 后 dump-config 无本包一层；正式 web 未拆。

---

## 5. 分支对比（3–5 人天，可与 4 部分并行设计、串行落地）

出门标准：选两个同家族会话，能看出分叉后各自新增的 user / assistant / tool 事件。这是 v1 里唯一可能需要 Host 辅助的部分。

- [ ] **5.1** 先做 **无新 RPC 的探路**：打开会话 A，靠 `useSession` 快照；再打开 B 会丢掉 A 的窗口。结论几乎肯定是：对比两个未打开会话需要 Host 读日志。
- [ ] **5.2** 决策记录（写进 README Known Limitations）：
  - **方案 A（推荐）**：Host 增加本插件私有 RPC（Typert remote `$mount`），例如 `sessionGit.diff({ a, b })`，服务端 `inspect`/`readFrom` 两条日志，按 `seedLength` 或 LCA 切后缀。
  - **方案 B**：依次 attach 两个会话拉 `session.history`——慢、污染运行中 agent，不采用。
  - **方案 C**：只允许「当前会话 vs 已打开过的父会话」——产品残缺，仅作 fallback。
- [ ] **5.3** 若走方案 A：Host `apply` 不再为空。`inject: ['sessionPersistence']` 或 `ctx.get` 可选；持久化缺失时 RPC 返回明确错误「无法对比冷会话」。
- [ ] **5.4** Diff 算法（纯函数，先写单测再接 UI）：
  - 找到共同前缀：优先两边 header 的 `seedLength` 与 `parentSession`；否则按事件内容哈希对齐到最后一个公共 `turn/end`
  - 只对比 **surface** 级：`user/message`、`assistant/message`、`tool/call`+`tool/result`；忽略 chunk/usage
  - 输出：仅 A、仅 B、双方同轮不同文案
- [ ] **5.5** UI：树节点多选最多 2 个 →「对比」→ 简单列表/分段，不要做完整 Monaco diff 编辑器。
- [ ] **5.6** 拒绝对比：不同家族、一边是 subagent origin、一边 blank、一边 inspect 失败。
- [ ] **5.7** 大日志：限制对比窗口（例如每侧最近 N 轮或 M 条 surface 事件），超出提示截断。
- [ ] **5.8** Client 通过 `$mount` 自己的 remote，**不要**改 `dsh-api-remotes`。不要 `inject: ['remote.sessionGit']`（mount 前命名空间不存在）。
- [ ] **5.9** 无 Host 的纯 UI 安装仍应能分叉+看树；对比入口在 RPC 缺失时隐藏或禁用，而不是让整个插件 PENDING。

---

## 6. 回滚体验打磨（1 人天）

出门标准：用户能理解「这不是撤销，是新开一条时间线」。

- [x] **6.1** 文案统一用「新建分支 / 从这里继续」，避免「回滚」「撤销」——那些词会被理解成改写原会话或恢复文件。
- [x] **6.2** 分叉成功后**不归档**源会话（与 `dsh-rewind` 默认行为相反）。
- [x] **6.3** 可选 Config `prefillComposer: boolean`（默认 false）：从某轮 fork 后，不自动重放该轮用户消息（官方 fork 也不会）。若将来要「改这句话重来」，应 fork **上一轮** `turn/end`，再让用户自己输入——不要静默 `prompt()`。`true` 会被忽略。
- [x] **6.4** 进行中的源会话 fork 后继续跑；子会话独立。不要对源会话 `cancel`。
- [x] **6.5** 无障碍：按钮有 `aria-label`；失败用文本，不只靠颜色。
- [x] **6.6** 与官方尾部「在新对话中分支」并排验收：尾部只有官方按钮；历史轮只有我们的按钮。

---

## 7. 导出（1 人天，可放到 0.2）

出门标准：能把当前家族树存成 Markdown 或 JSON；不是把整个 session jsonl 再导出一份（官方 utilities 已有日志导出）。

- [ ] **7.1** JSON：`{ root, nodes: [{ id, parentId, title, updatedAt }] }`
- [ ] **7.2** Markdown：缩进树 + 标题。
- [ ] **7.3** 触发：谱系 popover 里「导出家族」；走浏览器下载，或复用官方 export 命令模式。不要重做 session-log-export。
- [ ] **7.4** 不含其他 workspace 的无关会话。

---

## 8. 测试、文档、发布（1.5–2 人天）

出门标准：陌生人按 README 能在 rc.5 Web profile 装上并用起来；卸载干净。

- [x] **8.1** 单测：树构建、锚点收集、turnTail `select` 尾部隐藏。diff 纯函数属阶段 5，0.1 **不做**。
- [x] **8.2** 组件测试：header 入口、fork 调用参数、错误文案、父会话芯片。
- [x] **8.3** 手工清单写进 `README.md` Test plan。
- [x] **8.4** README 必须包含：定位、非目标、与官方 Branch / 回退插件的差异、安装、`allowBuilds`、卸载、已知限制（无 seedLength、归档父节点缺失、API 随 canary 变）、兼容版本 `0.1.0-rc.5`。
- [x] **8.5** `prepare` 在干净目录验证：`pnpm pack` 后 tarball 已含 `lib/client.js`（无 `tsdown.config.ts` 时 prepare 跳过重建）；把源码拷到无 `../deepseek-harness` 的临时目录 `pnpm install` 也能打出 `lib/client.js`。
- [x] **8.6** 发布渠道写进 README：推荐 Git `github:<you>/dsh-session-git#<sha>`；也可 tarball。npm 名 `dsh-session-git` 在 registry.npmjs.org 尚未占用，**不主动 publish**。
- [ ] **8.7** 版本已是 `0.1.0`。钉 commit / 推远程等你要求；不要让别人装浮动默认分支。
- [ ] **8.8** 提交到 awesome 列表（`awesome-dsh-plugin` 等）——发布后，不阻塞 v1。
- [x] **8.9** 回归：fork 语义锁 rc.5；本机 CLI **0.1.0-rc.6** 正式 web 冒烟通过，未观察到 fork API 断裂（记入 `CHANGELOG.md`）。
- [x] **8.10** 合规：副作用可逆、无模型可见新输入（本插件不往日志写自定义事件）、不改 agent-loop。

---

## 9. 明确延期（不要在 v1 做）

- [ ] **9.1 Merge**：会话日志是 append-only，没有「把 B 的增量 seq 接到 A 尾部」的官方 API。假合并 = 新 fork + 重放提示词，语义危险。最多在文档里写「将来可能：导出 B 的用户消息，在 A 人工重放」。
- [ ] **9.2 文件时间机器**：与对话 Git 正交；用户需要时安装 `dsh-turn-rewind`，本插件 README 给链接。
- [ ] **9.3 替换官方侧栏为 Git graph**：官方有意把普通 fork 当同级行。抢 slot 会随官方 UI 改版碎掉。
- [ ] **9.4 Headless `/branch`**：有价值，但依赖 `ctx.commands`，与 Web MVP 解耦。作为 v1.1。
- [ ] **9.5 从任意 event seq（含 turn 中间）切开**：官方拒绝，我们不要静默裁到上一轮——应提示「等本轮结束，或选上一轮」。

---

## 10. 建议执行顺序（日历）

单人、已熟悉 dsh 插件时约 **9–14 人天** 到「可安装的 v1（分叉 + 树）」；**再加 3–5 人天** 才把 diff 做扎实。

| 日 | 阶段 | 交付 |
| --- | --- | --- |
| D1 | 0 + 1 | 骨架能装进 web profile |
| D2 上午 | 2 | Spike 按钮真正 fork |
| D2–D4 | 3 | 任意完成轮次分叉 + 测试 |
| D5–D7 | 4 + 6 | 家族树 + 文案打磨 |
| D8 | 8 的文档/打包 | 可给别人试的 0.1.0 |
| D9–D12 | 5 + 7 | diff RPC + 导出（0.2.0） |

每日结束问一句：插件卸掉后，fork 出的会话还是不是普通会话？答案必须是「是」。
