import test from 'node:test';
import assert from 'node:assert/strict';

test('chat and history recover when a preview gateway drops auth headers', async () => {
  globalThis.window = { localStorage: { getItem: () => null, setItem: () => {} } };
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    calls.push([url, options]);
    if (url === '/api/auth/login') return Response.json({ access_token: 'signed-token', user: {} });
    if (url === '/api/_preview-relay') {
      const envelope = JSON.parse(options.body);
      assert.equal(envelope.token, 'signed-token');
      if (envelope.path === '/chat/stream') {
        assert.equal(envelope.body.message, 'hello');
        return new Response('event: done\ndata: {"reply":"response","engine":"policy"}\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
      }
      assert.equal(envelope.path, '/chat/history');
      return Response.json([]);
    }
    return Response.json({ detail: 'Not authenticated' }, { status: 401 });
  };
  const { api } = await import('../src/api.js');
  const observed = [];
  await api.streamChat('hello', { onEvent: (event, data) => observed.push([event, data]) });
  assert.equal(observed[0][1].reply, 'response');
  assert.deepEqual(await api.get('/chat/history'), []);
  assert.equal(calls.filter(([url]) => url === '/api/_preview-relay').length, 2);
});
