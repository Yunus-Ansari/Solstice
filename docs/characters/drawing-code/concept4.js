Object.assign(T.sun,{tun:'#F3E2C2',tunLo:'#B98F72',leg:'#D9B793',dim:'#A8806A',boot2:'#1C101D',boot3:'#2A1828',gem:'#FFF4D0'});Object.assign(T.moon,{tun:'#5573C4',tunLo:'#26376F',leg:'#8BA2E0',dim:'#5D76BC',boot2:'#DCE7FF',boot3:'#A9BBE6'});
// taller body, smaller head
const low=(c,f)=>{c.save();c.scale(.96,1.17);f();c.restore();};
const upper=(c,f)=>{c.save();c.translate(.3,-24.2);c.scale(.83,.83);c.translate(0,20.6);f();c.restore();};
const bend=(c,run,k,f)=>{c.save();if(run){c.translate(0,-21);c.transform(1,0,-k,1,0,0);c.translate(0,21);}f();c.restore();};
function boot(c,t,k,f,a){const m=[k[0]+(f[0]-k[0])*.42,k[1]+(f[1]-k[1])*.42];seg(c,[m,f],t.boot2,2.7);c.save();c.translate(f[0],f[1]);c.rotate(a);P(c,'M-1.3 -1.1L1.1 -1.1Q3.6 -.4 3.5 1.1L-1.3 1.1Z',t.boot2);c.restore();const dx=f[0]-k[0],dy=f[1]-k[1],l=Math.hypot(dx,dy);seg(c,[[m[0]-dy/l*1.5,m[1]+dx/l*1.5],[m[0]+dy/l*1.5,m[1]-dx/l*1.5]],t.trim,.75);}
function leg4(c,t,h,k,f,a,dim){P(c,`M${h[0]} ${h[1]}Q${k[0]} ${k[1]} ${f[0]} ${f[1]}`,null,'#0B0710',0.01);seg(c,[h,k],dim?t.dim:t.leg,2.5);seg(c,[k,f],dim?t.dim:t.leg,2.1);boot(c,dim?{...t,boot2:t.boot3}:t,k,f,a);}
function body4(c,t,run){if(run){seg(c,[[-2.4,-17.8],[-5.6,-15.2],[-8.6,-13]],t.tunLo,2.1);seg(c,[[-8,-13.4],[-9.2,-12.5]],t.boot2,2.3);leg4(c,t,[-1,-9.6],[-3.2,-5.6],[-7.8,-3],.95,true);leg4(c,t,[1.3,-9.4],[5.6,-7],[6.6,-1.6],-.12);}
 else{seg(c,[[-2.8,-17.8],[-4.6,-14.4],[-4.2,-10.8]],t.tunLo,2.1);seg(c,[[-4.2,-11],[-4.1,-10]],t.boot2,2.3);leg4(c,t,[-1.5,-9.4],[-2,-5],[-2.4,-1.1],0,true);leg4(c,t,[1.5,-9.4],[2,-5],[2.1,-1.1],0);}
 P(c,'M-3.5 -21C-4.2 -17 -3.2 -14 -2.8 -11.6L3 -11.6C3.6 -14 4.4 -17 3.7 -21Z',G(c,-4,0,4,0,t.tunLo,t.tun,t.tun));
 P(c,run?'M-2.9 -12L-7 -8.4L-4.4 -8.2L-2.8 -6.4L-.4 -8L1.8 -6.8L4.4 -8.4L3.1 -12Z':'M-2.9 -12L-4.7 -7.2L-2.3 -7.9L-.1 -6.4L2.1 -7.9L4.7 -7L3.1 -12Z',G(c,-5,0,5,0,t.tunLo,t.tun),t.trim,.45);
 seg(c,[[1.4,-17],[1.3,-12.6]],t.trim,.55);for(const y of[-16,-14.6,-13.4]){c.fillStyle=t.trim;c.beginPath();c.arc(1.4,y,.55,0,7);c.fill();}
 P(c,'M-3 -12.6L3.2 -12.6L3.1 -11.2L-2.9 -11.2Z','#1A1020');P(c,'M.4 -12.8h1.9v1.8h-1.9z',null,t.trim,.6);}
function arm4(c,t){seg(c,[[2.6,-17.6],[5,-14.6],[8.8,-15.4]],t.tunLo,2.8);seg(c,[[2.6,-17.7],[5,-14.8],[8.8,-15.6]],t.tun,1.9);seg(c,[[7.6,-15.2],[9.4,-15.6]],t.boot2,2.5);seg(c,[[7,-16.5],[7.2,-14]],t.trim,.65);}
function head4(c,t,m){upper(c,()=>{wrap(c,t);hood(c,t);if(m){P(c,FACE,'#08060C',t.trim,.9);P(c,'M-.6 -29.4C.2 -32.6 6 -32.8 7 -29.2C7.6 -26 5.6 -23.6 3.5 -22.9C1.2 -23.6 -1.1 -26.2 -.6 -29.4Z',G(c,0,-32,6,-23,t.mask,t.mask,t.maskLo));for(const[x,r]of[[1.5,.14],[5.2,-.14]]){c.fillStyle='#0D0912';c.beginPath();c.ellipse(x,-27.3,1.2,2.2,r,0,7);c.fill();}P(c,'M3.8 -31.8L3.1 -30.2L4 -29',null,t.trim,.55);}else face(c,t);
 P(c,'M-13 -37.1C-8.4 -38.2 -5.4 -36.2 -1 -36.1C2 -36 4.6 -34.6 6 -32.4',null,t.trim,.5);gem(c,t);});}
