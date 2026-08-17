# dsh-session-git 可行性分析报告

| 项 | 内容 |
| --- | --- |
| 对象 | 把 DeepSeek Harness 会话产品化为「会话 Git / 对话时间机器」 |
| 文档 | 本仓库 `docs/PLAN.md` |
| 对照上游 | 本地 `agent_harness/deepseek-harness` **0.1.0-rc.5** |
| 调研日 | 2026-08-16 |
| **结论** | **可行（附条件）**。建议做；v1 只做对话谱系，不做文件回退与真合并。 |

---

## 1. 一句话结论

官方已经把 **fork 原语和 Web RPC** 做完了，缺的是产品层：从任意**已完成轮次**切开、画出**家族树**、对比两条分支。这不是重复造轮子，也不是改 harness。按第三方 bundle 做，MVP 甚至可以 Host 空 `apply()`。

综合建议：**Go**。先交付「历史分叉 + 家族树」（约 9–14 人天），把分支 diff 放到 0.2。

---

## 2. 问题是否真实存在

PLAN 的定位是：把每一段会话当作 Git 仓库——从历史切开、看谱系、对比、用 fork 代替回滚。

会话在 harness 里是 **append-only 事件日志**。没有 truncate，没有 checkout。所谓回滚只能是「从某个稳定前缀克隆一条新时间线」。这个隐喻和底层模型一致，用户也确实会在长对话里想「从第 3 轮换一种问法」，而官方 UI 只允许在**当前尾部**或侧栏「最后一轮」分叉。

官方 `packages/core/session/README.md` 把 **Session branching/tree（pi-style entry tree）** 列为 deferred。窗口期真实存在。

---

## 3. PLAN 主张 vs 源码实测

PLAN 里有三处需要改口，但不否定可行性。

| PLAN 主张 | 实测（0.1.0-rc.5） | 影响 |
| --- | --- | --- |
| 官方只支持从最新完成轮次分叉 | **API** 已支持 `ISessions.fork({ sessionId, atSeq?, increaseTitle? })`。Host `session.fork` 把 `atSeq` 对齐到第一个 `seq >= atSeq` 的 `turn/end`，再吞掉下一轮开始前的独立事件（标题等）。**UI** 才窄：聊天「在新对话中分支」只在 transcript **尾部**启用（有后续 chat node 则禁用）；侧栏 Fork = 最后一轮。 | 不要重复官方尾部按钮；补**历史完成轮**入口。 |
| 社区没有完整产品 | `Anionex/dsh-turn-rewind` 有 Branch（对话分支、文件不动）；`2501136589/dsh-rewind` 按用户消息 fork，并常**归档原会话**。二者核心是文件回退。`LingLambda/dsh-undo` 依赖未发布 API，今天不可用。 | 差异化是谱系树 + 分支 diff + 不碰文件、不归档。 |
| Host 可能要自写 fork 辅助 API | 客户端可直接调 `ISessions.fork`。Web 路径对冷会话会 `inspect` 再切，比裸 `SessionStore.fork`（只收内存 live session）更宽。 | MVP 纯客户端即可。 |
| 任意边界都能切 | 前缀必须结束在**未打开的 turn 之外**。turn 中间返回 `fork-unavailable`，**不会**偷偷裁到上一轮。 | UI 只暴露已完成轮。 |
| 谱系可展示 | `SessionSummary.parentSessionId` 已有。官方侧栏**故意扁平**，标题栏不投影 fork 谱系。`seedLength` 不在列表摘要里。 | 树做在自己的 header popover；v1 树可不显示切开 seq。 |

证据位置：

- `packages/client/runtime/src/client/contract/sessions.ts` — `ISessions.fork`
- `packages/host/apiproxy/src/api-proxy.ts` — `fork()` / `readSessionState()`（live 或 inspect）
- `packages/client/ui-conversation/src/client/chat/TurnTailNodeView.tsx` — 尾部才启用官方 Branch
- `packages/client/ui-workspace/README.zh.md` — 侧栏扁平
- `packages/core/session/README.md` — 会话树 deferred

---

## 4. 分能力可行性

| 能力 | 判定 | 依据 |
| --- | --- | --- |
| 不改源码的第三方插件 | **可行** | `dsh.bundle` + `dsh.client` + `exports["./client"]`；`clientModules` 扫描装包 |
| 从最后一轮分叉 | **不必做** | 官方侧栏与尾部按钮已有 |
| 从任意已完成轮次分叉 | **可行** | `atSeq` + `turnTail` / header 选择器 |
| 打开子会话、递增标题 | **可行** | `open(childId)` + `increaseTitle` |
| 显示父会话 | **可行** | `useSessions` 的 `parentSessionId` |
| 家族树 | **可行（有残缺）** | 用 `parentSessionId` 即可画树；归档父节点会断，需占位；不要改官方侧栏 |
| 分支事件 diff | **有条件可行** | 客户端一次只握一个会话窗口；对比两条冷日志几乎肯定要 Host `inspect`/`readFrom` + 私有 RPC。0.1 可不做 |
| 导出家族树 | **可行** | 纯客户端从列表投影生成 Markdown/JSON |
| 「回滚」体验 | **可行（语义要改）** | 只能 fork 新会话，不能改写原日志。文案用「新建分支」 |
| 真合并 | **不可行（v1）** | append-only，没有把 B 的 seq 接到 A 尾部的 API |
| 文件时间机器 | **不做** | 与 `dsh-turn-rewind` 重叠；正交，应外链而不是重做 |
| 卸载无残留 | **可行** | 子会话是普通会话；卸的是 UI/RPC，不是日志 |

---

## 5. 技术路径是否走得通

推荐形态：**可发布 bundle**，不是改官方 monorepo，也不是 `cordis_define` 临时插件。

