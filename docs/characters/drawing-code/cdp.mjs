// Tiny Chrome driver: launch headless Chrome and talk to it over DevTools
import {spawn} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';
export async function open({w=1280,h=720,mobile=false,port=9333,dir}){
 const prof=path.join(dir,'prof-'+port+'-'+Date.now());
 const p=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+prof,'--no-first-run','--mute-audio','--autoplay-policy=no-user-gesture-required',`--window-size=${w},${h}`,'about:blank'],{stdio:'ignore'});
 let t;for(let i=0;i<50;i++){try{t=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page');if(t)break;}catch{}await sleep(200);}
 const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const pend=new Map();const logs=[];
 ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){pend.get(d.id)?.(d);pend.delete(d.id);}else if(d.method==='Runtime.exceptionThrown')logs.push('EXC '+(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text));else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')logs.push('ERR '+d.params.args.map(a=>a.value||a.description).join(' ').slice(0,300));};
 const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');await send('Network.setBlockedURLs',{urls:['*/api/*']});
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:mobile?2:1,mobile});
 if(mobile)await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description);return r.result.result.value;};
 const shot=async n=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(dir,'shots',n+'.png'),Buffer.from(r.result.data,'base64'));};
 const K={Space:[' ',32],ArrowLeft:['ArrowLeft',37],ArrowRight:['ArrowRight',39],ArrowUp:['ArrowUp',38],ArrowDown:['ArrowDown',40],ShiftLeft:['Shift',16],KeyC:['c',67],KeyR:['r',82],Escape:['Escape',27],Enter:['Enter',13]};
 const key=(code,down)=>send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:K[code][0],windowsVirtualKeyCode:K[code][1]});
 const hold=async(code,ms)=>{await key(code,true);await sleep(ms);await key(code,false);};
 const click=async txt=>ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent!==null&&(b.innerText||'').trim().toLowerCase().startsWith(${JSON.stringify(txt.toLowerCase())}));if(!b)return 'no button: '+[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.innerText.trim()||b.title).join(' | ');b.click();return 'ok';})()`);
 return {send,ev,shot,key,hold,click,logs,goto:async u=>{await send('Page.navigate',{url:u});await sleep(2500);},close:()=>{ws.close();p.kill();}};
}
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
