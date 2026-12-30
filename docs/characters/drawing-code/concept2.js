const FACE='M-1.8 -27.4C-1.8 -31.8 1 -33.6 3.6 -33.2C6.8 -32.6 8.2 -29.6 7.8 -26.4C7.4 -23.6 5.4 -22.2 3.2 -22.3C.4 -22.4 -1.8 -24.4 -1.8 -27.4Z';
const HOOD='M7.8 -25C8.6 -32 4.4 -36.8 -1 -36.8C-5.4 -36.9 -8.6 -39.4 -13.4 -37.4C-11 -35.8 -9.4 -33 -9 -29.5C-8.7 -26 -8 -23.4 -6.4 -21.8L6 -21.8C7.1 -22.6 7.6 -23.6 7.8 -25Z';
const isM=t=>t.trim==='#38F2E6';
function face(c,t){P(c,FACE,'#08060C',t.trim,.8);eyes(c,t,1.7,-27.4);}
function hood(c,t,d=HOOD){P(c,d,G(c,-6,-39,5,-21,t.hi,t.mid,t.lo));P(c,'M-6.6 -34.4C-5 -31 -4.8 -27 -5.4 -22.6',null,t.lo,.7);P(c,'M-3.4 -35.4C-2.6 -33 -2.8 -30 -3 -26',null,t.lo,.5);}
const star=(c,t,x,y,r)=>{c.save();c.translate(x,y);if(isM(t)){c.fillStyle=t.trim;c.beginPath();c.arc(0,0,r,.7,5.6);c.arc(r*.55,-.1,r*.72,5.2,1.1,true);c.fill();}else P(c,`M0 ${-r}L${r*.3} ${-r*.3}L${r} 0L${r*.3} ${r*.3}L0 ${r}L${-r*.3} ${r*.3}L${-r} 0L${-r*.3} ${-r*.3}Z`,t.trim);c.restore();};
function gem(c,t){glow(c,1.6,-18.4,4,t.rgb,.6);P(c,'M1.6 -20.4L3.3 -18.4L1.6 -16.2L-.1 -18.4Z',t.eye,t.trim,.5);}
const HEM=[[-10.6,-6.4],[-7,-5.6],[-3.3,-5.4],[3.4,-6],[7.2,-6.6]];
function capelet(c,t,run){c.save();if(run){c.translate(0,-20);c.transform(1,0,-.25,1,0,0);c.translate(0,20);}
 const d='M-7 -20.6C-9.4 -17.6 -10.8 -15 -11.2 -12.2L-8.2 -13.4L-5.8 -10.8L-3 -12.6L-.4 -10.2L2.2 -12.6L5 -11L8.8 -13C8.8 -16 8 -18.6 6.6 -20.6Z';P(c,d,G(c,-8,-20,7,-10,t.mid,t.lo,t.hi));P(c,'M-11 -12.6L-8.2 -13.8L-5.8 -11.2L-3 -13L-.4 -10.6L2.2 -13L5 -11.4L8.7 -13.4',null,t.trim,.75);
 P(c,'M-5 -19C-6.8 -17 -7.6 -15.4 -8 -14.2M-1.6 -18C-2 -16 -2.8 -14.6 -3 -13.4M4.6 -18.6C5.4 -16.6 5.4 -14 5 -12',null,t.lo,.55);c.restore();}
// 4: number 1's shape with noble tailoring
function D(c,t,run){scarf(c,t,run);legs(c,t,run);cloak(c,t,run);sway(c,run,()=>{for(const[x,y]of HEM)star(c,t,x*.93,y-.6,1.05);});capelet(c,t,run);wrap(c,t);gem(c,t);hood(c,t);
 P(c,'M-12.6 -37.3C-8.4 -38.4 -5.4 -36.2 -1 -36.1C3.8 -36 7 -32.6 7.5 -28.6',null,t.trim,.7);P(c,'M-13.2 -37.2L-13.6 -34.6',null,t.trim,.5);star(c,t,-13.7,-32.9,1.8);face(c,t);lantern(c,t,10.4,-14,isM(t));}
// 5: number 1 with the porcelain mask inside the hood
function E(c,t,run){scarf(c,t,run);legs(c,t,run);cloak(c,t,run);capelet(c,t,run);wrap(c,t);gem(c,t);hood(c,t);P(c,FACE,'#08060C',t.trim,.8);
 P(c,'M-.6 -29.4C.2 -32.6 6 -32.8 7 -29.2C7.6 -26 5.6 -23.6 3.5 -22.9C1.2 -23.6 -1.1 -26.2 -.6 -29.4Z',G(c,0,-32,6,-23,t.mask,t.mask,t.maskLo));
 for(const[x,r]of[[1.5,.14],[5.2,-.14]]){c.fillStyle='#0D0912';c.beginPath();c.ellipse(x,-27.3,1.15,2.1,r,0,7);c.fill();c.fillStyle=`rgb(${t.rgb})`;c.beginPath();c.arc(x+.15,-26.9,.6,0,7);c.fill();}
 P(c,'M3.8 -31.8L3.1 -30.2L4 -29',null,t.trim,.55);lantern(c,t,10.4,-14,isM(t));}
