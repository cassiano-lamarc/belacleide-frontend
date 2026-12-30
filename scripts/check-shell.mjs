import {createServer} from 'node:http';
import {readFileSync,existsSync,mkdtempSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
const root=process.argv[2]+'/';
assert(existsSync(root+'index.html'));
const server=createServer((req,res)=>{
 const file=/^\/[\w.-]+\.(js|css)$/.test(req.url)?req.url.slice(1):'index.html';
 res.setHeader('Content-Type',file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html');
 res.setHeader('Content-Security-Policy',"connect-src 'self'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-src 'none'");
 res.end(existsSync(root+file)?readFileSync(root+file):'');
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const profile=mkdtempSync(tmpdir()+'/bc-shell-');
const chrome=spawn(process.env.CHROME_BIN||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless','--no-first-run','--disable-background-networking','--disable-sync','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],{windowsHide:true,stdio:'ignore'});
let ws;
try{
 const file=profile+'/DevToolsActivePort';
 for(let i=0;i<100&&!existsSync(file);i++)await sleep(200);
 const port=readFileSync(file,'utf8').split('\n')[0].trim();
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await once(ws,'open');
 let id=0;
 function call(method,params){return new Promise(resolve=>{
 const key=++id;ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id===key)resolve(r.result)};
 ws.send(JSON.stringify({id:key,method,params}));});}
 const run=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 for(const [path,selector] of [['/','nav.login-content'],['/business','app-login'],['/login/cliente','app-email-form'],['/admin-bela-cleide-adm','app-login'],['/customer','.site-header']]){
 await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+path});await sleep(600);
 const found='!!document.querySelector("'+selector+'")';
 for(let i=0;i<60&&!await run(found);i++)await sleep(200);
 console.log(path,await run('location.pathname'),await run(found));assert(await run(found));
 const body=await run('document.body.innerText');
 if(path==='/')assert(body.includes('Quero agendar')&&body.includes('Estabelecimento')&&!body.includes('Admin'));
 if(path==='/business'||path.includes('admin'))assert(!body.includes('Continuar sem login'));
 if(path.includes('admin'))assert(!body.includes('Continuar com e-mail'));
 if(path==='/login/cliente')assert(body.includes('Continuar sem login'));
 for(const width of [320,375,390,768,1024,1440]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:false});
 await sleep(100);assert(await run('document.documentElement.scrollWidth<=innerWidth+1'),path+' overflow '+width);}
 }
}finally{ws?.close();chrome.kill();server.close();}