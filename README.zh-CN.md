# obclip

[English README](./README.md)

`obclip` 是一个本地 CLI 工具，用来把网页裁剪为与 Obsidian 兼容的笔记。

发布后的 npm 包名：`@harris7/obclip`
安装后的命令名：`obclip`

它遵循与 Obsidian Clipper 扩展相同的高层执行主链路：

`URL -> live DOM 抽取 -> 模板构建 -> stdout / 文件 / Obsidian`

这个仓库是典型的 CLI-first 项目，主要面向 agent、脚本和本地自动化，不包含浏览器扩展 UI 或云端工作流。

## Codex Skill

这个仓库同时包含一个可安装的 Codex skill，路径在 [skills/obclip](./skills/obclip)。

让另一个 Codex agent 一句话安装这套 skill：

```text
Use $skill-installer to install the skill from https://github.com/Rycen7822/obclip-skill/tree/main/skills/obclip
```

可直接给 agent 查看的安装入口文件：

- [docs/install-obclip-skill.zh-CN.md](./docs/install-obclip-skill.zh-CN.md)
- [docs/install-obclip-skill.txt](./docs/install-obclip-skill.txt)

## 功能亮点

- 通过 Playwright 打开页面并抽取 live DOM，而不是只抓原始 HTML。
- 按与 Obsidian Clipper 兼容的模板结构生成 Markdown。
- 支持 stdout、文件保存和 Obsidian 打开流程。
- 既可以使用 Playwright 自带 Chromium，也可以接入真实 Chromium 系浏览器。
- 支持持久化浏览器 profile，便于复用登录态。

## 安装

### 运行要求

- Node.js `>= 18`
- 如果要使用 `--open`，需要安装 Obsidian 桌面应用
- 一个浏览器运行时：
  - 默认模式使用 Playwright Chromium
  - 或通过 `--browser-executable` 指向你自己的 Chromium 系浏览器

### 通过 npm 安装

全局安装：

```bash
npm install -g @harris7/obclip
obclip --help
```

不全局安装，直接运行：

```bash
npx @harris7/obclip --help
npx @harris7/obclip https://example.com
```

安装到当前项目后再调用：

```bash
npm install @harris7/obclip
npx @harris7/obclip https://example.com
```

如果你要使用默认的 Playwright 浏览器运行时，安装包后还需要执行一次：

```bash
npx playwright install chromium
```

如果你始终通过 `--browser-executable` 使用自己的浏览器，这一步可以跳过。

### 本地安装

```bash
npm install
npx playwright install chromium
npm run build
```

如果你始终通过 `--browser-executable` 使用自己的浏览器，那么 `npx playwright install chromium` 可以跳过。

### 开发验证

```bash
npm run typecheck
npm test
```

## 快速开始

安装后的直接调用：

```powershell
obclip https://example.com
```

通过 `npx` 调用：

```powershell
npx @harris7/obclip https://example.com
```

直接在仓库里运行：

```powershell
node .\dist\cli.cjs https://example.com
```

如果你希望把 `obclip` 暴露成当前机器上的本地命令：

```powershell
npm link
obclip https://example.com
```

## CLI 用法

```text
obclip <url> [--template <file|dir>] [--output <path>] [--open] [--vault <name>] [--uri] [--silent]
             [--browser-executable <path>] [--browser-profile <dir>] [--headful]
             [--settle-ms <ms>] [--wait-selector <css>]
obclip --help
obclip --version
```

### 参数说明

- `--template <file|dir>`：加载单个模板 JSON 文件，或者递归加载目录下的所有 JSON 模板。
- `--output <path>`：把 Markdown 写入磁盘，而不是输出到 stdout。
- `--open`：把生成后的笔记发送到 Obsidian。
- `--vault <name>`：打开到 Obsidian 时覆盖模板里的 vault。
- `--uri`：即使本机有 Obsidian CLI，也强制走 `obsidian://` URI 模式。
- `--silent`：把 silent 模式传给 URI 回退路径。
- `--browser-executable <path>`：显式指定一个 Chromium 系浏览器可执行文件，而不是使用 Playwright 自带浏览器。
- `--browser-profile <dir>`：指定持久化浏览器 profile 目录。
- `--headful`：以有界面模式启动浏览器，而不是默认 headless。
- `--settle-ms <ms>`：导航完成后，在开始抽取前额外等待的毫秒数。
- `--wait-selector <css>`：在抽取前等待指定 DOM selector。

## 使用示例

默认模式：

```powershell
node .\dist\cli.cjs https://example.com/article
```

输出到目录：

```powershell
node .\dist\cli.cjs https://example.com/article --output .\out\
```

使用真实 Chromium 可执行文件：

```powershell
node .\dist\cli.cjs https://example.com/article --browser-executable "D:\app\chrome-win\chrome.exe"
```

使用专用浏览器 profile 复用登录态：

```powershell
node .\dist\cli.cjs https://example.com/article --browser-executable "D:\app\chrome-win\chrome.exe" --browser-profile "D:\obclip-profile" --headful
```

处理较慢的 SPA 页面：

```powershell
node .\dist\cli.cjs https://example.com/article --settle-ms 3000
```

等待明确的正文容器：

```powershell
node .\dist\cli.cjs https://example.com/article --wait-selector "article" --settle-ms 2000
```

保存到文件并同时打开到 Obsidian：

```powershell
node .\dist\cli.cjs https://example.com/article --output .\out\ --open --vault Work
```

## 浏览器运行模式

### 默认模式

- 使用 Playwright 自带 Chromium。
- 使用临时浏览器上下文。
- 不保留跨运行的登录态。
- 更适合公开页面和简单自动化。

### 真实 Chromium 模式

通过 `--browser-executable` 启用。

