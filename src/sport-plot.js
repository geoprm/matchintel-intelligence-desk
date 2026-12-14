// Bundled lazily with Chart.js (MIT); no analytics, remote scripts or inferred samples.
import {Chart,ScatterController,LinearScale,PointElement,Tooltip} from 'chart.js';
Chart.register(ScatterController,LinearScale,PointElement,Tooltip);
export function mountDnaPlot(canvas,points,teams){
 const integers=points.every(x=>x.slice(1).every(Number.isInteger));
 return new Chart(canvas,{type:'scatter',data:{datasets:[
  {label:teams[0],data:points.map(p=>({x:p[0],y:p[1]})),pointRadius:4,backgroundColor:'#a7f881',pointStyle:'circle'},
  {label:teams[1],data:points.map(p=>({x:p[0],y:p[2]})),pointRadius:5,backgroundColor:'#a8c9ff',pointStyle:'rectRot'}
 ]},options:{responsive:true,maintainAspectRatio:false,animation:false,showLine:false,interaction:{mode:'nearest',intersect:false},
 scales:{x:{ticks:{color:'#bcc9c0',precision:0,callback:v=>v+'’'},grid:{color:'#26342d'}},y:{beginAtZero:true,
 ticks:{color:'#bcc9c0',...(integers?{precision:0}:{})},grid:{color:'#26342d'}}},plugins:{tooltip:{callbacks:{label:c=>c.dataset.label+': '+c.parsed.y+' aos '+c.parsed.x+'’'}}}}});
}
