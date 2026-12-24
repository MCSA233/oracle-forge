# Oracle Forge v0.1–v0.3.0 — Behavioral Contract

状态：v0.3.0（2026-12-24）。v0.2 是同功能重构（源码非空行 936→461，49.3%）；v0.2.1 修正大数标签歧义；v0.2.2 恢复结构化 seed 变异分支；v0.3.0 只加入面向普通人的入门层（README.zh-CN、网页介绍、AI 提示词、一键 demo）与链接检查。核心 CLI/MCP 行为契约与 v0.2.2 相同（版本字符串变 0.3.0）；38 个测试全过，461 非空行。

## 1. 定位

在实现被重写/迁移/升级前，从原实现生成一份有限、可复现、带密封哈希的“行为考卷”（exam）；任何候选实现都可以在考卷上被判分；首个不一致被缩成反例。

- 不调用 LLM / 网络。
- 不声称证明等价。只报告：在这张封存的有限考卷上 PASS_ON_SEALED_EXAM / FAIL。
- 输入输出协议：JSON Lines（单行 JSON），语言无关。

## 2. Runner 协议（v0.1）

- runner 是一条命令，每个 case 启动一次进程。
- 把 case 的 input 编码为一行 JSON + 换行写 stdin，然后关闭 stdin。
- stdout 必须是一个 JSON 值；stderr 仅诊断，不参与比较。
- 成功：exit 0 + stdout 可解析 → {ok:true, value}.
- 失败 / 异常：{ok:false, code}，code ∈ exit:<非零码>、timeout、invalid_json、too_deep、oversized、signal:<名>、command_not_found、spawn_error。
- 等价（v0.1）：
  - 两边 ok:true → canonical JSON 深比较（对象键序无关，数组顺序有关，数字按 JSON 数值语义）。
  - 两边 ok:false → code 相同即一致（不比较 stderr 文本）。
  - 一边成功一边失败 → 不一致。
- 单 case 超时默认 2000ms；--timeout 合法范围 1..2147483647（Node 32-bit setTimeout 上限）。
- stdout 上限 2 MiB；种子每行 ≤1 MiB（UTF-8 字节，不是字符数）、整文件 ≤8 MiB。
- 嵌套深度上限 128 层：深过则 readSeeds 友好报错（exit 2）；runner 输出深过 → outcome too_deep。
- **大数**：JSON 文本允许任意大小数字（如 1e400）。JS JSON.parse 会变 Infinity，JSON.stringify 会变 null，二者都危险。v0.2.1 用 JSON.parse source-token reviver 返回真正的 JSON.rawJSON token（JSON.isRawJSON），原样保存/传输；普通对象 {"$number":"1e400"} 不会被误当数字（v0.2.0 的标记歧义已修）。Node ≥24。
- **runner 启动失败**：命令不存在、spawn error 等导致 setupError，seal/judge 以 exit 2 结束，不得录成普通 exit:1，也不得参与 PASS。
- **拒绝空考卷**：seal 时若所有 case 的 expected 都是 ok:false，直接报错（exit 2），不写 exam。避免坏命令产生一张“同坏命令都能 PASS”的考卷。
- stdin 提前关闭（候选秒退）必须被吞掉；judge 仍产出合法 JSON（F1 回归）。

## 3. 种子与输入生成

- seeds 文件：UTF-8 JSONL，每行一个 JSON 值（空白行忽略；支持开头的 BOM）。
- 每个 seed 必须先进入 exam；剩余名额用确定性 mutator 补到 --cases（默认 200，合法 1..100000）。
  - seeds 多于 --cases：seeds 全部保留；generator.requested 记录用户请求值，generator.target 记录实际目标值。
- category：seed / boundary / mutation / type。
  - boundary：把叶子或根替换为边界值（空串、空白、Unicode、极值、null、[]、{}、__proto__ 等）。
  - mutation：结构变异（删/加键、数组删/重/调换、数值微调、字符串插删）。
  - type：根类型替换 / 类型跨越。
- 确定性：同 seeds + --seed + --cases ⇒ 同输入顺序。--seed 任意字符串。
- 去重：按 canonical JSON。
- 边界池包含：空/空白/\t/\n/\r\n、0/1/-1/极值、数字字符串、true/false/null/NaN/Infinity、a/A/é/中/😀、\u0000、零宽、BOM、长串、引号/反斜杠/路径穿越/__proto__、[], {}, 以及带引号/空白的复合样例。
- 只生成 JSON 值；不生成 undefined/BigInt/NaN/Infinity。

## 4. Exam 文件

--out 目录 / 默认 .oracle-forge / exam.json（UTF-8 pretty JSON）。

