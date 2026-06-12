import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/lead-to-notion.js';

type MockRes = {
  statusCode: number;
  body: unknown;
  status: (code: number) => MockRes;
  json: (data: unknown) => MockRes;
};

function mockRes(): MockRes {
  const res: MockRes = {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
}

const call = (req: unknown, res: MockRes) =>
  handler(req as Parameters<typeof handler>[0], res as unknown as Parameters<typeof handler>[1]);

test('GET returns a health check payload', async () => {
  const res = mockRes();
  await call({ method: 'GET' }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true, message: 'API up' });
});

test('non-GET/POST method is rejected with 405', async () => {
  const res = mockRes();
  await call({ method: 'DELETE' }, res);
  assert.equal(res.statusCode, 405);
});

test('POST without required fields returns 400', async () => {
  const res = mockRes();
  await call({ method: 'POST', body: { email: 'only@example.com' } }, res);
  assert.equal(res.statusCode, 400);
});

test('POST happy path forwards a mapped lead to Notion', async () => {
  const fetchMock = mock.method(globalThis, 'fetch', async () =>
    new Response(JSON.stringify({ id: 'page_abc123' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    }),
  );

  try {
    const res = mockRes();
    await call(
      {
        method: 'POST',
        body: {
          nom: 'Ada Lovelace',
          email: 'ada@example.com',
          tel: '+33123456789',
          societe: 'Analytical Engines',
          besoins: { seo: true, site: true },
          message: 'Bonjour!',
        },
      },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, { ok: true, notionId: 'page_abc123' });

    // The handler should have POSTed to the Notion pages endpoint exactly once.
    assert.equal(fetchMock.mock.callCount(), 1);
    const [calledUrl, init] = fetchMock.mock.calls[0].arguments as [string, RequestInit];
    assert.equal(calledUrl, 'https://api.notion.com/v1/pages');
    assert.equal(init.method, 'POST');

    // Verify the lead fields were mapped into Notion properties.
    const sent = JSON.parse(init.body as string);
    assert.equal(sent.properties.Name.title[0].text.content, 'Ada Lovelace');
    assert.equal(sent.properties.Email.email, 'ada@example.com');
    const besoins = sent.properties.Besoins.multi_select.map((s: { name: string }) => s.name);
    assert.deepEqual(besoins.sort(), ['Création de site', 'SEO']);
  } finally {
    fetchMock.mock.restore();
  }
});
