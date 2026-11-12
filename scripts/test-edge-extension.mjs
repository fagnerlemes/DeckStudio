import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let onMessage;const calls=[];let tabs=[];
const port={onMessage:{addListener:f=>onMessage=f},onDisconnect:{addListener:()=>{}},postMessage:m=>calls.push(['reply',m])};
const chrome={runtime:{connectNative:()=>port,onStartup:{addListener:()=>{}},onInstalled:{addListener:()=>{}}},action:{onClicked:{addListener:()=>{}}},tabs:{query:async()=>tabs,update:async(...a)=>calls.push(['update',...a]),create:async(...a)=>{calls.push(['create',...a]);return{windowId:2}}},windows:{update:async(...a)=>calls.push(['window',...a])}};
vm.runInNewContext(fs.readFileSync('edge-extension/background.js','utf8'),{chrome,URL});
tabs=[{id:4,windowId:9,url:'https://example.org/'}];await onMessage({id:'a',url:'https://example.org/'});assert(calls.some(c=>c[0]==='update'&&c[1]===4));assert(!calls.some(c=>c[0]==='create'));
calls.length=0;await onMessage({id:'b',url:'https://example.org/other'});assert.equal(calls.filter(c=>c[0]==='create').length,1);
calls.length=0;await onMessage({id:'c',url:'file:///C:/test'});assert(!calls.some(c=>c[0]==='create'));assert.equal(calls.at(-1)[1].ok,false);
console.log('Edge extension: existing URL, different URL, rejected scheme passed');
