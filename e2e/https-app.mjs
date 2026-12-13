// Ephemeral TLS only for the isolated browser suite; no tracked private key.
import {createServer} from 'node:https';
import next from 'next';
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
const app=next({dev:false,hostname:'localhost',port:3100});
await app.prepare();
const handler=app.getRequestHandler();
createServer(tls,(incoming,outgoing)=>{void handler(incoming,outgoing);}).listen(3100,'127.0.0.1',()=>console.log('Isolated HTTPS application ready'));
