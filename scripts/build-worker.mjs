import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync,readdirSync} from 'node:fs';
import {resolve,extname} from 'node:path';
const root=resolve(import.meta.dirname,'..'),dist=resolve(root,'dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8'},assets={};
for(const name of readdirSync(resolve(root,'public'))){if(types[extname(name)])assets['/'+name]={type:types[extname(name)],content:readFileSync(resolve(root,'public',name),'utf8')}}
for(const name of ['three.module.js','three.core.js'])assets['/vendor/'+name]={type:types['.js'],content:readFileSync(resolve(root,'node_modules/three/build',name),'utf8')};
rmSync(dist,{recursive:true,force:true});mkdirSync(resolve(dist,'server'),{recursive:true});mkdirSync(resolve(dist,'.openai'),{recursive:true});
cpSync(resolve(root,'.openai/hosting.json'),resolve(dist,'.openai/hosting.json'));
cpSync(resolve(root,'drizzle'),resolve(dist,'drizzle'),{recursive:true});
writeFileSync(resolve(dist,'server/index.js'),readFileSync(resolve(root,'worker/api.mjs'),'utf8')+'\nconst assets='+JSON.stringify(assets)+';\nexport default {fetch(request,env){return handleRequest(request,env,assets)}};\n');
console.log('Built Worker with '+Object.keys(assets).length+' assets and ordered D1 migrations');