```
dsh-session-git
├── src/index.ts          # Host：MVP 空 apply，只为进 Loader
├── src/client/index.ts   # Client：slots.inject + fork/open
├── cordis.patch.yml      # insert id: session-git
└── package.json          # dsh.bundle + dsh.client
```

插槽（都是官方已声明的洞，禁止发明新 slot）：

- 谱系入口 → `conversation.session.header.utilities`（参考 session-log-export；避免挤占 actions 里的 jobs/subagent）
- 历史轮次「从此处新建分支」→ `conversation.chat.turnTail`（chain）。**最后一轮组件返回 null**，把尾部留给官方 Branch。chain 按升序 `priority` 选举（不是 list `order`）；本插件 `priority: 50`，官方产物文件为默认 0，有文件时它们赢。
- 不要用 `conversation.chat.assistant-actions`：只有 `messageId`，没有 `seq`

客户端纪律（硬约束，否则装不上或 HMR 不安全）：组件不见 `ctx`；注册用 `ctx.slots.inject`；函数插件只用命名导出。

冷会话：不要直接调 `ctx.sessions.fork`（文档写明不收未加载会话）。走 `ISessions.fork` → apiproxy `readSessionState`。

---

## 6. 产品与竞争

| 能力 | 官方 Web | turn-rewind / rewind | 本插件若做 v1 |
| --- | --- | --- | --- |
| 最后一轮分叉 | 有 | 有 | 不重复 |
| 任意完成轮次 | UI 无 | 按用户消息 | **要做** |
| 家族树 | 无（扁平） | 无 | **要做** |
| 分支 diff | 无 | 无 | 0.2 |
| 文件回退 | 无 | 核心能力 | 明确不做 |
| 源会话命运 | 保留 | rewind 常归档 | 保留 |

若做成「另一个 rewind」，没有必要。若做成「对话 Git：切历史、看树、比分支」，和官方、和回退插件都错开。

风险是用户把「分支」听成「撤销文件」。文案必须避开「回滚 / 撤销」，README 链到 turn-rewind。

---

## 7. 风险 → 已落地的功能修正

| 风险 | 等级 | 代码落点 | 确定性结果 |
| --- | --- | --- | --- |
| 宿主省略/`atSeq` 越界会静默改成最后一轮 | 高 | `planFork` 拒绝 `would-retarget-to-latest`；永不省略 atSeq | 不会切到用户没选的轮次 |
| `increaseTitle` 在子会话已创建后因改名失败丢 id | 高 | `increaseTitleOnRpc: false`，先 fork 再 rename | 始终拿得到 childId 并打开 |
| 与官方尾部 Branch 并排 | 中 | `selectHistoricalTurnTail` / `official-owns-tail` | 末轮只留官方按钮 |
| 「分支」被理解成回退文件 | 中 | 文案禁「回滚」；`archiveSource: false` | 源会话不被归档/取消 |
| 空 catch 吞掉失败 | 中 | `classifyForkFailure` 闭包；`executeFork` 唯一出口 | 每次失败都有 messageKey |
| 归档父节点使树崩 | 低 | `missing` 占位 | 子节点仍挂在树上 |
| subagent 被画成 Git 分支 | 中 | `current-is-subagent` / `filtered-subagent`，不猜外祖 | 不重写谱系 |
| 真合并 / 文件回退进 v1 | 否决级 | 无 API、无副作用开关 | 无法从 Config 打开 |
| 未加载完的历史被当成切点 | 高 | 所选 seq 必须是已加载事件里的精确 `turn/end` | 不会用后缀日志猜更早的轮 |
| 客户端 `Math.floor(atSeq)` 把 2.1 变成 2 | 高 | 拒绝非整数 seq | 中断轮的冻结节点不能当切点 |
| 空 childId / `open` 抛错 | 中 | `invalid-child-id` / `open-failed`，`childMayExist` | 不假装没创建 |
| 列表重复 id / subagent 外祖 | 中 | 首次写入为准；过滤 subagent 不重写边 | 树确定、不画错人 |

实现目录：`src/policy/`。验证：`pnpm test`（39 passing）。

---

## 8. 工作量与范围建议

类比官方 `ui-jobs`（header 入口）、`ui-deliverables`（turnTail）、`session-log-export`（utilities + 弹层），单人且已熟悉 dsh 插件：

| 范围 | 预估 | 建议 |
| --- | --- | --- |
| 0.1.0：历史分叉 + 父芯片 + 家族树 + 文档发布 | **9–14 人天** | **现在做** |
| 0.2.0：Host diff RPC + 导出 | **+3–5 人天** | 有人用完 0.1 再做 |
| 合并 / 文件回退 / 改侧栏 | — | 不做 |

PLAN 写「MVP 几百行」只覆盖「一个按钮调用 fork」。骨架、locale、client bundle、`prepare`、测试会把 0.1 撑到数千行量级，仍远小于「自研会话存储」。

---

## 9. Go / No-Go

**Go**，条件如下：

1. v1 只做**对话谱系**，不做工作区文件、不做真 merge、不 patch harness。
2. 不覆盖官方尾部「在新对话中分支」，只补历史轮次。
3. 钉死兼容 `0.1.0-rc.5`（及后续明确测试过的 canary），不承诺跟踪每一刀上游。
4. 卸载后 fork 出的会话仍是普通会话——这是验收底线。

若坚持 v1 必须「合并两条对话」或「回退磁盘文件」，则改为 **No-Go**（前者缺 API，后者已有专门插件）。

---

## 10. 若批准，下一步

完整逐步清单见 [`TODOLIST.md`](./TODOLIST.md)。稳定性策略（`src/policy`）已落地。