const lamp4=(c,t)=>lantern(c,t,9.4,-15.6,isM(t));const sc4=(c,t,run)=>{c.save();c.translate(0,-3.6);c.scale(.95,1);scarf(c,t,run);c.restore();};
const cloth=(c,t,x0,x1)=>G(c,x0,-19,x1,-5,t.hi,t.mid,t.lo);
function N9(c,t,run){sc4(c,t,run);low(c,()=>{bend(c,run,.62,()=>P(c,'M-4 -20.6C-8 -16 -10.4 -9 -11.4 -2.8L-8.6 -4.4L-6.4 -2.4L-3.6 -4.2L-1 -2.6L2 -4.2L4.8 -2.6L8.6 -3.6C8.8 -10 7 -16 4 -20.6Z',isM(t)?'#53689F':'#2A1625',t.trim,.4));body4(c,t,run);
 bend(c,run,.62,()=>{P(c,'M-4.4 -20.8C-8 -16 -10.6 -9 -11.6 -2.6L-8.6 -4.4L-6.4 -2L-4 -4C-4.2 -10 -3.6 -15 -1.2 -20.4Z',cloth(c,t,-9,-3),t.trim,.6);P(c,'M-5 -18C-7.2 -13 -7.8 -9 -8.2 -5.4',null,t.lo,.55);});
 if(!run)P(c,'M4.6 -20.8C7.4 -16 8.8 -10 9 -3.2L6.6 -4.8C6.8 -10 5.8 -15 3.4 -20.2Z',G(c,4,-20,9,-4,t.hi,t.mid),t.trim,.6);arm4(c,t);});head4(c,t);lamp4(c,t);}
function N10(c,t,run,m){low(c,()=>{const d=run?'M-2 -20.8C-10 -20.6 -17 -14.4 -27 -14.6L-23.4 -12L-25.6 -8.6L-19.8 -8.8L-19 -5.4L-13 -8C-8 -10 -4 -13.6 1 -18.4Z':'M-3.6 -20.8C-7 -16.6 -10.6 -10 -14 -2.4L-10.6 -3.8L-8.8 -1.2L-6.2 -3.6L-3.8 -1.8L-1.4 -4C-1.2 -10 -.4 -16 2 -20.4Z';P(c,d,run?G(c,0,-21,-24,-8,t.mid,t.hi,t.mid):cloth(c,t,-12,-2),t.trim,.65);P(c,run?'M-4 -18.6C-10 -17.6 -15 -13 -21 -11.6M-3 -16.6C-8 -14.6 -12 -11.4 -16 -8.6':'M-4 -18C-6.6 -13 -9 -8 -10.4 -5M-2.4 -18C-4 -12 -5.4 -8 -6 -5',null,t.lo,.55);});sc4(c,t,run);low(c,()=>{body4(c,t,run);arm4(c,t);});head4(c,t,m);lamp4(c,t);}
function N12(c,t,run,m){sc4(c,t,run);low(c,()=>{body4(c,t,run);arm4(c,t);bend(c,run,.75,()=>{P(c,'M3 -20C.4 -16.6 -1 -11.6 -1.2 -5.4L-3.6 -7L-5.6 -4.2L-8.2 -6.2L-11 -3.6C-10.8 -9 -8.6 -16 -4.4 -20.8Z',cloth(c,t,-9,0),t.trim,.7);P(c,'M-4.4 -18.6C-6.6 -14 -7.6 -10.4 -8.2 -7.8M-1.6 -17.6C-3.2 -14 -3.6 -11 -3.6 -8.6',null,t.lo,.55);star(c,t,-6,-9.4,1.7);});P(c,'M3.4 -19.4C4.8 -17 4.4 -14.4 3 -12.6',null,t.trim,.6);});head4(c,t,m);lamp4(c,t);}
// 11: swallowtail coat: fitted, long split tails, small shoulder cape
function N11(c,t,run){sc4(c,t,run);low(c,()=>{bend(c,run,.8,()=>P(c,'M-2.6 -13C-4.4 -10 -7 -6 -11.4 -1.8L-7.4 -2.8L-5.8 -.6C-3.6 -4 -1.6 -8 .6 -12.6Z',cloth(c,t,-8,-1),t.trim,.6));body4(c,t,run);bend(c,run,.8,()=>P(c,'M-3.2 -20.6C-4.2 -17 -3.6 -14 -3.2 -12C-4.4 -9 -6 -6 -8.4 -3.4L-4.8 -4.4L-3.4 -2.4C-1.4 -6 -.4 -10 -.2 -13C0 -16 .4 -18 1 -20.4Z',cloth(c,t,-6,0),t.trim,.6));
 P(c,'M-4.2 -20.8C-6 -18.6 -6.8 -16.8 -6.8 -15L-4.6 -15.8L-2.8 -14L-.6 -15.6C0 -17 .6 -18.6 1.2 -20.4Z',G(c,-6,-20,0,-15,t.hi,t.mid),t.trim,.6);arm4(c,t);});head4(c,t);lamp4(c,t);}
const N13=(c,t,run)=>N12(c,t,run,true);
