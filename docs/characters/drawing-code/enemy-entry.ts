import { drawEnemyThumbnail } from '../base/src/render/enemyRenderer';
(globalThis as any).oldEnemy=(c:any,k:any,re:any,x:number,y:number,s:number)=>{c.save();c.translate(x,y);c.scale(s,s);drawEnemyThumbnail(c,-16,-16,k,re);c.restore();};
