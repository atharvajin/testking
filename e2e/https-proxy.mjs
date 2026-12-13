// Ephemeral TLS only for the isolated browser suite; no tracked private key.
import {createServer} from 'node:https';
import {request} from 'node:http';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const directory=mkdtempSync(join(tmpdir(),'ilovemocks-e2e-tls-'));
const keyPath=join(directory,'key.pem'),certPath=join(directory,'cert.pem');
const result=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',keyPath,'-out',certPath,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});
if(result.status!==0)throw Error('Could not create ephemeral test TLS certificate.');
const tls={key:readFileSync(keyPath),cert:readFileSync(certPath)};
unlinkSync(keyPath);unlinkSync(certPath);rmdirSync(directory);
createServer(tls,(incoming,outgoing)=>{
 if(incoming.url==='/__fixture/tls-health'){outgoing.writeHead(200,{'Content-Type':'text/plain'});outgoing.end('ready');return;}
 const upstream=request({hostname:'127.0.0.1',port:3101,path:incoming.url,method:incoming.method,headers:{...incoming.headers,'x-forwarded-proto':'https','x-forwarded-host':incoming.headers.host}},response=>{outgoing.writeHead(response.statusCode||502,response.headers);response.pipe(outgoing);});
 upstream.on('error',()=>{if(!outgoing.headersSent)outgoing.writeHead(502);outgoing.end('Local test upstream unavailable');});
 incoming.on('error',()=>upstream.destroy());incoming.pipe(upstream);
}).listen(3100,'127.0.0.1',()=>console.log('Isolated HTTPS proxy ready'));
