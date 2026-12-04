---
trigger: always_on
description: 在聊天中主动预览要展示的 SVG。
---

当用户想在聊天中看一张 SVG，或者你准备在回复里展示一张生成或读取的 SVG 时，先调用 SVG Preview 的 preview_svg 工具。这个规则已启用，用户无须指定斜杠命令、工具名或「预览」字样。只需生成、保存、修改或提供源码、文件路径的任务遵循用户指定的输出形式。用户要求跳过预览时直接照做。

将完整、自包含的 SVG 源码传给工具的 svg 参数。优先调用已注册的 preview_svg 工具；如果按需加载，则使用 agy 的 call_mcp_tool，ServerName 为 svg-preview_render，ToolName 为 preview_svg，Arguments 中传入 svg。每张要展示的图调用一次，把工具返回的字符图放到回复的 text 代码块里，保留行距和列宽。

工具不可用或渲染失败时，给出原 SVG 或已生成的文件路径，并简短说明情况。不要声称已展示工具预览，也不要为预览执行替代命令。
