const test=require('node:test');
const assert=require('node:assert/strict');
const {buildSitemap,safeSupabaseUrl}=require('../api/sitemap.js');

test('sitemap includes public entity routes and escapes XML',()=>{
  const xml=buildSitemap({
    clubs:[{id:24,updated_at:'2026-08-10T12:00:00Z'}],
    players:[{id:5290,created_at:'2026-08-01T12:00:00Z'}],
    competitions:[{id:7,updated_at:'2026-08-10T12:00:00Z'}],
    matches:[{id:101}]
  });
  assert.match(xml,/\/club\/24<\/loc>/u);
  assert.match(xml,/\/player\/5290<\/loc>/u);
  assert.match(xml,/\/competition\/7<\/loc>/u);
  assert.match(xml,/\/match\/101<\/loc>/u);
  assert.match(xml,/\/discover<\/loc>/u);
  assert.doesNotMatch(xml,/\/leaderboard/u);
  assert.match(xml,/<lastmod>2026-08-10<\/lastmod>/u);
  assert.doesNotMatch(xml,/undefined|null/u);
});

test('sitemap accepts only hosted Supabase HTTPS origins',()=>{
  assert.equal(safeSupabaseUrl('https://example.supabase.co/path'),'https://example.supabase.co');
  assert.equal(safeSupabaseUrl('http://example.supabase.co'),'');
  assert.equal(safeSupabaseUrl('https://supabase.co.attacker.test'),'');
});

test('catalog uses only a public key, id projection and a single bounded request window',async t=>{
  const handler=require('../api/sitemap.js');
  const original=process.env;
  process.env={VERCEL_ENV:'preview',SUPABASE_PUBLIC_URL:'https://fixture.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_demo',SUPABASE_SERVICE_ROLE_KEY:'private-test'};
  t.after(()=>{process.env=original;});
  const requests=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push({url:new URL(url),options});
    return Response.json([{id:123}]);
  });
  let xml;
  const res={setHeader(){},status(){return this;},end(value){xml=value;}};
  await handler({method:'GET'},res);
  assert.match(xml,/club\/123/);
  assert.equal(requests.length,4);
  for(const {url,options} of requests){
    assert.equal(url.searchParams.get('select'),'id');
    assert.deepEqual(options.headers,{apikey:'sb_publishable_demo',Range:'0-999'});
    assert.equal(options.redirect,'error');
    assert.equal(options.signal,requests[0].options.signal);
  }
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  await handler({method:'GET'},res);
  assert.equal(requests.length,4);
  assert.doesNotMatch(xml,/club\/123/);
});
