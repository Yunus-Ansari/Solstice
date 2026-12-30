import fs from 'node:fs';let t=fs.readFileSync('../base/src/render/travelerRenderer.ts','utf8').replace(/\r\n/g,'\n');
const rep=(a,b)=>{if(t.split(a).length!==2)throw new Error('not once: '+a.slice(0,70));t=t.replace(a,b)};
rep("let shapes: Record<",`const TW=()=>((globalThis as any).TWEAK??0) as number;
const P2=(d:string)=>new Path2D(d);
const N={
 // same outline as the hood above, but its back edge runs on over the shoulder
 joined:P2('M7.9 -25.2C8.9 -32 5.2 -37 -.4 -37C-6.2 -37 -9.4 -32.6 -9.4 -27.4C-9.4 -24.8 -9 -23 -9.2 -21.2C-9.4 -19.4 -10.2 -17.6 -10.8 -15.2C-8.4 -14 -5.4 -14.6 -4.2 -17.4L-3 -20.6L6 -21.8C7.1 -22.6 7.7 -23.6 7.9 -25.2Z'),
 folds:P2('M-8.9 -30C-8.2 -27 -8.4 -23.4 -10.6 -19.2C-9.6 -18.6 -8.8 -18.4 -8 -18.4C-6.8 -21.6 -6.8 -26 -7.2 -31.4C-7.7 -31.2 -8.4 -30.8 -8.9 -30ZM-5.2 -35.4C-6.4 -31 -5.6 -25.4 -6.6 -18.6C-5.6 -18.8 -4.8 -19.2 -4.2 -19.6C-3.8 -24.6 -4.6 -30 -3 -36C-3.8 -36 -4.6 -35.8 -5.2 -35.4Z'),
 lightF:P2('M-6.8 -34.2C-7.4 -29.6 -6.4 -24.4 -7.4 -18.5L-6.4 -18.6C-5.6 -24.6 -6.4 -30 -5.4 -35.2C-5.9 -35 -6.4 -34.7 -6.8 -34.2Z'),
 rim:P2('M-8.8 -30.4C-7.6 -34.6 -4.3 -36.8 -.4 -36.7C2.8 -36.6 5.2 -35 6.6 -32.2C4.7 -34.6 2.4 -35.7 -.4 -35.9C-4 -36 -6.9 -34.2 -8.8 -30.4Z'),
 lining:P2('M3.4 -21.9C-.2 -22 -2.7 -24 -2.7 -27.6C-2.7 -32 .6 -34 3.6 -33.7C6.9 -33 8.4 -29.8 8 -26.3C7.6 -23.5 5.6 -21.8 3.4 -21.9Z'),
};
let shapes: Record<`);
// cloth
rep("  ctx.fillStyle = paint.hood;\n  ctx.fill(s.hood);\n  ctx.strokeStyle = paint.fold;\n  ctx.lineWidth = 0.6;\n  ctx.stroke(s.hoodFolds);\n  ctx.strokeStyle = paint.trim;\n  ctx.lineWidth = 0.5;\n  ctx.stroke(s.hoodEdge);\n",
`  const tw=TW();
  ctx.fillStyle = tw>=3?paint.hood2:paint.hood;
  ctx.fill(tw>=3?N.joined:s.hood);
  if(tw){const ga=ctx.globalAlpha;ctx.globalAlpha=ga*.5;ctx.fillStyle=paint.fold;ctx.fill(N.folds);ctx.globalAlpha=ga*.1;ctx.fillStyle=paint.rim;ctx.fill(N.lightF);ctx.globalAlpha=ga*.75;ctx.fillStyle=paint.rim;ctx.fill(N.rim);ctx.globalAlpha=ga;}
  else{ctx.strokeStyle = paint.fold;ctx.lineWidth = 0.6;ctx.stroke(s.hoodFolds);ctx.strokeStyle = paint.trim;ctx.lineWidth = 0.5;ctx.stroke(s.hoodEdge);}
`);
rep("  ctx.fillStyle = '#08060C';\n  ctx.fill(s.face);\n  ctx.strokeStyle = paint.trim;\n  ctx.lineWidth = 0.8;\n  ctx.stroke(s.face);",
`  if(tw>=2){ctx.fillStyle=paint.lining;ctx.fill(N.lining);ctx.fillStyle='#08060C';ctx.save();ctx.translate(.5,.1);ctx.translate(3.2,-27.8);ctx.scale(.9,.93);ctx.translate(-3.2,27.8);ctx.fill(s.face);ctx.restore();ctx.strokeStyle=paint.trim;ctx.lineWidth=.66;ctx.stroke(N.lining);}
  else{ctx.fillStyle = '#08060C';ctx.fill(s.face);ctx.strokeStyle = paint.trim;ctx.lineWidth = 0.8;ctx.stroke(s.face);}`);
rep("  hood: CanvasGradient;\n","  hood: CanvasGradient;\n  hood2: CanvasGradient;\n  lining: CanvasGradient;\n  rim: string;\n  cloak2: CanvasGradient;\n");
rep("    hood: grad(-6, -39, 5, -21, hi, mid, lo),\n","    hood: grad(-6, -39, 5, -21, hi, mid, lo),\n    hood2: grad(-5, -38, -4, -15, hi, mid, mid),\n    lining: grad(0, -34, 0, -21, sun ? '#4A1226' : '#1A2A74', sun ? '#93323C' : '#3F66CC'),\n    rim: sun ? '#E9B98C' : '#FFFFFF',\n    cloak2: grad(-8, -19, -5, -3, mid, mid, lo),\n");
// cloak
rep("  cloth(ctx, bend, BACK_FLAP);\n  ctx.fillStyle = paint.cloakOut;\n  ctx.fill();\n  ctx.strokeStyle = paint.trim;\n  ctx.lineWidth = 0.6;\n  ctx.stroke();\n  cloth(ctx, bend, FLAP_FOLD, false);\n  ctx.strokeStyle = paint.fold;\n  ctx.lineWidth = 0.55;\n  ctx.stroke();",
`  const tw=TW();
  cloth(ctx, bend, tw>=3?[-3.4,-20.8,Q,-8.4,-19.8,-9.4,-15.6,Q,-10.8,-9,-11.6,-2.6,-8.6,-4.4,-6.4,-2,-4,-4,Q,-4.5,-13,-1.8,-20.4]:BACK_FLAP);
  ctx.fillStyle = tw>=3?paint.cloak2:paint.cloakOut;
  ctx.fill();
  if(tw>=3) cloth(ctx,bend,[-11.6,-2.6,-8.6,-4.4,-6.4,-2,-4,-4,Q,-4.5,-13,-1.8,-20.4],false);
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = tw?0.5:0.6;
  ctx.stroke();
  if(tw){const ga=ctx.globalAlpha;ctx.globalAlpha=ga*.5;cloth(ctx,bend,tw>=3?[-7,-18,Q,-9,-11,-9.4,-3.9,-8.6,-4.4,-7.8,-3.5,Q,-7.6,-11,-6,-18]:[-5,-19,Q,-8.6,-11,-9.6,-3.8,-8.6,-4.4,-7.9,-3.6,Q,-7.4,-11,-4.6,-19]);ctx.fillStyle=paint.fold;ctx.fill();ctx.globalAlpha=ga;}
  else{cloth(ctx, bend, FLAP_FOLD, false);ctx.strokeStyle = paint.fold;ctx.lineWidth = 0.55;ctx.stroke();}`);
fs.writeFileSync('../base/src/render/zzTweak.ts',t);
