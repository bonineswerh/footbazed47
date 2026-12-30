'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {resolveRuntimeConfig}=require('../api/config.js');
const environment={FOOTBAZED_ALLOW_PRODUCTION:'1'};
const project=resolveRuntimeConfig({VERCEL:'1',VERCEL_ENV:'production',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'});
const settings={disable_signup:true,external:{anonymous_users:false,email:true}};

async function inspect({config=project,auth=settings,env=environment}={}){
  const {checkRegistration}=await import('../scripts/check-registration.mjs');
  const calls=[];
  const result=await checkRegistration({environment:env,fetcher:async(url,options)=>{
    calls.push([url,options.method,options.redirect,options.credentials,!!options.headers.apikey]);
    if(calls.length===1)return new Response('window.__FOOTBAZED_RUNTIME_CONFIG__=Object.freeze('+JSON.stringify(config)+');');
    if(auth instanceof Error)throw auth;
    return Response.json(auth);
  }});
  return {calls,result};
}

test('registration diagnostic stays local, explicit and read only',async()=>{
  for(const env of [{},{...environment,CI:'true'},{...environment,VERCEL_ENV:'preview'}]){
    assert.equal((await inspect({env})).calls.length,0);
  }
  const {calls,result}=await inspect();
  assert.deepEqual(calls,[
    ['https://footbazed47.vercel.app/api/config','GET','error','omit',false],
    [project.supabaseUrl+'/auth/v1/settings','GET','error','omit',true]
  ]);
  assert.deepEqual(result,{status:'paused',signups:false,anonymous:false,email:true,form:'paused'});
});
test('registration diagnostic ignores switched projects and never forwards private keys',async()=>{
  for(const patch of [{supabaseUrl:'https://other.supabase.co'},{supabaseUrl:project.supabaseUrl+':8443'},{supabaseKey:'sb_secret_private'}]){
    const {calls,result}=await inspect({config:{...project,...patch}});
    assert.equal(calls.length,1);
    assert.deepEqual(result,{status:'unexpected_project'});
  }
  assert.deepEqual((await inspect({auth:new Error('private')})).result,{status:'unavailable'});
});
test('registration diagnostic distinguishes the form, provider, email and anonymous users',async()=>{
  for(const auth of [{...settings,disable_signup:false},{...settings,external:{anonymous_users:true,email:true}},{...settings,external:{anonymous_users:false,email:false}}]){
    assert.equal((await inspect({auth})).result.status,'review_required');
  }
  assert.equal((await inspect({auth:{}})).result.status,'unknown_settings');
  assert.equal((await inspect({config:{...project,registrationOpen:undefined}})).result.form,'unknown');
});
