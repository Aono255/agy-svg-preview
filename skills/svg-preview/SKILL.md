---
name: svg-preview
description: 在当前聊天记录中预览简单的本地 SVG 或临时绘制的流程图，并提供标准 MCP PNG 图片结果。
---

读取用户指定的 SVG，或为用户要画的图生成一个小型、自包含的 SVG。调用由 svg-preview 插件提供的 preview_svg MCP 工具，把完整的 SVG 源码作为 svg 参数。可以按终端宽度传 columns，默认 64 列。优先调用已注册的工具。如果工具按需加载，使用 agy 的 call_mcp_tool，ServerName 为 svg-preview_render，ToolName 为 preview_svg，Arguments 为 svg 和可选的 columns。工具不可用时直接报告，避免运行本地脚本代替它。

在最终回复中完整保留工具返回的字符预览，用 text 代码块保持原行距和列宽。可以增加简短说明和原 SVG 的路径，图片格式由客户端根据标准 MCP 结果处理。优先采用嵌入式形状、线条和文本；遇到依赖外部资源的 SVG，说明需要先把资源嵌入文件。
