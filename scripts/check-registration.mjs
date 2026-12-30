import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import runtimeConfig from '../api/config.js';

const site='https://footbazed47.vercel.app/api/config';
const prefix='window.__FOOTBAZED_RUNTIME_CONFIG__=Object.freeze(';

// Always read the live site's declared public project first. Never evaluate its JS.
export async function checkRegistration({environment=process.env,fetcher=fetch}={}){
  if(environment.FOOTBAZED_ALLOW_PRODUCTION!=='1'||runtimeConfig.isCI(environment)||environment.VERCEL||environment.VERCEL_ENV){
    return {status:'local_diagnostic_only'};
  }
  const signal=AbortSignal.timeout(10_000);
  async function read(url,headers={}){
    const response=await fetcher(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',signal,headers});
    if(response.status!==200)throw new Error();
    return response.text();
  }
  try{
    const script=(await read(site)).trim();
    if(!script.startsWith(prefix)||!script.endsWith(');'))return {status:'unknown_config'};
    const config=JSON.parse(script.slice(prefix.length,-2));
    const url=config.supabaseUrl;
    if(config.environment!=='production'||!runtimeConfig.isProductionSupabaseUrl(url)||
      url!==new URL(url).origin||!url.startsWith('https://')||new URL(url).port||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.supabaseKey)){
      return {status:'unexpected_project'};
    }
    const settings=JSON.parse(await read(url+'/auth/v1/settings',{apikey:config.supabaseKey}));
    const {anonymous_users:anonymous,email}=settings.external||{};
    if(![settings.disable_signup,anonymous,email].every(value=>typeof value==='boolean'))return {status:'unknown_settings'};
    return {
      status:settings.disable_signup&&!anonymous&&email?'paused':'review_required',
      signups:!settings.disable_signup,anonymous,email,
      form:config.registrationOpen===false?'paused':config.registrationOpen===true?'open':'unknown'
    };
  }catch{return {status:'unavailable'};}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await checkRegistration();
  console.log(JSON.stringify(result));
  if(result.status!=='paused'||result.form!=='paused')process.exitCode=1;
}
