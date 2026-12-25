// A future or hypothetical game uses current form without future weather.
function scenarioFor(series,side,opponent,week){
 const custom=series.byOpponent
 if(custom&&!(week>18))return (custom[side]||custom.away)[opponent]||series.scenarios[side]
 return series.scenarios[side]
}
function isTD(stat){return stat==='Anytime TD'||stat.endsWith(' TDs')}
function statLabel(stat){return stat==='Anytime TD'?'rushing + receiving TDs':stat.toLowerCase().replace(/ tds$/, ' TDs')}

function record(a,line){
 const hits=a.filter(r=>r[3]>=line).length
 return {hits,rate:a.length?Math.round(100*hits/a.length):0,avg:a.length?(a.reduce((v,r)=>v+r[3],0)/a.length).toFixed(1):'—'}
}
function scaleFor(rows,line){
 const vals=rows.map(r=>r[3]),max=Math.max(1,line,...vals)
 const step=[1,2,5,10,20,25,50,75,100,125,150,200].find(n=>n*5>=max)||Math.ceil(max/5)
 return [Math.min(0,...vals),5*step]
}
function gameChart(el,rows,limit,bounds,tip,dates=false){
 Site.motion(el,rows)
 tip.textContent=''
 if(!rows.length){el.innerHTML='<p class="empty">No recorded games against this opponent since 2021.</p>';return}
 const [lo,hi]=bounds,y=v=>196-164*(v-lo)/(hi-lo),w=478/rows.length
 let text=(x,y,v)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+v+'</text>'
 let svg=''
 for(let i=0;i<6;i++){
  const n=hi*i/5
  svg+='<path d="M36 '+y(n)+'H514" stroke="#283744"/>'+text(16,y(n)+4,n)
 }
 rows.forEach(([yr,wk,opp,val],i)=>{
  let x=36+(i+.5)*w,width=Math.min(65,w*.71),r=D.outcomes[yr+'-'+wk+'-'+opp]||[]
  svg+='<g tabindex="0" aria-label="'+yr+' week '+wk+' vs '+opp+' · '+val+'"><rect x="'+(x-width/2)+'" y="'+y(Math.max(0,val))+'" width="'+width+'" height="'+Math.max(2,Math.abs(y(val)-y(0)))+'" fill="'+(val>=limit?'#259cff':'#235687')+'" rx="3"/>'+text(x,y(Math.max(val,0))-(Math.abs(y(val)-6-y(limit))<8?16:6),val)+Site.badge(opp,x,198,Math.min(w*.88,21))+text(x,230,dates?String(yr).slice(2):(rows.length>12?'':r[1]||'')+opp)+text(x,245,dates?'W'+wk:r[2]||'')+'</g>'
 })
 el.innerHTML='<svg class="'+(rows.length>12?'dense':'')+'" viewBox="0 0 526 252">'+svg+'<path d="M36 '+y(limit)+'H514" stroke="white" stroke-dasharray="5 4" pointer-events="none"/></svg>'
 el.querySelectorAll('g').forEach((g,i)=>g.onclick=g.onfocus=g.onmouseenter=()=>{
  let [yr,wk,o,v]=rows[i]
  tip.textContent=yr+' · W'+wk+' vs '+o+' · '+v+' · '+(v>=limit?'Hit':'Miss')+' at '+limit+'+'
 })
 tip.textContent='Dashed line · '+limit+'+   /   Select a bar for game details'
}

// Look up a line in the existing forecast. Never modify the probabilities.
function openingLine(series){
 for(let i=series.chance.length-1;i>=2;i-=2){
  if(series.chance[i]>50)return i/2
 }
 return 1
}
function displayChance(v){
 return Number(v.toFixed(1))===50 && v!==50?v+'%':Number(v.toFixed(1))+'%'
}
function nearbyLines(t,step,max,count,min=0){
 const start=Math.max(min,Math.min(max-step*(count-1),Math.round(t/step)*step-2*step))
 const lines=Array.from({length:count},(_,i)=>start+i*step)
 const nearest=Math.round((t-start)/step)
 lines[nearest]=t
 return lines
}

// Reserve a fixed space for photos so a slow or missing image never shifts the charts.
const photoIds=new Map(Object.entries(D.players).map(([id,p])=>[p,id]))
function teamMark(team){
 return '<img class="logo" alt="" src="assets/'+team+'.png" onerror="this.hidden=true">'
}
function portrait(person){
 const frame=document.createElement('span')
 frame.className='portrait'
 frame.setAttribute('aria-hidden','true')
 const parts=person.name.trim().split(/\s+/)
 frame.textContent=(parts[0][0]+parts.at(-1)[0]).toUpperCase()
 if(person.photo){
  const img=new Image()
  img.alt=''
  img.onload=()=>frame.replaceChildren(img)
  if(!offlineDemo&&navigator.onLine)img.onerror=()=>{img.onerror=null;img.src=person.photo}
  img.src='assets/'+photoIds.get(person)+'.png'
 }
 return frame
}
