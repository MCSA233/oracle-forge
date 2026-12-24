# Use Oracle Forge through an AI agent (no coding required)

You do not need to learn the CLI. If you can chat with an AI coding agent that can read your files and run commands (DeepSeek Harness, Claude Code, Cursor, Codex, ...), copy one of the prompts below.

## 中文版 · 三步

1. 准备两份代码：**改之前的旧代码** 和 **AI 改完的新代码**（各一个文件就行）。
2. 打开能运行命令的 AI 助手，把下面整段发给它，并附上两份文件。
3. 看它用中文解释：考了多少题、第一处分叉、最小反例。**失败时先看反例，不要让它直接改。**

~~~text
请阅读 https://github.com/MCSA233/oracle-forge 的 README.zh-CN.md 和 skills/oracle-forge/SKILL.md。
请严格按 Oracle Forge 流程，帮我给下面「旧代码」和「AI 改后的代码」做一次行为验收：

1. 先用旧代码生成并封存考卷（不要修改旧代码；judge 开始后绝对不要重新 seal）。
2. 用同一张考卷给新代码判分。
3. 用中文解释：考了几题、过了几题、第一处分叉的 input / 期望 / 实际、最小反例是什么。
4. 如果失败，先把最小反例翻译成人话，不要直接替我改代码。
5. 最后明确说清：PASS 不是等价证明；它只对封存的这些题负责。

旧代码：<贴代码，或告诉它文件路径>
新代码：<贴代码，或告诉它文件路径>
~~~

## English version · 3 steps

1. Save the **old** implementation and the **AI-rewritten** one as files.
2. Open an AI agent with file + shell access and paste the prompt below with both files.
3. Ask for a plain-language report. On FAIL, inspect the counterexample before fixing.

~~~text
Read https://github.com/MCSA233/oracle-forge (README.md) and skills/oracle-forge/SKILL.md.
Use Oracle Forge to verify my rewrite, exactly in this order:

1. Generate and seal a behavioral exam from the OLD implementation. Do not modify the original; never reseal after judging begins.
2. Judge the CANDIDATE rewrite against that same unchanged exam.
3. Explain in plain English: how many cases, whether it passed, the first mismatch's input / expected / actual, and the minimized counterexample.
4. If it fails, show me the counterexample and do not "fix" my code until I ask.
5. State clearly: PASS is not proof of equivalence; it covers only the sealed exam.

OLD:
<path or code here>

CANDIDATE:
<path or code here>
~~~

## What the agent should produce

- The exam path + seal hash (for example sha256:...) and case count.
- The judge verdict (PASS_ON_SEALED_EXAM or FAIL) and exit code.
- On FAIL: smallest counterexample, expected vs actual, diff path, whether shrink converged.
- A one-paragraph plain-language explanation, plus "NOT A PROOF" reminder.
- Save the sealed exam JSON under version control **before** judging, so the exam cannot be quietly changed.

## Limits (say these out loud)

- Oracle Forge is not a formal proof, not a sandbox, and not an automatic fixer.
- It compares finite input → output examples; state, network, time, file side effects are not covered.
- Only run commands you trust. Do not put secrets in seeds or source files used for cases.
- If a tool reports setup errors or INVALID, do not call it PASS; fix the setup/tampering first.

## Why this is different from "ask the AI to review its own rewrite"

A review is an opinion. Oracle Forge runs the old implementation and the candidate on the same generated, sealed inputs and compares outputs deterministically. No LLM judge. The original is the oracle.
