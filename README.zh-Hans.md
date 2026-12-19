# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

设置 DeepSeek Harness 使用韩语写作的方式。聊天采用口语化语气，代码审查使用简洁措辞，客户通知使用正式敬语。这些选择可按项目或会话保存。

Natural Korean 会在模型响应之前向系统提示添加指令。它要求模型保留代码、命令、引用文本、数值和技术术语。该插件不会发起额外的模型调用，也不会改动生成的回答。

## 安装

需要 Node.js 22.18 或更高版本、位于 PATH 中的 pnpm，以及 DeepSeek Harness 0.2.2-rc.5 或更高版本。该插件不设版本上限。升级前，请保留一份旧版包以及配置文件的 `cordis.patch.yml`。

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

如果你的包管理器延迟了新版本的发布，请从 [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) 下载归档文件，并在下载目录中运行以下命令。

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.50.0.tgz
```

## 选择风格

1. 重启 DeepSeek Harness，打开 **Plugins → Natural Korean**。
2. 选择一个**推荐风格**并对比内置示例。更改界面语言不会影响韩语指令和示例。
3. 选择**应用设置**。在新的聊天中运行 `/natural-korean` 以查看该会话的指令。

在**精确表达（可选）**中，可以分别开启人物关系、比较顺序和完整句子选项。三项默认关闭。请在全局预览中检查省略的指令。点击预算按钮可提高上限以容纳所有全局指令。取消选择后，新上限仍然保留。

已保存的 v1.48 指令保持不变。比较顺序和完整句子选项可以通过**指令版本**在 v1.48 和 v1.49 之间切换。新开启时使用 v1.49。

在比较顺序的指令版本中，可手动选择 v1.50 的三种方式：区分必用词和输出顺序、以指定主体逐项判断，或同时使用两者。请在预览中检查预算。

![Natural Korean settings in DeepSeek Harness](docs/images/settings-zh.png)

| 预设 | 语气 | 回答长度 | 文档类型 |
| --- | --- | --- | --- |
| 自然默认 | 自动 | 自动 | 通用 |
| 轻松对话 | 礼貌口语 | 自动 | 通用 |
| 简洁开发 | 自动 | 简洁 | 开发 |
| 专业商务 | 正式敬语 | 自动 | 商务 |
| 自然写作 | 自动 | 详细 | 写作 |

预设只会更改这三项默认值。你的个人指令、术语表和项目覆盖设置会保持不变。选择**重新加载**可丢弃未保存的草稿。**载入上次的设置**会打开最近一次保存的备份供查看。应用它即可创建新的修订版本。

更新后，打开**导入设置**，按当前规则检查旧版 JSON 备份。确认排除项和影响范围后，点击**替换草稿**。此操作仅更改编辑器内容，应用设置后才会保存。

## 自定义项目

在**高级设置**下打开**项目、会话和配置方案**。添加项目的绝对路径，并选择配置文件或设置单独的规则。例如，保留 `Codex` 不翻译，并为 `Repository` 使用你偏好的韩语术语。默认仅在预算足够时加入完整术语表。选择**文体规则优先**可保留写作规则，选择**重要术语优先**可按优先级纳入预算允许的完整条目。保存前可查看省略条目数、移除的规则及所需的额外预算。

保存前，展开受影响的范围，查看新增、移除或精简的规则。选择子代理并输入顶层父会话信息即可比较委派结果。额外预算按所有符合条件的指令估算。

要查看哪些设置已生效，请在聊天中运行以下命令。

| 命令 | 显示内容 |
| --- | --- |
| `/natural-korean detail` | 已选择和已省略的指令 |
| `/natural-korean cost` | 按规则估算的提示词成本 |
| `/natural-korean sources` | 当前设置的来源 |

这些命令会重建当前提示词，但无法确认模型是否遵循了它。

## 隐私与成本

该插件不会收集聊天记录。已选择的指令和术语表中的条目会通过宿主提示词发送给你的模型提供商。请勿在设置和备份中存放密钥。这些指令计入输入用量。

## 卸载

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## 文档

[入门与故障排查](docs/getting-started.md) · [配置与迁移](docs/migration.md) · [架构](docs/architecture.md) · [验证](docs/verification.md) · [上游项目](docs/upstream.md) · [更新日志](CHANGELOG.md) · [MIT 许可证](LICENSE)
