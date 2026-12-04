import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sample = await readFile(new URL('../examples/request-flow.svg', import.meta.url), 'utf8');
const solid = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><rect width="1200" height="600" fill="black"/></svg>';
const external = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><image href="https://example.invalid/image.png" width="75" height="75"/></svg>';
const call = (svg, columns = 64) => ['tools/call', { name: 'preview_svg', arguments: { svg, columns } }];
const requests = [
  ['initialize', { protocolVersion: '2024-11-05' }],
  ['tools/list', {}],
  call(sample),
  call(solid),
  call('<svg>'),
  call(sample, 81),
  call(external)
];
const executable = fileURLToPath(new URL('../scripts/server.mjs', import.meta.url));
function askServer(calls, pluginData) {
  const input = calls.map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', id, method, params })).join('\n') + '\n';
  const child = spawnSync(process.execPath, [executable], {
    input, encoding: 'utf8', timeout: 20000, env: { ...process.env, PLUGIN_DATA: pluginData }
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  const replies = child.stdout.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(replies.map(({ id }) => id), calls.map((_, id) => id));
  return replies;
}

const replies = askServer(requests, '');
assert.equal(replies[0].result.protocolVersion, '2024-11-05');
assert.deepEqual(replies[1].result.tools.map(({ name }) => name), ['preview_svg', 'svg_preview_mode']);

for (const [index, [width, height]] of [[460, 124], [640, 320]].entries()) {
  const { content } = replies[index + 2].result;
  assert.deepEqual(content.map(({ type }) => type), ['text', 'image']);
  assert.match(content[0].text, /[░▒▓█]/);
  assert.equal(content[1].mimeType, 'image/png');
  const image = Buffer.from(content[1].data, 'base64');
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [width, height]);
}

for (const { result } of replies.slice(4)) assert.equal(result.isError, true);
const automatic = ['tools/call', { name: 'preview_svg', arguments: { svg: sample, automatic: true } }];
const mode = (mode) => ['tools/call', { name: 'svg_preview_mode', arguments: { mode } }];
const isOn = ({ result }) => result.structuredContent.autoPreview;
const hasImage = ({ result }) => result.content.some(({ type }) => type === 'image');
const stateDirectory = await mkdtemp(join(tmpdir(), 'svg-preview-test-'));
try {
  const [defaultStatus, blocked, manual, enabled, autoRendered] = askServer([
    mode('status'), automatic, call(sample), mode('on'), automatic
  ], stateDirectory);
  assert.equal(isOn(defaultStatus), false);
  assert.equal(isOn(blocked), false);
  assert.equal(hasImage(blocked), false);
  assert.equal(hasImage(manual), true);
  assert.equal(isOn(enabled), true);
  assert.equal(hasImage(autoRendered), true);

  const [persistedOn, invalid, stillOn, disabled, blockedAgain] = askServer([
    mode('status'), mode('sometimes'), mode('status'), mode('off'), automatic
  ], stateDirectory);
  assert.equal(isOn(persistedOn), true);
  assert.equal(invalid.result.isError, true);
  assert.equal(isOn(stillOn), true);
  assert.equal(isOn(disabled), false);
  assert.equal(hasImage(blockedAgain), false);
  assert.equal(isOn(askServer([mode('status')], stateDirectory)[0]), false);
} finally {
  await rm(stateDirectory, { recursive: true });
}

console.log('SVG Preview MCP smoke test passed.');
