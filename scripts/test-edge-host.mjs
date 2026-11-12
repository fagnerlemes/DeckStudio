import {spawn} from 'node:child_process';import net from 'node:net';import assert from 'node:assert/strict';
const child=spawn('edge-extension/DeckStudioEdge.exe',[],{stdio:['pipe','pipe','pipe'],windowsHide:true});
let buffer=Buffer.alloc(0);child.stdout.on('data',data=>{buffer=Buffer.concat([buffer,data]);if(buffer.length<4||buffer.length<4+buffer.readUInt32LE())return;const req=JSON.parse(buffer.subarray(4,4+buffer.readUInt32LE()));assert.equal(req.url,'https://example.org/');const body=Buffer.from(JSON.stringify({id:req.id,ok:true})),head=Buffer.alloc(4);head.writeUInt32LE(body.length);child.stdin.write(Buffer.concat([head,body]));});
try{
 await new Promise(r=>setTimeout(r,500));
 const reply=await new Promise((resolve,reject)=>{const socket=net.connect('\\\\.\\pipe\\DeckStudio.EdgeBridge');socket.setTimeout(6000,()=>{socket.destroy();reject(Error('timeout'));});socket.on('error',reject);socket.on('connect',()=>socket.write(JSON.stringify({url:'https://example.org/'})));socket.on('data',data=>{resolve(JSON.parse(data));socket.destroy();});});
 assert.equal(reply.ok,true);console.log('Native host: local pipe / native messaging roundtrip passed');
}finally{child.stdin.end();child.kill();}
