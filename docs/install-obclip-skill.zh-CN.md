# 安装 Codex Skill

这个仓库里包含一个可安装的 Codex skill，路径是：

- `https://github.com/Rycen7822/obclip-skill/tree/main/skills/obclip`

## 一句话安装提示

直接把下面这句话发给另一个 Codex agent：

```text
Use $skill-installer to install the skill from https://github.com/Rycen7822/obclip-skill/tree/main/skills/obclip
```

安装完成后，重启 Codex，让新 skill 被发现。

## 这个 Skill 解决什么问题

- 安装或校验 `@harris7/obclip` npm 包
- 为目标页面选择正确的浏览器模式
- 在不反复试错的前提下使用 `--settle-ms` 和 `--wait-selector`
- 把笔记保存到磁盘，或者打开到 Obsidian
- 处理常见的 Windows 路径、浏览器状态和页面不完整问题
