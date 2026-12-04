# SVG Preview 自动预览

这是 v0.2.0 的可选组件。主插件 v0.3.0 起提供 /svg-preview on、off 和 status。新安装只需主插件。

先安装同仓库的 svg-preview 主插件，它负责实际渲染。此组件启用后，agy 在准备展示 SVG 时会自动调用主插件的预览工具。

    agy plugin install https://github.com/Aono255/agy-svg-preview/tree/main/svg-preview-auto

安装后新开 agy 会话即可使用。用下列命令控制自动预览，再新开会话：

    agy plugin disable svg-preview-auto
    agy plugin enable svg-preview-auto

主插件的手动命令继续可用。客户端聊天区的显示形式仍是字符图，标准 MCP 结果也包含 PNG。此组件的源码采用仓库根目录的 MIT 许可证。
