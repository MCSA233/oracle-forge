# Oracle Forge · 大局规划

> 主项目计划。原则：**先有可证伪的承诺，再做花活；每一步都要有退出标准（Gate）与证明。**
> 日期：2026-12-23 起；可持续到 2027 年。

## 0. 一句话 / 用户

**Oracle Forge：在 AI 改代码前，让原版先出一张封好的考卷。**
- 用户：想让 AI 重写、迁移、升级一个已有实现的开发者；用 AI 做重构但不信任 “all tests pass” 的团队。
- 用户要的：不是更多手写测试，而是把原始实现的行为变成一份预先封存、可自动重放、能缩小反例的考卷。
- 入口：一条命令 → 一份 exam → 一份 verdict。以后可由任何 agent 通过 MCP / Skill 调。

## 1. 边界与诚实

**我们做什么**：有限、封存、可重放、可缩小的黑盒行为差分。
**我们不做什么**：不声称证明等价；不做 LLM 裁判；不逆向源码；不自动做任意 API。没找到差异 = “在这张考卷上没挂”，不是“等价”。

## 2. 差异化（写进 README，不回避竞品）

| 已有 | 它们做什么 | 我们不一样 |
|---|---|---|
| REA | 看穿黑盒，evidence | 不判重建对错；我们只做行为考卷 |
| zerodiff | 记录真实调用→回放 | 我们主动生成边界/变异输入并封卷，不只需要已有流量 |
| port-anything | help→CLI 案例 | 语义级 JSON 协议，可被任何语言/函数适配；封存与缩证为一等公民 |
| unit/golden tests | 人想要的用例 | 先封卷、自动变异；目标专打“人没想到”的边界 |
| patch ablations | 哪些补丁必要 | 我们判“两个实现是否等价”，不消融 |

## 3. 架构（v0.1）

~~~
seed corpus (JSONL) + boundary mutators
        │
        ▼
seal  ──────────────────────────── 旧实现（oracle）逐例运行 → expected
        │        └─ exam.json（inputs + expected + hashes + meta）
        ▼
judge ── 候选实现（new）逐例运行 → compare canonical → mismatch?
        │         ├─ no → verdict:PASS_ON_SEALED_EXAM（附 coverage）
        │         └─ yes → shrink input → minimal counterexample → verdict:FAIL
        ▼
report / exit code
~~~

- exam.json = canonical bytes；sealHash = SHA-256(canonical seal content)。
- 比较器只做确定性 JSON 规范化（键排序，允许项目指定忽略路径/容差）。
- 每条判定带 raw hash；不能重跑验证的 PASS 不算 PASS。
- 零依赖 Node ESM；CLI、MCP、Skill 共用同一个 core。

## 4. 阶段 / Gate（做完一阶段写复盘）

### Phase 0 — 研究 / 方向（DONE 2026-12-23）
- 产出：研究/工具与实验/rea解剖与空白.md、痛点与查重.md、方向决策.md。
- Gate：≥2 独立信息源、候选比较、已查重；结论 D1/Oracle Forge。

### Phase 1 — 规格 / 威胁模型
- 文档：docs/SPEC.md、docs/THREAT_MODEL.md。
- 输入协议、canonical JSON、封卷格式、退出码、篡改场景、非确定性、超时、隐私。
- Gate：能从规格写测试；不再一边写码一边改契约。

### Phase 2 — v0.1 MVP（可运行）
- bin/oracle-forge.mjs（seal/judge/inspect）；core.mjs（generator/runner/comparator/hash/shrink）。
- examples/：old/new 对 + seeds；真实运行。
- Gate：node --test 全绿；demo FAIL 显示最小反例；PASS 也产 summary；npm pack 可装；记录 LOC；commit v0.1.0。

### Phase 3 — 红队 / 找错
- 独立子 agent 只看规格和仓库，尝试：伪造 PASS、篡改 exam、非确定性旧版、超大/恶意 JSON、路径/子进程注入、异常 vs 错误输出、超时、utf8、重复键。
- Gate：每个 attack 有 test 或 documented limitation；修复 blocker；用已知 bug 评估发现率，记录数字。

### Phase 4 — v0.2：代码砍半（硬要求）
- 同功能同测试，源码非空行 ≤50% v0.1（脚本自动量；只算 src，不算 docs/tests）。
- 精简办法：去掉抽象/重复、合并函数、统一错误类型。
- Gate：全部测试（+新增）通过；LOC 脚本输出达标；tag v0.2.0。

### Phase 5 — 杀手 demo / 传播
- 2–3 个 demo：真实库升级/重写差异；“99% 测试都过但边界挂了”；PASS 正面例子。
- 30 秒 GIF/截图、HTML report、bench 数字。
- Gate：npm run demo 一条命令可重复；截图真实；README 可直接贴 GitHub。

### Phase 6 — 公开准备 / 持续
- README EN+ZH、LICENSE、CONTRIBUTING、CI、issue 模板、CHANGELOG、release tarball。
- GitHub repo 发布需用户凭据；无凭据时只准备，不假称已发布。
- 收集 3–5 个真实用户试用反馈（不能编造）；v0.3 路线：HTTP API、更多 seed 语法、CI 集成、公开考卷。
- 每周复盘；不达 Gate 不宣布下一阶段。

## 5. 成功指标（v0.1）

- 100% 测试过；至少 8 个 core tests + 3 个端到端；npm test 一键复现。
- 已知缺陷案例：至少 1 个“普通样例全过、边界分叉”被自动找到；最小反例尽量 ≤10 tokens。
- 封卷篡改必须被 detect（exit 2）；候选不调用 LLM；无网络。
- v0.2 源文件非空行 ≤v0.1 的 50%。
- 不夸大：README 写 limits 和“不能证明等价”。

## 6. 风险 / 对治

1. 生成器太随机→考卷弱：种子语义变异+边界池+固定种子可复现；报告写唯一输入数/类别覆盖。
2. 旧程序非确定性→假失败：seal 阶段可 repeats 检测不稳定；不确定题标 UNSTABLE，不放入判分。
3. 候选超时/进程泄漏：超时杀死子进程树；每 case 有上限。
4. 用户误以为通过=证明：verdict 全名 PASS_ON_SEALED_EXAM；输出+README 反复写。
5. 与已有工具雷同：README 竞品表 + 封卷/预注册/最小反例/零 LLM 四个差异点。
6. 大时间但无聊：越做越要收窄、可运行、可 demo，不铺大摊子。

## 7. 命名

- 工作名：Oracle Forge（repo oracle-forge，CLI 暂 oracle-forge）。
- 发布前检查 npm/GitHub 同名与商标；若冲突改名。不要提前宣称已发布。
