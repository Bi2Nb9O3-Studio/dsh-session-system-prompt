# 对话系统提示词

给**单个对话**追加或替换系统提示词，不影响其他对话、其他工作区或子代理的会话。

DeepSeek Harness (DSH) 插件：一个「系统提示词」按钮 + 编辑面板 + `/systemprompt` 命令。选择写入该对话的会话日志，重启、继续、分支都不会丢。


## 使用

对话输入框工具行的最左侧有一个「系统提示词」按钮（已设置时前面带一个小圆点）。点开后在面板里编辑：

- **追加**（默认）：保留 DSH 原本生成的系统提示词，把这段文字作为最后一节追加进去。
- **替换**：这段文字成为该对话完整、唯一的系统提示词；原本的工具使用规范、环境说明、技能说明等全部不再发送。

点「保存」从该对话的**下一步请求**开始生效，面板里会显示「已保存」；「清除」需要点两次确认；「取消」放弃本次编辑。设置保存在该对话的会话日志里，重新打开、继续或分支该对话时仍然有效。

## 命令

面板之外也可以直接用命令：

```
/systemprompt show               查看本对话的系统提示词
/systemprompt append <文本>      在原有系统提示词后追加一段指令
/systemprompt replace <文本>     用这段文本替换整个系统提示词
/systemprompt clear              清除本对话的设置
/systemprompt help               显示这段用法
```

## 边界

- 只作用于**当前对话的 Agent 作用域**。每个对话各自保存，互不影响。
- 追加的文字会进入该对话之后**每一次**模型请求的系统提示词，会占用 token，也会影响该对话的前缀缓存；替换模式把系统提示词整体换掉，token 通常明显减少，但 DSH 的工具与安全规范也随之消失。
- 只接受纯文本，最多 20000 字符；文本按字面写入，不做 `{{变量}}` 插值。
- 只改变系统提示词，不改变沙箱模式、审批策略、权限或模型选择。
- 设置以 `/systemprompt` 命令记录（`command/run`）的形式存在该对话的日志里：删除会话时设置一并消失；分支（fork）继承分支点之前已记录的设置。
- 修改本插件的 Host 代码后需要重启 DSH 才会加载新模块。

## 仓库结构

| 文件 | 作用 |
|---|---|
| `index.js` | Host 半：`/systemprompt` 命令、`sessionSystemPrompt` 投影、按 agent 作用域注册提示词 section |
| `client.js` | Client 半：输入框工具行的「系统提示词」按钮与编辑面板 |
| `cordis.patch.yml` | 组合包 patch：插入 id 为 `session-system-prompt` 的 Host 行 |
| `locale/*.json` | 插件管理页的标题与描述 |
| `icon.svg` | 插件图标 |
| `test/host.test.mjs` | Host 纯逻辑断言（`npm test`） |

## 安装

本地目录安装：**设置 → 插件 → 添加插件**，选择本目录；或在 DSH 里用 `plugin_manager` 的 `install_bundle` 传入本目录的绝对路径。安装后刷新页面，按钮出现在输入框工具行左侧。

## 开发与测试

```sh
node --check index.js && node --check client.js
node test/host.test.mjs
```

- 改 `client.js` 后刷新页面即可生效（本地链接安装时）。
- 改 `index.js` 后需要重启 DSH 才会加载新的 Host 模块。
- 无运行时依赖：不 import 任何 DSH 包，只用 `ctx` 上注入的服务。

## 生成说明

本仓库的代码由 **DeepSeek V4.1 Flash** 生成，在 DeepSeek Harness 中完成实现、测试与调试。

## 许可

[CC0 1.0 Universal](LICENSE) —— 公共领域贡献，可自由使用、修改、再分发。
