const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname, '../background.js'), 'utf8');
function setup(options = {}) {
  let listener; const calls = [];
  const chrome = { runtime: { id: 'extension', onMessage: { addListener(fn) { listener = fn; } } }, storage: { local: { setAccessLevel: 'accessLevel' in options ? options.accessLevel : async () => {}, get: async () => options.saved || { 'bosscomm.apiKey': 'test-secret', 'bosscomm.model': 'gemini-test' } } } };
  vm.runInNewContext(code, { chrome, AbortController, setTimeout, clearTimeout, fetch: async (...args) => { calls.push(args); return { ok: options.status ? false : true, status: options.status, json: async () => options.payload || { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'I am working.' }] } }] } }; } });
  return { calls, send: (text, sender = { id: 'extension', tab: { id: 1 }, frameId: 0 }, mode = 'translate') => new Promise(resolve => { if (listener({ type: 'bosscomm.correct', text, mode }, sender, resolve) !== true) resolve(undefined); }) };
}
test('worker sends only requested draft and never returns credentials', async () => {
  const h = setup(); const result = await h.send('i working');
  assert.equal(result.text, 'I am working.');
  const [url, request] = h.calls[0];
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');
  assert.equal(request.headers['x-goog-api-key'], 'test-secret');
  assert.equal(JSON.parse(JSON.parse(request.body).contents[0].parts[0].text).source_message, 'i working');
  assert.equal(JSON.stringify(result).includes('test-secret'), false);
});
test('untrusted senders and invalid drafts cannot cause network calls', async () => {
  const h = setup();
  await h.send('hello', { id: 'other', tab: { id: 1 } });
  await h.send('hello', { id: 'extension' });
  assert.match((await h.send(' ')).error, /1–3,000/);
  assert.match((await h.send('x'.repeat(3001))).error, /1–3,000/);
  assert.equal(h.calls.length, 0);
});
test('missing keys and malformed models fail before network access', async () => {
  for (const saved of [{}, { 'bosscomm.apiKey': 'secret', 'bosscomm.model': 'https://bad.invalid' }]) {
    const h = setup({ saved }); assert.ok((await h.send('hello')).error); assert.equal(h.calls.length, 0);
  }
});
test('incomplete and blocked responses are rejected', async () => {
  for (const payload of [{ candidates: [{ finishReason: 'MAX_TOKENS' }] }, { promptFeedback: { blockReason: 'SAFETY' } }, { candidates: [{ finishReason: 'STOP', content: { parts: 'invalid' } }] }]) {
    assert.ok((await setup({ payload }).send('hello')).error);
  }
});
test('quota errors are actionable', async () => { assert.match((await setup({ status: 429 }).send('hello')).error, /quota/); });

test('translation and correction have distinct language instructions', async () => {
  for (const mode of ['translate', 'correct', 'roman']) {
    const h = setup(); await h.send('mai kam kar rha hon', undefined, mode);
    const instruction = JSON.parse(h.calls[0][1].body).systemInstruction.parts[0].text;
    assert.match(instruction, mode === 'correct' ? /Roman Urdu stays Roman Urdu/ : mode === 'roman' ? /correct, natural Roman Urdu/ : /into clear, natural, grammatically correct English/);
  }
});
test('storage access-level failures never block translations', async () => {
  for (const accessLevel of [undefined, async () => { throw new Error('policy'); }, () => { throw new Error('sync'); }]) {
    assert.equal((await setup({ accessLevel }).send('i working')).text, 'I am working.');
  }
});
test('unknown mode never starts a request', async () => {
  const h = setup(); assert.match((await h.send('hello', undefined, 'invalid')).error, /valid writing action/); assert.equal(h.calls.length, 0);
});
// ---- C code helper ----
const codeReply = obj => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(obj) }] } }] });
test('code mode asks for JSON with the fixes list and returns code plus notes', async () => {
  const fixed = '#include <stdio.h>\nint main(void) {\n  printf("hi\\n");\n  return 0;\n}';
  const h = setup({ payload: codeReply({ code: fixed, changes: ['Line 1: added #include <stdio.h>', 'Line 3: added the missing semicolon'] }) });
  const result = await h.send('int main() { printf("hi\\n") }\nis ko theek karo', undefined, 'code');
  assert.equal(result.text, fixed);
  assert.deepEqual([...result.notes], ['Line 1: added #include <stdio.h>', 'Line 3: added the missing semicolon']);
  const body = JSON.parse(h.calls[0][1].body);
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(body.generationConfig.responseSchema.required, ['code', 'changes']);
  assert.match(body.systemInstruction.parts[0].text, /C programming assistant/);
  assert.match(body.systemInstruction.parts[0].text, /make exactly the requested changes/);
});
test('code mode removes markdown fences and cleans the notes', async () => {
  const result = await setup({ payload: codeReply({ code: '```c\nint x = 1;\n```', changes: ['  ok  ', '', 7] }) }).send('int x = 1', undefined, 'code');
  assert.equal(result.text, 'int x = 1;');
  assert.deepEqual([...result.notes], ['ok']);
});
test('code mode rejects unreadable or empty replies', async () => {
  for (const text of ['not json', JSON.stringify({ changes: [] }), JSON.stringify({ code: '```c\n```', changes: [] })]) {
    const payload = { candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] };
    assert.match((await setup({ payload }).send('int x', undefined, 'code')).error, /code/i);
  }
});
test('code mode accepts up to 12,000 characters; chat modes stay at 3,000', async () => {
  const ok = setup({ payload: codeReply({ code: 'int x;', changes: [] }) });
  assert.equal((await ok.send('x'.repeat(12000), undefined, 'code')).text, 'int x;');
  assert.match((await setup().send('x'.repeat(12001), undefined, 'code')).error, /12,000/);
  assert.match((await setup().send('x'.repeat(3001), undefined, 'translate')).error, /3,000/);
});
