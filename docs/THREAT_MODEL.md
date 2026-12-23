# Oracle Forge — Threat Model / Limitations (v0.1)

## 信任模型

- 目标：防意外篡改与过早松弛。Seal 是内容哈希（SHA-256），证明 exam.json 自 seal 后未改动。**不是身份签名**：能写 exam 的人可重算 seal。要更强保证：把 exam.json 提交 git 并固定 commit hash。
- **不防恶意 runner**：runner 是用户给的命令；可读写文件/联网。v0.1 不是沙箱。
- **不防恶意候选**：候选若同机可看 exam 的 expected。这是“诚实工作流”的预注册，不是密码学盲评。
- **没有 LLM**：判官只跑进程、规范化 JSON、比较。

## 威胁 / 失误与处理

| 场景 | 行为 |
|---|---|
| exam 被改一行 | judge 重算 seal，INVALID (exit 2)，不跑候选 |
| 两边都非零退出 | 视为一致（v0.1 只比较 code；不比较异常消息） |
| 一个 exit 0 合法 JSON，另一个 exit 1 | 不一致 |
| 超时 | outcome timeout；两边 timeout 视为一致 |
| 旧实现非确定性 | v0.1 只跑一次，可能标 FAIL；README 提示先确认原函数确定性；--repeat 留 v0.2 |
| 无限/超大输出 | stdout 2 MiB 上限，超出 outcome oversized；种子行 1 MiB、总 8 MiB |
| 恶意 JSON __proto__ | 用 JSON.parse；比较只 hasOwnProperty；canonical 时键排序数组/字符串拼；不 eval |
| 恶意 runner 命令 | 用户自己提供，等价于自己运行 shell；不要运行不明 runner |
| 路径穿越 via input | input 只从 stdin 传，不拼命令行/路径 |
| 敏感数据 | seal 原样存 expected；警告勿提交敏感数据；.gitignore 加 .oracle-forge/ |
| shrink 失控 | 最多 400 次候选评估，每次 timeout；--no-shrink |
| 无颜色终端 | NO_COLOR；--json 给机器 |
| 命令含引号空格 | shell 执行原样字符串；文档提示引号，未来支持 config 数组 |

## 尚未覆盖（明说）

- 无正式等价证明、无 coverage 保证；未覆盖边界仍会漏。
- 默认无并发；500 cases 可能慢。
- 只比较单次调用的输入→输出；不比较状态、时序、副作用、网络、文件写入。
- 环境差异（locale、时区、Node 版本）未固定。
- 没自动从仓库提取种子；用户需给 seeds。
- 出错比较只按 code，可能漏 error type 差异。
- 没有加密签名/身份。
- 没有安全隔离；不可信命令别当 runner。

## 版本边界

v0.2：减代码，不加新功能（除 red-team blocker）→ 同测试全过、源码非空行 ≤v0.1 的 50%。
v0.3+：HTTP API adapters、repeats 稳定性、seed extractor、MCP、公开考卷。