- 使用你自己的 Chromium 系浏览器程序。
- 可以配合 `--browser-profile` 复用站点登录态。
- 可以配合 `--headful` 手动登录或观察页面真实渲染情况。

> 不要把 `--browser-profile` 指到你日常 Chrome 的默认 profile。
> 建议给 `obclip` 单独准备一个目录。

## 等待策略

开始抽取前，`obclip` 会按三层等待模型执行：

1. 页面导航
2. 浏览器 ready state
3. 内容根节点就绪

内容根节点就绪规则如下：

- 如果传了 `--wait-selector`，就等待这个 selector。
- 否则走一层内置的轻量自动等待。
- 无论走哪条路径，`--settle-ms` 都会作为额外固定延迟继续生效。

经验规则：

- 页面只是慢，就先用 `--settle-ms`。
- 页面壳先出来、正文后挂载，就用 `--wait-selector`。
- 页面需要登录，就优先解决 `--browser-profile`。

更细的 agent 使用说明见 [docs/agent-browser-waiting.md](./docs/agent-browser-waiting.md)。

## 模板规则

如果不传 `--template`，`obclip` 会使用内置默认模板：

- [src/templates/default.json](./src/templates/default.json)

如果 `--template` 指向单个文件：

- 文件内容可以是一个模板对象。
- 也可以是一个模板对象数组。

如果 `--template` 指向目录：

- 会递归加载该目录下所有 `*.json` 文件。
- 文件会先按路径排序，再依次加载。
- 模板选择顺序是：
  1. 首个命中的 trigger 模板
  2. 唯一一个没有 trigger 的模板
  3. 如果仍无法唯一确定，则显式报错

trigger 规则：

- 字符串 trigger 使用 URL 前缀匹配。
- 正则 trigger 使用 `/.../`。
- schema trigger 使用上游兼容的 `schema:` 逻辑。

## 输出行为

默认输出到 stdout，这是最适合脚本和 agent 串联的模式。

当 `--output` 成功写入时，`obclip` 会把最终保存路径打印到 stderr，这样 stdout 仍然可以安全地用于管道传递正文。

如果 `--output` 指向目录：

- 笔记会写到 `<output>/<template path>/<sanitized note name>.md`。

如果 `--output` 指向文件：

- 直接覆盖那个文件。

Windows 路径说明：

- `D:\data\Clippings\` 一定会按目录处理。
- `D:\data\Clippings` 只有在该目录已存在时才会按目录处理。
- 如果 `D:\data\Clippings` 还不存在，当前实现会把它当成文件路径。

`--open` 规则：

- `obclip` 优先使用 vendored 的上游 `openInObsidian()` 流程。
- 如果 `PATH` 中存在 `obsidian` CLI，且没有传 `--uri`，则优先走 CLI。
- 否则回退到 `obsidian://`。

`--output` 和 `--open` 可以同时使用。

## 常见问题

### PowerShell 提示 `obclip` 不是内部或外部命令

只有在全局安装或 `npm link` 之后，`obclip` 才会作为终端命令出现在 `PATH` 中。

你可以这样用：

```powershell
obclip https://example.com
npx @harris7/obclip https://example.com
npm install -g @harris7/obclip
node .\dist\cli.cjs https://example.com
npm link
obclip https://example.com
```

### 生成的笔记不完整

最常见的原因：

- 页面还在水合
- 页面需要登录
- 页面壳先出现，但正文还没挂载

建议按这个顺序排查：

1. 先加 `--settle-ms`
2. 再加 `--wait-selector`
3. 如果页面需要登录，改用 `--browser-profile`
4. 如果还不确定浏览器实际看到的是什么，再加 `--headful`

### 浏览器扩展能截到，CLI 截不到

这通常意味着浏览器扩展是在“已经打开、已经登录”的页面上抽取，而 CLI 是在“新启动的自动化浏览器会话”里重新打开页面。

这种情况下，通常需要：

- 专用持久化浏览器 profile
- 真实 Chromium 可执行文件
- 更多等待时间或显式 selector

### Windows 下 `--output` 被当成文件而不是目录

如果你想明确表示“这是一个新目录”，建议这样写：

```powershell
--output "D:\data\Clippings\"
```

如果路径不存在，且末尾没有 `\`，当前实现可能把它当成文件路径。

## 范围

当前已支持：

- 基于 Playwright Chromium 的 live DOM 抽取
- 显式 Chromium 可执行文件支持
- 专用持久化 profile 支持
- 与上游兼容的模板结构
- 按 URL 或 schema trigger 自动匹配目录模板
- stdout、文件输出和 Obsidian 打开路径

当前明确不支持：

- 浏览器扩展 popup、side panel 或 settings UI
- highlight 持久化
- prompt 或 interpreter 执行
- Chrome Sync 迁移
- cookie 导入或登录态注入
- 截图或分享流程
- 对外公开的 `--html` 或 `--json` 模式
- 其他浏览器后端

更细的能力边界见 [docs/template-boundaries.md](./docs/template-boundaries.md)。

## 项目文档

- [docs/install-obclip-skill.zh-CN.md](./docs/install-obclip-skill.zh-CN.md)
- [docs/agent-browser-waiting.md](./docs/agent-browser-waiting.md)
- [docs/publishing.md](./docs/publishing.md)
- [docs/template-boundaries.md](./docs/template-boundaries.md)
- [docs/vendor-maintenance.md](./docs/vendor-maintenance.md)

## 开发说明

`obclip` 会把上游 Obsidian Clipper 的内部逻辑 vendor 到 `vendor/obsidian-clipper`，CLI 自己的适配层保留在 `src/`。

vendor 维护规则和上游升级流程见 [docs/vendor-maintenance.md](./docs/vendor-maintenance.md)。
