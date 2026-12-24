# Oracle Forge（行为考卷）

> **给 AI 改过的代码，出一张原版考卷。**

[English README](README.md) · [真实运行报告](docs/demo-report.html) · [网页版介绍](https://MCSA233.github.io/oracle-forge/) · [一键体验](#一键体验windows) · [给 AI 的提示词](#完全不懂代码让-ai-帮你用)

## 60 秒看懂

AI 帮你改代码很快。但它可能把原来正确的地方悄悄改坏，而你和它想到的那几个测试还全都通过。

**Oracle Forge 让原版先出卷：** 从旧代码自动生成 60 道题（普通例子 + 边界 / 结构变异），把旧代码的答案和 SHA-256 封条存好；AI 改完的新代码做同一张卷。一旦有不一样，它会把输入缩到最小，把「哪道题、期望什么、实际什么」摆在你面前。

**不靠模型打分。** 结论来自真实的输入 / 输出比较，不是“另一个 AI 说它改得没问题”。

> 小例子：一个 CSV 转义的重写，5 个人手写的例子全过；原版出的 60 题里找出 **4 处**不一致，最后缩成 **1 个双引号**。修好后 60/60 通过 → [看真实报告](docs/demo-report.html)
>
> **不想安装？[先玩 30 秒小考](https://MCSA233.github.io/oracle-forge/#mini-exam)**：在浏览器里亲手输入一个双引号，看原版和 AI 改写各返回什么。

## 它是什么、叫什么

- **名字**：Oracle Forge。中文口语可以叫它「**行为考卷**」或「行为考卷工具」。
- **类别**：开源**开发者工具**（developer tool）。更具体说，是给 AI 代码改写做「行为验证 / 差异测试」的测试工具；也带 Agent Skill 和 MCP 接口。
- “项目”也能说，但不具体。跟别人介绍时可以说：**“我做了一个给 AI 改代码验货的开源工具。”**
- **它不是**：不是自动改代码的 AI；不是数学意义上的等价证明；不是安全沙箱；不是聊天机器人。

## 它是什么样子的

看一眼 [真实报告（浏览器打开）](docs/demo-report.html)，或直接看截图：

![Oracle Forge 报告截图](docs/demo-report.png)

60 道题、失败 4 道、最小反例缩到 1 个双引号，以及修复后的 60/60 全过。

**网页版 30 秒小考（不用安装）：** 自己输入一个双引号，看原版返回 `""""`、改写返回 `"""`，亲手抓到同款 bug。

![Oracle Forge 30 秒小考](docs/mini-exam.png)

## 三种用法（从零基础到会写代码）

### 1. 零基础 / 只想看看

1. 打开上面的 [真实报告](docs/demo-report.html)，不用安装任何东西。
2. 下载仓库 ZIP 解压后，Windows 双击根目录的 **一键体验.bat**；它会真的跑两个例子，不需要你敲命令。
3. 需要 Node.js 24+（[下载](https://nodejs.org/)）。体验完可以关掉。

### 2. 完全不懂代码，让 AI 帮你用

你需要一个能运行命令的 AI 助手（比如 DeepSeek Harness、Claude Code、Cursor 等）。把仓库链接和下面这段提示词一起发给它，再附上「旧代码」和「AI 改后的代码」：

~~~text
请阅读 https://github.com/MCSA233/oracle-forge 的 README.zh-CN.md 和 skills/oracle-forge/SKILL.md，
按 Oracle Forge 的流程，帮我给下面「旧代码」和「AI 改后的代码」做一次行为验收：

1. 先用旧代码生成并封存考卷（不要修改旧代码；judge 开始后不许重新 seal）。
2. 用同一张考卷给新代码判分。
3. 用中文解释：过了几题、第一处分叉是什么、最小反例是什么。
4. 如果失败，不要直接替我改代码；先让我看反例。

旧代码：<贴代码或文件名>
新代码：<贴代码或文件名>
~~~

更完整的英文 / 中文提示词在 [docs/USE_WITH_AI.md](docs/USE_WITH_AI.md)。

> 为什么不是“让 AI 直接看一眼”？因为普通测试只覆盖你们想到的例子；原版自动出题，更容易撞出“原来对、现在错”的边界。

### 3. 我会写代码

~~~powershell
node --test              # 38 tests
node scripts/verify.mjs  # full chain: tests, LOC, sweeps, visuals, demos
node scripts/demo.mjs    # CSV quote bug: FAIL -> fix -> PASS
node scripts/demo2.mjs   # config default bug: FAIL -> fix -> PASS
~~~

完整命令在 [README.md](README.md) 的 Quick start。

## 两个真实例子

| 例子 | 普通 seeds 全过？ | 封卷结果 | 自动缩小 | 修复后 |
|---|---|---|---|---|
| 01 · CSV 转义（字符串） | 5 个都过 | 4/60 不一致 | 16 → 4 字符：一个双引号 | 60/60 PASS |
| 02 · 配置对象（结构化） | 4 个都过 | 7/60 不一致 | 56 → 2 字符：空对象 {} | 60/60 PASS |

详细输出：[demo-output.txt](docs/demo-output.txt)、[demo2-output.txt](docs/demo2-output.txt)。两个 demo 都是真实运行结果，不是手写数字。

## 怎么看结果

| 你看到 | 人话 |
|---|---|
| PASS_ON_SEALED_EXAM（退出码 0） | 这 60 道封好的题全对。**不是**“以后永远不出错”。 |
| FAIL（退出码 1） | 至少一题不一样；会给出最小 input、期望、实际、差异位置 |
| INVALID / 用法错误（退出码 2） | 考卷被改过、参数不对，或命令根本跑不起来 |
| NOT A PROOF | 没覆盖到的输入仍可能分叉；别把 PASS 说成证明 |
| counterexample / shrink | 自动把出错的输入缩到最小；到不动点才叫 minimized |

## 常见问题

- **我完全不会编程，能用吗？** 能先看报告；想给自己代码用，就用上面「让 AI 帮你用」的提示词。
- **它和普通单元测试什么区别？** 原版自动出边界/结构变异题、先封答案、候选逐题判、最小反例、无 LLM 裁判。
- **能保证代码 100% 没问题吗？** 不能。PASS 只对封存的有限考卷负责；没覆盖的输入仍可能错。
- **安全吗？** 不是沙箱；只跑你信任的命令；不要往里放密码或敏感数据。
- **需要联网/花钱吗？** 本地运行，零第三方依赖，无 API 调用；Node 24+。
- **为什么叫 Oracle？** oracle 是“标准答案来源”的意思；和 Oracle 公司没关系。Forge = 打造一张考卷。

## 参与

- 觉得有用：点个 Star、把具体场景发到 [Discussions](https://github.com/MCSA233/oracle-forge/discussions/1) 或 Issues，或者把本页发给正在用 AI 改代码的朋友。
- 英文长文：[Your AI rewrite passed your tests. Does it pass the original's exam?](https://dev.to/mcsa233/your-ai-rewrite-passed-your-tests-does-it-pass-the-originals-exam-6o3)
- 想贡献：看 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 安全/误报：看 [SECURITY.md](SECURITY.md) 和 [THREAT_MODEL.md](docs/THREAT_MODEL.md)。

**作者：** [A2ZH](https://github.com/MCSA233) · MIT · 没有 LLM 裁判 · PASS 不是等价证明