// 6: a thin floating halo
function F(c,t,run){c.save();c.translate(-.6,-30);glow(c,0,0,18,t.rgb,.3);if(isM(t)){P(c,'M3 -13.6A13.6 13.6 0 1 0 3 13.2A15.4 15.4 0 0 1 3 -13.6Z',t.trim);for(const a of[-1.1,-.6,-.1])star(c,T.sun===t?t:{...t},Math.cos(a)*13,Math.sin(a)*13,.01),c.fillStyle=t.eye,c.beginPath(),c.arc(Math.cos(a)*13,Math.sin(a)*13,.7,0,7),c.fill();}
 else{c.strokeStyle=t.trim;c.lineWidth=.9;c.beginPath();c.arc(0,0,12.4,0,7);c.stroke();c.lineWidth=.4;c.beginPath();c.arc(0,0,10.8,0,7);c.stroke();for(let i=0;i<16;i++){c.save();c.rotate(i*Math.PI/8);P(c,`M12.8 -.8L${i%2?14.8:17} 0L12.8 .8Z`,t.trim);c.restore();}}c.restore();
 scarf(c,t,run);legs(c,t,run);cloak(c,t,run);capelet(c,t,run);wrap(c,t);gem(c,t);hood(c,t);face(c,t);lantern(c,t,10.4,-14,isM(t));}
// 7: Two Halves again, one person: flame against crescent
function H(c,t,run){scarf(c,t,run);legs(c,t,run);const m=isM(t);sway(c,run,()=>{
 const d=m?'M-5 -21C-9 -16 -11 -10 -15 -2.6C-11.6 -3.8 -9.6 -3 -7.6 -1.6C-5.4 -3.6 -3.6 -3.4 -1.4 -1.8C.6 -3.6 2.8 -3.4 4.8 -2C6.4 -3.4 8.2 -3.6 10 -3C9 -10 8 -16 5 -21Z':'M-5 -21C-9 -16 -11 -11 -14 -6.4C-11.6 -6.6 -10.8 -5 -11.4 -2.4C-8.6 -3 -7.4 -5 -6.6 -6.4C-5.2 -4.6 -5.2 -3 -5.8 -1.2C-2.8 -2 -1.6 -4.4 -1 -6.2C.4 -4.6 .6 -3 .2 -1.4C3 -2.2 4 -4.4 4.4 -6.2C6 -5 6.6 -3.8 6.6 -2.4C9 -3.8 9.8 -6 9.4 -8.4C8.8 -13 7.6 -17 5 -21Z';
 P(c,d,G(c,-8,-22,5,-1,t.mid,t.lo),t.trim,.65);P(c,m?'M0 -20C6 -16 8.6 -10 9.8 -3.2C8.2 -3.6 6.4 -3.4 4.8 -2C4.4 -9 2.8 -15 0 -20Z':'M0 -20C6 -17 8.6 -12 9.2 -8.4C9.6 -6 9 -3.8 6.6 -2.4C6.6 -3.8 6 -5 4.4 -6.2C4 -12 2.6 -16 0 -20Z',G(c,1,-20,8,-3,t.hi,t.mid));P(c,'M-4 -18C-7 -13 -8 -9 -9.6 -6M-1.4 -18C-1.8 -13 -3 -10 -3.6 -6',null,t.lo,.7);});
 capelet(c,t,run);wrap(c,t);gem(c,t);
 hood(c,t,m?'M7.8 -25C8.6 -32 4.4 -36.8 -1 -37C-6 -37.2 -9 -41 -14 -39.4C-19.4 -37.6 -20 -30.6 -15.4 -28.2C-16.6 -31.6 -15.2 -34.2 -12.6 -34C-10.2 -33.8 -9.3 -31.4 -9 -28.6C-8.7 -25.6 -8 -23.4 -6.4 -21.8L6 -21.8C7.1 -22.6 7.6 -23.6 7.8 -25Z':'M7.8 -25C8.6 -32 5 -36.4 .6 -37.4C-3 -38.2 -4.6 -41.6 -9.6 -44.4C-8.8 -41.6 -9.6 -40 -14.8 -40.6C-11.8 -38.4 -12 -36.8 -15.4 -35.6C-11.4 -35 -9.4 -32.4 -9 -29.5C-8.7 -26 -8 -23.4 -6.4 -21.8L6 -21.8C7.1 -22.6 7.6 -23.6 7.8 -25Z');
 P(c,m?'M-15.6 -28.6C-19.4 -31 -19 -37.4 -14 -39C-9 -40.6 -6 -36.8 -1 -36.6C3.8 -36.4 7 -33 7.5 -28.6':'M-9.4 -44C-4.8 -41.2 -3 -37.8 .6 -37C4.4 -36 7 -33 7.5 -28.6',null,t.trim,.75);face(c,t);lantern(c,t,10.4,-14,m);}
// 8: the Lamplighter, lantern on a staff
function L8(c,t,run){scarf(c,t,run);legs(c,t,run);cloak(c,t,run);capelet(c,t,run);
 P(c,'M11.4 -.4L11.4 -33C11.4 -39.4 19 -39.4 18.6 -34.6',null,'#1B1220',1.9);P(c,'M11.4 -.4L11.4 -33C11.4 -39.4 19 -39.4 18.6 -34.6',null,t.trim,.8);P(c,'M10 -30.6h2.8M10 -12h2.8',null,t.trim,1);star(c,t,11.4,-40,2.3);lantern(c,t,18.6,-32,isM(t));
 wrap(c,t);gem(c,t);P(c,'M4.6 -18.4C8 -18.6 10 -17.4 11.6 -16.4L10.6 -13C7.4 -13 5 -14 3.6 -15.6Z',G(c,4,-18,10,-13,t.hi,t.mid),t.trim,.5);c.fillStyle=t.boot;c.beginPath();c.arc(11.4,-14.8,1.5,0,7);c.fill();hood(c,t);face(c,t);}
