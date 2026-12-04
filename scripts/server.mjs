import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { initWasm, Resvg } from './vendor/resvg.mjs';

const previewTool = {
  name: 'preview_svg',
  description: 'Render self-contained SVG markup into a monospace preview and an MCP PNG image.',
  inputSchema: {
    type: 'object',
    properties: {
      svg: { type: 'string', description: 'The complete, self-contained SVG document.' },
      columns: { type: 'integer', minimum: 20, maximum: 80, default: 64 },
      automatic: { type: 'boolean', default: false, description: 'Respect the persistent switch for previews the user did not explicitly invoke.' }
    },
    required: ['svg'],
    additionalProperties: false
  },
  annotations: { title: 'SVG Preview', readOnlyHint: true, openWorldHint: false }
};

const controlTool = {
  name: 'svg_preview_mode',
  description: 'Set or read the persistent automatic SVG preview mode. Change it only on explicit user request.',
  inputSchema: {
    type: 'object',
    properties: { mode: { type: 'string', enum: ['on', 'off', 'status'] } },
    required: ['mode'],
    additionalProperties: false
  },
  annotations: { title: 'SVG 自动预览开关', destructiveHint: false, idempotentHint: true, openWorldHint: false }
};

const dataDirectory = process.env.PLUGIN_DATA;
const modePath = dataDirectory && join(dataDirectory, 'auto-preview-mode');
const supportedProtocols = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const shades = ' ░▒▓█';
const textFence = '\x60\x60\x60';
const asset = (name) => new URL('./vendor/' + name, import.meta.url);

// Defer loading the renderer until the first preview.
let rendererAssets;
async function loadRenderer() {
  rendererAssets ??= Promise.all([
    initWasm(readFile(asset('resvg.wasm'))),
    readFile(asset('NotoSansSC.ttf'))
  ]);
  const [, font] = await rendererAssets;
  return {
    background: 'white',
    font: { fontBuffers: [font], defaultFontFamily: 'Noto Sans SC', sansSerifFamily: 'Noto Sans SC' }
  };
}

function terminalPreview(image, columns) {
  const { pixels, width, height } = image;
  const rows = Math.max(1, Math.min(32, Math.round(columns * height / width / 2)));
  const lines = [];
  for (let row = 0; row < rows; row++) {
    const top = Math.floor(row * height / rows);
    const bottom = Math.max(top + 1, Math.floor((row + 1) * height / rows));
    let line = '';
    for (let column = 0; column < columns; column++) {
      const left = Math.floor(column * width / columns);
      const right = Math.max(left + 1, Math.floor((column + 1) * width / columns));
      let darkness = 0;
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const offset = (y * width + x) * 4;
          const light = 0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2];
          darkness += 1 - light / 255;
        }
      }
      const coverage = darkness / ((bottom - top) * (right - left));
      line += shades[Math.min(4, Math.round(Math.sqrt(Math.max(0, coverage)) * 4))];
    }
    lines.push(line.trimEnd());
  }
  return lines.join('\n');
}

async function automaticPreviewEnabled() {
  if (!modePath) return false;
  try {
    return (await readFile(modePath, 'utf8')).trim() === 'on';
  } catch (cause) {
    if (cause.code === 'ENOENT') return false;
    throw cause;
  }
}

async function previewMode({ mode } = {}) {
  if (!['on', 'off', 'status'].includes(mode)) {
    throw new Error('Mode must be on, off, or status.');
  }
  if (!modePath) throw new Error('Antigravity did not provide the plugin data directory.');
  if (mode !== 'status') {
    await mkdir(dataDirectory, { recursive: true });
    const temporary = modePath + '.' + randomUUID();
    await writeFile(temporary, mode, { mode: 0o600, flag: 'wx' });
    try {
      await rename(temporary, modePath);
    } catch (cause) {
      await unlink(temporary).catch(() => {});
      throw cause;
    }
  }
  const autoPreview = await automaticPreviewEnabled();
  return {
    structuredContent: { autoPreview },
    content: [{ type: 'text', text: autoPreview ? 'SVG 自动预览已开启。' : 'SVG 自动预览已关闭。' }]
  };
}

async function preview({ svg, columns = 64, automatic = false } = {}) {
  if (typeof automatic !== 'boolean') throw new Error('Automatic must be a boolean.');
  if (automatic && !await automaticPreviewEnabled()) {
    return {
      structuredContent: { autoPreview: false },
      content: [{ type: 'text', text: 'SVG 自动预览已关闭。' }]
    };
  }
  if (typeof svg !== 'string' || Buffer.byteLength(svg) > 128 * 1024) {
    throw new Error('Provide SVG markup of at most 128 KiB.');
  }
  if (!Number.isInteger(columns) || columns < 20 || columns > 80) {
    throw new Error('Columns must be an integer between 20 and 80.');
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(svg)) {
    throw new Error('SVG declarations for document types and entities are unsupported.');
  }

  const options = await loadRenderer();
  let drawing = new Resvg(svg, options);
  try {
    if (drawing.imagesToResolve().length) {
      throw new Error('Use a self-contained SVG with any image resources embedded.');
    }
    const zoom = Math.min(1, 640 / Math.max(drawing.width, drawing.height));
    if (zoom < 1) {
      const scaled = new Resvg(svg, { ...options, fitTo: { mode: 'zoom', value: zoom } });
      drawing.free();
      drawing = scaled;
    }
    const image = drawing.render();
    try {
      return {
        content: [
          { type: 'text', text: textFence + 'text\n' + terminalPreview(image, columns) + '\n' + textFence },
          { type: 'image', mimeType: 'image/png', data: Buffer.from(image.asPng()).toString('base64') }
        ]
      };
    } finally {
      image.free();
    }
  } finally {
    drawing.free();
  }
}

function error(code, message) {
  return { error: { code, message } };
}

async function handle({ method, params }) {
  switch (method) {
    case 'initialize': {
      if (typeof params?.protocolVersion !== 'string') return error(-32602, 'Missing MCP protocol version.');
      const protocolVersion = supportedProtocols.includes(params.protocolVersion)
        ? params.protocolVersion : supportedProtocols[0];
      return { result: { protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'svg-preview', version: '0.3.0' } } };
    }
    case 'ping':
      return { result: {} };
    case 'tools/list':
      return { result: { tools: [previewTool, controlTool] } };
    case 'tools/call': {
      if (params?.name !== previewTool.name && params?.name !== controlTool.name) {
        return error(-32602, 'Unknown tool.');
      }
      try {
        const invoke = params.name === previewTool.name ? preview : previewMode;
        return { result: await invoke(params.arguments) };
      } catch (cause) {
        return { result: { isError: true, content: [{ type: 'text', text: cause.message }] } };
      }
    }
    default:
      return error(-32601, 'Method not found.');
  }
}

function send(id, response) {
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...response }) + '\n');
}

for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let request;
  try {
    request = JSON.parse(line);
  } catch {
    send(null, error(-32700, 'Invalid JSON.'));
    continue;
  }
  if (!request || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    send(request?.id ?? null, error(-32600, 'Invalid request.'));
    continue;
  }
  if (request.id === undefined) continue;
  send(request.id, await handle(request));
}