~~~json
{
  "format": "oracle-forge/exam/v1",
  "name": "optional human name",
  "createdAt": "ISO8601",
  "oldCommand": "node examples/.../old.mjs",
  "generator": {"seed":"7","requested":200,"target":200,"seedCount":5,"categories":{}},
  "cases": [{"id":"c0001","category":"seed","input":0,"expected":{"ok":true,"value":0}}],
  "seal": "sha256:<64 hex>"
}
~~~

- seal = sha256: + SHA-256(canonicalStringify({format,name,oldCommand,cases}))；oldCommand 缺失时按 null。
- 任何 cases/name/oldCommand 变动未重新 seal ⇒ TAMPERED（exit 2）。
- seal 是完整性（integrity），不是身份签名；能写 exam 的人可重算。README 写明。
- 写 exam 用原子：临时文件 + rename。

## 5. 命令

- seal --old CMD --seeds FILE [--out DIR] [--cases N] [--seed STR] [--timeout MS] [--name STR] [--json]
  - 跑 old 每个 case 记 expected；exit 0 打印摘要并写 exam。
  - old 启动失败 / 全部 expected 为 error → exit 2；不写 exam。
- judge --exam FILE --new CMD [--old CMD] [--timeout MS] [--no-shrink] [--json]
  - 先校验 seal；失败 exit 2，不跑候选。
  - 逐 case 跑 new；若 new 启动失败 → exit 2。
  - 有 mismatch 且 old 可用：先确认 old 对首个 mismatch 重放的结果等于 sealed expected；再用 old+new 缩反例。
  - verdict: PASS_ON_SEALED_EXAM / FAIL / INVALID；exit 0 / 1 / 2。
- inspect --exam FILE [--json]：校验 + 摘要；exit 0/2。
- 每个子命令只接受自己的选项；未知/不适用选项 → exit 2。
- --version、--help。

## 6. Shrink（反例收缩）

- 从一个 mismatch input 开始贪心收缩；每次候选都要 old 与 new 仍不一致。
- 候选：字符串→空/"a"/半长/去首尾；数字→0/1/-1/取整；对象→删键、单键；数组→空、删元素；根→边界。
- **预算**：候选评估最多 198 次 => 每次 old+new 两进程 = 396，加 old 预检 1 + 最终复核 2 = 399 ≤ 400 runner calls。
- **诚实状态**：返回 stop（fixpoint | candidate-limit | budget | verification-failed）、converged、exhausted。只有 stop=fixpoint 才设 minimized:true；预算/候选上限到顶写 NOT proven minimal，不假装最小。报告同时给 evaluations 与 runnerCalls。
- fromTokens/toTokens = canonical JSON 字符数。没有变小则保留原 mismatch。
- 若 old 对首个 mismatch 无法重现 sealed expected（错 --old / 改代码 / 非确定性），跳过 shrink 并说明原因。
- 反例是“局部最小”，不是数学全局最小。

## 7. 报告

- 人类可读（默认）与 --json。
- seal：name、seal、case 数、类别计数、路径、用时。
- judge：verdict、mismatched/total、seal、首个 mismatch 的 id/category/input/expected/actual/diff path、shrink 状态、NOT A PROOF 固定句。
- --json 不包含完整 mismatches 数组，只给 counterexample；所有可机器解析。
- 退出码稳定 0/1/2。

## 8. Agent 接入

- MCP stdio 服务器：bin/oracle-forge-mcp.mjs；工具 oracle_seal / oracle_judge / oracle_inspect；JSON-RPC 2.0；无第三方依赖。
- Skill：skills/oracle-forge/SKILL.md —— 强制先封卷、再判、FAIL 先看反例、PASS 不得说证明。
- MCP 调用的 timeoutMs 也受 runner 的 1..2147483647 校验。

## 9. 安全 / 范围

见 THREAT_MODEL.md。v0.1 不沙箱 runner；文档警示。不提供远程上传。exam 包含输入输出，敏感数据勿提交。
Node 要求：>=24（JSON.rawJSON 与 JSON.parse source access）。

## 10. 验收测试（当前 38 个，node --test 全绿）

见 tests；红队回归：
- F1 300KB seed + 早退候选 → FAIL JSON、不崩（EPIPE）。
- F2 1e400 seal/judge 不崩且保持数值。
- F3 不存在命令 / 全 error old → exit 2、不会 PASS。
- F4 timeout 2147483648 → exit 2。
- F5 shrink budget/converged/exhausted 与 ≤400 runner calls。
- F6 1 MiB 按 UTF-8 字节；F7 深 JSON 友好报错。
- 篡改/错 seal → exit 2；EOF；MCP roundtrip。
- 大数 rawJSON 防伪：普通对象 {"$number":"1e400"} 不可与 1e400 判等。
- v0.2.2：结构化 seed 的 swap/truncate/nest/seed-derived keys 变异与回归测试。
- v0.3.0：入门层与链接检查（不改变核心行为契约）。
