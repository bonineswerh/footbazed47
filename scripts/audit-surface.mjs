// Local, read-only source inventory. Does not read environment, DB, logs or accounts.
// Run node scripts/audit-surface.mjs --json to capture all locations for a review.
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const entries=['app.js','index.html','safety.html','admin.html','styles.css','admin.css','vercel.json','locales/en.json'];
for(const dir of ['api','server','js','css','supabase/migrations']){
  for(const file of readdirSync(resolve(root,dir),{recursive:true})){
    if(/\.(?:js|css|sql)$/.test(file))entries.push(relative(root,resolve(root,dir,file)).replaceAll('\\','/'));
  }
}
const patterns={
  functions:/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g,
  admin:/\baction\s*===\s*['"]([\w-]+)['"]/g,
  rpc:/\.rpc\(\s*['"]([\w-]+)['"]/g,
  tables:/\.from\(\s*['"]([\w-]+)['"]/g,
  actions:/(?:data-fbz-click="|FBZActions\.attrs\(['"])([\w.-]+)/g,
  buttons:/(<button)\b/gi,
  tokens:/(--[\w-]+)\s*:/g,
  colors:/(#[\da-f]{3,8})\b/gi,
  sqlDefinitions:/\bcreate\s+(?:or\s+replace\s+)?function\s+([\w.]+)/gi,
  policies:/\bcreate\s+policy\s+"?([\w.-]+)/gi,
  logs:/\bconsole\.(warn|error|log|info)\(/g,
  storage:/\b((?:session|local)Storage\.\w+)\(/g
};
const locations=Object.fromEntries(Object.keys(patterns).map(k=>[k,Object.create(null)]));
const files=[];
for(const file of entries.sort()){
  const raw=readFileSync(resolve(root,file),'utf8');
  const lines=raw.trimEnd().split(/\r?\n/);
  files.push({file,lines:lines.length,sha256:createHash('sha256').update(raw).digest('hex')});
  lines.forEach((line,i)=>{
    for(const [kind,pattern] of Object.entries(patterns)){
      if((kind==='colors'||kind==='tokens')&&!file.endsWith('.css'))continue;
      for(const match of line.matchAll(pattern)){
        const key=kind==='colors'?match[1].toLowerCase():match[1];
        (locations[kind][key]??=[]).push(file+':'+(i+1));
      }
    }
  });
}
const summary={files:files.length,lines:files.reduce((n,f)=>n+f.lines,0),
  categories:Object.fromEntries(Object.entries(locations).map(([k,v])=>[k,{names:Object.keys(v).length,mentions:Object.values(v).flat().length}]))};
console.log(JSON.stringify(process.argv.includes('--json')?{summary,files,locations}:summary,null,2));
