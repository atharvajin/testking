// Ephemeral TLS only for the isolated browser suite; no tracked private key.
import {createServer} from 'node:https';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
if(process.argv[2]==='--serve'){
  const directory=process.argv[3];
  const tls={key:readFileSync(join(directory,'key.pem')),cert:readFileSync(join(directory,'cert.pem'))};
  const {default:next}=await import('next');
  const app=next({dev:false,hostname:'localhost',port:3100});
  await app.prepare();
  const handler=app.getRequestHandler();
  createServer(tls,(incoming,outgoing)=>{void handler(incoming,outgoing);}).listen(3100,'127.0.0.1',()=>console.log('Isolated HTTPS application ready'));
}else{
  const directory=mkdtempSync(join(tmpdir(),'ilovemocks-e2e-tls-'));
  const keyPath=join(directory,'key.pem'),certPath=join(directory,'cert.pem');
  const result=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',keyPath,'-out',certPath,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
  if(result.status!==0)throw Error('Could not create ephemeral test TLS certificate.');
  // Trust this one temporary certificate for Next's same-origin redirect fetches.
  // TLS verification remains enabled; production processes never use this launcher.
  const child=spawn(process.execPath,[fileURLToPath(import.meta.url),'--serve',directory],{stdio:'inherit',env:{...process.env,NODE_EXTRA_CA_CERTS:certPath}});
  const cleanup=()=>{for(const path of [keyPath,certPath]){try{unlinkSync(path);}catch{}}try{rmdirSync(directory);}catch{}};
  child.on('exit',code=>{cleanup();process.exit(code??1);});
  for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>child.kill(signal));
  process.on('exit',cleanup);
}
