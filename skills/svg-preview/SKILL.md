---
name: svg-preview
description: 预览简单 SVG，或用 /svg-preview on、off、status 管理常驻自动预览开关。
---

如果斜杠命令后的参数恰好是 on、off 或 status，就调用 SVG Preview 的 svg_preview_mode，参数为相同的 mode。优先调用已注册的工具；若工具按需加载，使用 agy 的 call_mcp_tool，ServerName 为 svg-preview_render，ToolName 为 svg_preview_mode，Arguments 中传入 mode。只在用户明确要求切换时写入状态。把工具返回的状态告知用户，然后结束本轮。工具不可用时直接报告，按原状态处理。

其他参数沿用手动预览用法。读取用户指定的 SVG，或为用户要画的图生成一个小型、自包含的 SVG。调用 svg-preview 插件提供的 preview_svg，传入完整 svg 源码和可选的 columns，默认 64 列。若工具按需加载，使用 agy 的 call_mcp_tool，ServerName 为 svg-preview_render，ToolName 为 preview_svg，Arguments 为 svg 和可选的 columns。

手动预览无需开启自动模式。最终回复保留工具返回的字符预览，用 text 代码块保持原行距和列宽。工具不可用时说明情况，避免运行替代命令。
