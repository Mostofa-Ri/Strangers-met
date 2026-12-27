const canvas=document.getElementById("dots");
if(canvas){const ctx=canvas.getContext("2d");const dots=Array.from({length:230},()=>({x:Math.random()*680,y:Math.random()*400,r:1+Math.random()*2,p:Math.random()*6.28}));
function draw(t){ctx.clearRect(0,0,680,400);ctx.fillStyle="#0a7a58";dots.forEach(d=>{ctx.globalAlpha=.25+.55*(.5+.5*Math.sin(t/900+d.p));ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;requestAnimationFrame(draw);}requestAnimationFrame(draw);}
