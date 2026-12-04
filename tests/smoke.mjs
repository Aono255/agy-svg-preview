import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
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
const input = requests.map(([method, params], id) => JSON.stringify({ jsonrpc: '2.0', id, method, params })).join('\n') + '\n';
const executable = fileURLToPath(new URL('../scripts/server.mjs', import.meta.url));
const child = spawnSync(process.execPath, [executable], { input, encoding: 'utf8', timeout: 20000 });
assert.ifError(child.error);
assert.equal(child.status, 0, child.stderr);
const replies = child.stdout.trim().split('\n').map((line) => JSON.parse(line));
assert.deepEqual(replies.map(({ id }) => id), requests.map((_, id) => id));
assert.equal(replies[0].result.protocolVersion, '2024-11-05');
assert.equal(replies[1].result.tools[0].name, 'preview_svg');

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
console.log('SVG Preview MCP smoke test passed.');
