# Oracle Forge — Threat Model / Limitations (v0.1–v0.3.0)

## 信任模型

- 目标：防意外篡改与过早松弛。Seal 是 SHA-256 内容哈希，证明 exam 自 seal 后未改。**不是身份签名**：有写权限者能重算 seal。更强保证：把 exam 提交 git 并固定 commit hash。
- **不防恶意 runner**：runner 是用户给的命令，可读写文件/联网；v0.1 不是沙箱。
- **不防恶意候选**：候选若可读 exam 的 expected 就无盲评。这是诚实工作流的预注册。
- **没有 LLM 判官**：仅进程运行 + 规范化 JSON + 比较。

## 已处理的威胁

| 场景 | 行为 |
|---|---|
| exam 改一行 | 重算 seal → INVALID exit 2，不跑候选 |
| 改 oldCommand / name | 同样破坏 seal → exit 2 |
| 候选秒退、不读大 stdin | 吞掉 stdin 错误；exit 0 空 stdout → invalid_json → FAIL；不崩（F1） |
| 合法大 JSON 数字 1e400 | v0.2.1: 真 JSON.rawJSON token，原样传输，不崩不为 null（F2） |
| 普通对象 {"$number":"1e400"} 冒充大数 | v0.2.1: rawJSON 与普通对象可区分 → 不再假 PASS；seed 正常序列化（v0.2 review B） |
| runner 命令不存在/启动失败 | setupError → seal/judge exit 2，不录为 exit:1（F3） |
| old 对所有 case 都失败 | seal 拒绝写 exam（exit 2），避免空考卷假 PASS（F3） |
| timeout 2^31 溢出 | --timeout 上限 2147483647，越界 exit 2（F4） |
| shrink 预算 / 非最小误报 | 198 评估、≤399 runner calls；只有 fixpoint 才 minimized:true（F5） |
| seed 1 MiB 按字符计 | 按 UTF-8 字节计；总 8 MiB（F6） |
| 深 JSON 递归爆栈 | 种子/runner 输出深度 >128 友好拒绝（F7） |
| 输出无限大 | stdout 2 MiB 上限 → oversized |
| 超时/挂死 | 终止进程树（win taskkill /T，posix SIGKILL）→ timeout |
| __proto__ | JSON.parse/own keys；不 eval；不污染对象原型 |
| 输入注入命令行 | 输入只走 stdin，不拼命令行/路径；命令是用户给的 |
| 敏感数据 | exam 原样存 input/expected；.gitignore 排 .oracle-forge；勿提交敏感数据 |

## 仍然限制（明说）

- 没有正式等价证明、无覆盖率保证；未覆盖输入仍可能分歧。PASS 只在 sealed exam 上成立。
- 单次运行、单次比较；不比较状态、时序、副作用、文件、网络。
- 非确定性旧实现：一次快照可能过期；judge 的 oracle 重放校验可发现一部分，但不完备。
- --repeat 稳定性检测留 v0.3。
- 错误比较只按 code（不比较错误消息/类型细节）。
- 默认无并发；200 cases 几分钟？不，数十秒量级；1000+ 会慢。
- 环境（locale/Node 版本/时区/cwd）记录在 exam 外（oldCommand）；不同机器需自备 old。
- 种子要有代表性；生成器不是智能语义理解；变异可能过多无效类型。
- shrink 是贪心/局部；会受候选与预算上限影响，不会假装全局最小。
- 无沙箱、无签名身份、无远程服务。
- Node >=24（JSON.rawJSON）。

## v0.2 / v0.3 边界

v0.2：同功能、同测试、源码非空行 ≤v0.1 50%，无新增功能。
v0.3+：HTTP API adapters、--repeat 稳定性、自动种子提取、GitHub Action、公开考卷。

## v0.3.0 note

v0.3.0 adds onboarding docs, a landing page, prompts and launchers only. No new core safety claims or runtime behavior; the threat model and limits are unchanged from v0.2.2.

## v0.2.2 note

v0.2.0/v0.2.1 had fewer structured-seed mutation branches (lost swap/truncate/nest/path-derived keys). v0.2.2 restores them and adds a regression test. Determinism within a version holds; a cross-version identical RNG sequence is not promised. CSV all-string demo is byte-identical. See docs/RED_TEAM_V0.2.md, docs/LOC.md.
