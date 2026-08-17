# dsh-session-git — 会话 Git / 对话时间机器

> 状态：阶段 3–4–6–8 已出门（可安装 0.1.0：分叉 + 家族树 + 文档/打包）。阶段 5 diff / 7 导出放到 0.2.0。钉 commit / 推远程等你开口。  
> 目标：把官方 session fork 做成可预期的对话谱系。不改源码、不碰文件、可卸载。

## 1. 一句话定位

从任意**已完成轮次**新建对话分支、查看家族树。  
「回滚」不是产品词：源会话永不改写。

## 2. 稳定性契约（必须遵守）

这些不是建议，是 `src/policy` 里的硬规则。UI 只能走 `executeFork`。

| # | 规则 | 防止的事故 |
| --- | --- | --- |
| 1 | `atSeq` 必须是已列出的整数 `turn/end` seq，且不得大于日志末 seq | 宿主在省略/`atSeq` 越界时会**静默改成最后一轮** |
| 2 | 进行中的轮次拒绝分叉，不往回裁 | 宿主 `fork-unavailable`；静默裁上一轮会切错上下文 |
| 3 | `turnTail` 不在 transcript 尾部渲染 | 与官方「在新对话中分支」并排两个按钮 |
| 4 | RPC **不**传 `increaseTitle`；成功拿到 childId 后再改名 | 官方合并路径会在子会话已创建后因改名失败丢 id |
| 5 | 不归档、不 cancel、不自动 prompt、不预填 | 被当成 rewind；源会话被改掉 |
| 6 | 失败必有 `messageKey`，禁止空 catch | 用户以为没发生、其实已创建或已失败 |
| 7 | 家族树：缺失父节点占位；subagent 不当 Git 分支，不猜外祖 | 列表归档/委派导致树崩或画错人 |
| 8 | 文案禁止「回滚 / 撤销」 | 用户以为会恢复磁盘文件 |

宿主 `session.fork` 边界选择锁在 `src/policy/host-boundary.ts`，对照 harness **0.1.0-rc.5**。升级上游先跑 `pnpm test`。

## 3. 不改源码

- 只使用官方 `ISessions.fork` / `open` / `rename` 与已声明插槽。
- 不 patch harness，不 monkey-patch。
- 卸载后子会话仍是普通会话。

## 4. MVP（在契约之内）

1. Header `utilities`：选择已完成轮次 → `executeFork`。
2. `conversation.chat.turnTail`：仅**非尾部**完成轮显示「从此处新建分支」。chain 以 `priority: 50` 注册，不盖官方产物文件。
3. 成功后 `open(childId)`；改名失败仍打开并提示。
4. 家族树 popover：`buildFamilyTree`。

## 5. 明确不做

- 文件回退（`dsh-turn-rewind`）
- 真合并（append-only，无接 seq API）
- 覆盖官方尾部 Branch、改官方扁平侧栏
- v1 的分支 diff（客户端握不住两条冷日志；做了也会不确定）

## 6. 命名

- 包名：`dsh-session-git`
- 插件 id：`session-git`

## 7. 验证

```sh
pnpm run check
```

`pnpm run check` = lint + 类型检查 + policy/`node:test` + vitest jsdom + 构建。升级 harness 后若 `host-boundary` 红，停止发版。
