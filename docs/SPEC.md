# Oracle Forge v0.1 — Behavioral Contract

状态：设计定稿 v0.1（2026-12-23）。实现必须跟随本文件；若需改契约，先改 SPEC 再做测试。

## 1. 定位

在一个实现被重写/迁移/升级之前，从原实现生成一份有限、可复现、带密封哈希的“行为考卷”（exam）。
任何候选实现都可以在考卷上被判分；首个不一致被缩小为最小反例。

- 不调用任何 LLM / 网络服务。
- 不声称证明等价。只报告：在本次封存考卷上 PASS / FAIL。
- 输入输出协议是 JSON Lines（单行 JSON），语言无关。

## 2. Runner 协议（v0.1）

- runner 是一条命令（例如 node old.mjs），每个 case 启动一次进程。
- 把 case 的 input 编码成一行 JSON + 换行写入 stdin，然后关闭 stdin。
- stdout 必须是一个 JSON 值（可带首尾空白）；stderr 只作诊断，不参与比较。
- 退出码 0 且 stdout 能解析：outcome = {ok:true, value: parsed}
- 其它情况：outcome = {ok:false, code: ...}，code 为：exit:<非零码>、timeout、invalid_json、signal:<信号名>。
- 等价（v0.1）：
  - 两边 ok:true → canonical JSON 深比较（对象键顺序无关，数组顺序有关，数字按 JSON 数值语义）。
  - 两边 ok:false → code 相同即一致；不比较 stderr。
  - 一边成功一边失败 → 不一致。
- 单 case 超时默认 2000ms（--timeout）。超时记 timeout。
- stdout 上限 2 MiB，超出记 oversized；输入种子每行上限 1 MiB，总种子上限 8 MiB。

## 3. 种子与输入生成

- 种子文件：UTF-8 JSONL，每行一个 JSON 值（空白行忽略）。
- seeds 里的每个值都进入 exam；剩余名额用确定性 mutator 补到 --cases（默认 200；seeds 多于 --cases 时 seeds 全部保留）。
- category：seed / boundary / mutation / type。
  - seed：原始种子
  - boundary：把叶子或根替换为边界值（空串、空白、Unicode、极值、null、[]、{}、重复键等）
  - mutation：结构变异（删键、加键、数组删/重/调换、数值微调、字符串插删）
  - type：根类型替换 / 类型跨越
- 确定性：同 seeds + --seed + --cases ⇒ 同输入顺序（规范化后完全相同）。--seed 可为任意字符串。
- 去重：按 canonical JSON；保留生成顺序。
- 边界池：null, true, false, 0, -1, 1, 2, 0.5, -0.1, 1e9, 2^31-1, 2^53-1, "", " ", "\t", "\n", "0", "01", "-1", "1e3", "true", "null", "NaN", "Infinity", "a", "A", "é", "中", "😀", zero-width, BOM, "\u0000", 256×a, 2048×a, JSON 特殊字符, 路径穿越, __proto__, [], {}, [[]], 嵌套。
- 不生成 undefined、BigInt、NaN、Infinity（JSON 不允许）。

## 4. Exam 文件

--out 目录/默认 .oracle-forge/exam.json（UTF-8 pretty JSON 2 spaces）。

~~~json
{
  "format": "oracle-forge/exam/v1",
  "name": "optional human name",
  "createdAt": "ISO8601",
  "oldCommand": "node examples/.../old.mjs",
  "generator": {"seed":"7","requested":200,"seedCount":6,"categories":{}},
  "cases": [{"id":"c0001","category":"seed","input":0,"expected":{"ok":true,"value":0}}],
  "seal": "sha256:<64 hex>"
}
~~~

- seal = sha256: + SHA-256(canonicalStringify({format,name,oldCommand,cases}))（oldCommand 缺失时写 null）。
- 任何 cases/name 变动未重新 seal ⇒ TAMPERED（exit 2）。
- seal 是完整性（integrity），不是身份签名；有写权限者可重算。README 必须写明。
- 写 exam 用原子：临时文件 + rename。

## 5. 命令

- seal --old CMD --seeds FILE [--out DIR] [--cases N] [--seed STR] [--timeout MS] [--name STR] [--json]
  - 跑 old 对每个 case 记 expected；exit 0；打印摘要并写 exam。旧实现失败不影响 seal（expected 是 ok:false）。
- judge --exam FILE --new CMD [--old CMD] [--timeout MS] [--no-shrink] [--json]
  - 先校验 seal（失败 exit 2，不跑候选）。
  - 逐 case 跑 new，对比 expected；统计 mismatch。
  - 若 mismatch 且有 old（--old 优先，否则 exam.oldCommand）→ 对第一个 mismatch shrink；每次候选都要 old 与 new 仍 mismatch；最多 400 次。
  - verdict: PASS_ON_SEALED_EXAM / FAIL / INVALID；exit 0 / 1 / 2。
- inspect --exam FILE [--json]：校验 seal，打印摘要；exit 0/2。
- --version、--help。

## 6. Shrink

- 定义：一个输入 I，old 与 new 结果仍不一致。
- 从首个 mismatch input 做确定性贪心收缩；每次猜测都重跑 old+new 验证。
- 候选：字符串→""、"a"、half、去首尾；数字→0、1、-1、取整/半；对象→删每个键、值递归；数组→空、删元素、元素递归；根→边界池。
- 到不动点即 minimal。记录 fromTokens/toTokens（canonical JSON 字符数）；无改善保留原。old 不可用或 --no-shrink 标 skipped。

## 7. 报告

- 人类可读（默认）与 --json：seal 前 16 位 + case 数 + 类别；judge 的 verdict、mismatch/total、expected/actual、diff path、original/minimal、NOT A PROOF 固定句。
- 退出码稳定 0/1/2。

## 8. 安全 / 范围

见 THREAT_MODEL.md。v0.1 不沙箱 runner；文档警示。不提供远程上传。exam 包含输入输出，敏感数据勿提交。

## 9. 验收 tests（最少）

1) classify: ok/exit/invalid_json/timeout。
2) compare: 键顺序、1 vs 1.0、数组顺序、嵌套。
3) generate: deterministic、seeds included、count、categories、dedupe。
4) seal: 语义稳定、篡改检测。
5) judge: pass fixture、fail fixture、tampered exam exit 2。
6) shrink: known mismatch 缩到小输入仍 mismatch。
7) e2e CLI: seal→judge PASS/FAIL；exit 0/1/2。
8) node --test 全绿。
