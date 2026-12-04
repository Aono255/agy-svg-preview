# SVG Preview for Antigravity CLI

这是一个使用官方插件清单、技能和 MCP 工具的本地原型。适合查看简单的流程图、架构图和 SVG 草图。

## 安装

需要 Node.js 20 或更新版本。下载包里已包含渲染器和字体。

用 agy 从 GitHub 安装：

    agy plugin install https://github.com/Aono255/agy-svg-preview

本地克隆后也可以在仓库根目录运行 agy plugin install .。

也可以将 svg-preview 放在项目的 .agents/plugins/ 目录下，随项目使用。新开 agy 会话后，直接用下面的命令试跑：

    /svg-preview:svg-preview 画一张客户端、网关、服务三步流程图

预览当前工作目录中的文件时，运行：

    /svg-preview:svg-preview path/to/diagram.svg

仓库也附带 examples/request-flow.svg，可复制到项目里作为示例。

## 自动预览（可选）

已有主插件时，只需安装自动预览组件：

    agy plugin install https://github.com/Aono255/agy-svg-preview/tree/main/svg-preview-auto

安装后新开 agy 会话，直接说「画一张 SVG 流程图并展示出来」即可。自动规则只处理准备在聊天中展示的 SVG。只要求源码、保存或修改文件时，按原要求完成。

用 agy 的插件开关管理，切换后新开会话：

    agy plugin disable svg-preview-auto
    agy plugin enable svg-preview-auto

也可以在 /plugin 的已安装列表里切换 SVG Preview 自动预览。手动命令 /svg-preview:svg-preview 由主插件提供。工作区安装时，把 svg-preview-auto 作为独立插件目录放进 .agents/plugins/。

## 聊天区显示

MCP 一次返回字符预览和 image/png 两块内容。技能把字符预览放入回复的等宽代码块，随聊天记录滚动。在测试过的 agy 1.5.23 终端里，PNG 可供模型读取，终端聊天区显示字符预览。图片的实际显示由客户端决定。

每次预览接受一份最大 128 KiB 的自包含 SVG，输出白底 PNG，最长边至多 640 像素。字符预览为 20 至 80 列，默认 64 列，最多 32 行。适合 SVG 中的形状、线条和文字。终端字符预览的分辨率有限，细小标签以 PNG 为准。依赖浏览器布局的 foreignObject 和复杂效果可能与浏览器显示不同。

本机以工作区插件形式在 agy 1.5.23 验证。新会话若第一次提示预览工具不可用，可打开 /mcp，等 svg-preview_render 可用后再重试。

## 自测

在插件目录运行 node tests/smoke.mjs。

## 许可证

插件自有代码采用 MIT。第三方渲染器和字体分别遵循随附的 MPL-2.0 与 OFL-1.1。

## 接口与依赖

插件使用公开的 agy 插件格式及 MCP stdio 工具协议。渲染器在本地运行，工具接受 SVG 源码，外部资源不由工具读取或下载。插件内的第三方来源及许可见 scripts/vendor/SOURCES.txt 和同目录的许可文件。

- [Antigravity 插件开发](https://antigravity.google/docs/build-plugins/)
- [MCP 工具规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)
