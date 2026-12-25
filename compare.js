'use strict'
const $=s=>document.getElementById(s),P=D.players,Q=new URLSearchParams(location.search)
const ids=Object.keys(P).sort((a,b)=>P[a].name.localeCompare(P[b].name))
const props={'Passing yards':[250,25],'Completions':[20,2],'Rushing yards':[50,10],'Carries':[12,2],'Receiving yards':[50,10],'Receptions':[5,1],'Passing TDs':[1,1],'Receiving TDs':[1,1],'Rushing TDs':[1,1],'Anytime TD':[1,1]}
const name=i=>P[i].name+' · '+P[i].team+' '+P[i].pos
const pick=[ids.includes(Q.get('left'))?Q.get('left'):ids.find(i=>P[i].name==='Josh Allen')||ids[0],ids.includes(Q.get('right'))&&Q.get('right')!==Q.get('left')?Q.get('right'):null]
let stat=Object.hasOwn(P[pick[0]].stats,Q.get('prop'))?Q.get('prop'):Object.keys(P[pick[0]].stats)[0]
const pct=(i,v)=>displayChance(P[i].stats[stat].chance[2*v])
const url=i=>'fourth-and-forecast.html?'+new URLSearchParams({id:i,prop:stat,line:$('range').value})
$('date').textContent=D.year+' · Week '+D.week
$('source').textContent='nflverse · '+D.stamp+' · Each chart shows the player’s own games in chronological order. Probabilities assume participation.'
for(const k of Object.keys(props))$('prop').add(new Option(k,k))
$('prop').value=stat
if(['5','10','20','100'].includes(Q.get('period')))$('windowSize').value=Q.get('period')
for(let j=0;j<2;j++){
 const card=document.createElement('article')
 card.innerHTML='<select aria-label="Player '+(j+1)+'" id="pick'+j+'"></select><div class=profile></div><div class=conditions></div><div class=scores></div><div class=minor></div><div class=graph></div><div class=muted></div>'
 $('sides').append(card)
 const wrap=document.createElement('div')
 wrap.className='choosePlayer'
 wrap.innerHTML='<input type="search" autocomplete="off" id="search'+j+'" aria-label="Search player '+(j+1)+'"><div hidden class="options" id="options'+j+'"></div>'
 const original=card.querySelector('select')
 original.hidden=true
 wrap.append(original)
 $('pickers').append(wrap)
 Site.picker($('search'+j),$('options'+j),()=>Array.from(original.options,o=>o.value),i=>{original.value=i;original.dispatchEvent(new Event('change'))})
 $('pick'+j).onchange=e=>{pick[j]=e.target.value;menus();render()}
}
function menus(){
 const available=ids.filter(i=>P[i].stats[stat])
 const rank=available.slice().sort((a,b)=>P[b].stats[stat].proj-P[a].stats[stat].proj)
 for(let j=0;j<2;j++){
  if(!available.includes(pick[j]))pick[j]=rank.find(i=>i!==pick[1-j]&&!P[i].missed)||rank.find(i=>i!==pick[1-j])
 }
 for(let j=0;j<2;j++){
  const el=$('pick'+j)
  el.replaceChildren(...available.filter(i=>i!==pick[1-j]).map(i=>new Option(name(i),i)))
  el.value=pick[j];$('search'+j).placeholder=name(pick[j])
 }
}
function changeProp(value){
 stat=$('prop').value
 menus()
 $('threshold').max=$('range').max=(P[pick[0]].stats[stat].chance.length-1)/2
 $('range').value=value??(stat==='Anytime TD'?1:openingLine(P[pick[0]].stats[stat]))
 render()
}
function render(){
 for(const b of $('props').children)b.setAttribute('aria-pressed',b.textContent===stat)
 const t=+$('range').value,n=+$('windowSize').value
 $('threshold').value=t
 $('mobilePair').replaceChildren(...pick.map(i=>{
   const cell=document.createElement('div')
   cell.textContent=P[i].name
   const n=document.createElement('b');n.textContent=pct(i,t)
   const sub=document.createElement('small')
   sub.textContent='Proj. '+P[i].stats[stat].proj
   cell.insertAdjacentHTML('afterbegin',teamMark(P[i].team));cell.append(n,sub);return cell
 }))
 Site.sync({id:pick[0],right:pick[1],prop:stat,line:t,period:n})
 $('range').title='Shared line. Drag to change both players’ thresholds.'
 const rows=pick.map(i=>{let a=P[i].stats[stat].history;return n===100?a.filter(r=>r[0]===D.year):a.slice(-n)})
 const bounds=scaleFor(rows.flat(),t)
 pick.forEach((i,j)=>{
  const p=P[i],g=D.games[p.team],card=$('sides').children[j],r=record(rows[j],t)
  const profile=card.querySelector('.profile')
  if(profile.dataset.player!==i){profile.dataset.player=i
  profile.innerHTML='<div><a></a><p></p></div>'
  profile.prepend(portrait(p));profile.insertAdjacentHTML('beforeend',teamMark(p.team));profile.append(Site.star(i))
  }
  card.querySelector('.conditions').innerHTML=Weather.strip(g,stat,p,true,i,t)
  const opponent=g&&(p.team===g.home?g.away:g.home)
  if(opponent)card.querySelector('.conditions').insertAdjacentHTML('beforeend',Defense.badge(opponent,stat,p.pos))
  const a=profile.querySelector('a')
  a.textContent=p.name+' ↗';a.href=url(i)+'&right='+pick[1-j]
  profile.querySelector('p').textContent=p.pos+' · '+p.team+(g?(g.home===p.team?' vs '+g.away:' at '+g.home):' · No upcoming game')+(Weather.lag(p.team)?' · '+Weather.lag(p.team):p.missed?' · Last played W'+p.missed:'')
  card.querySelector('.scores').innerHTML='<div>Model probability<b>'+pct(i,t)+'</b></div><div>Projection<b>'+p.stats[stat].proj+'</b></div><div>Hit rate<b>'+r.hits+'/'+rows[j].length+'</b></div>'
  card.querySelector('.minor').textContent=t+'+ '+statLabel(stat)+' · '+rows[j].length+' games · Avg '+r.avg
  gameChart(card.querySelector('.graph'),rows[j],t,bounds,card.querySelector('.muted'))
 })
 if(matchMedia('(max-width:850px)').matches)drawPair(rows,t)
 const step=props[stat][1],start=Math.max(0,Math.min(t-2*step,+$('range').max-4*step))
 const lines=nearbyLines(t,step,+$('range').max,5,isTD(stat)&&t>=1?1:0)
 $('ladder').replaceChildren()
 for(const l of lines){
  const button=document.createElement('button')
  button.className='ladderRow'
  button.setAttribute('aria-pressed',l===t)
  button.innerHTML='<span>'+pct(pick[0],l)+'</span><i style="--v:'+pct(pick[0],l)+'"></i><strong>'+l+'+</strong><i style="--v:'+pct(pick[1],l)+'"></i><span>'+pct(pick[1],l)+'</span>'
  button.onclick=()=>{$('range').value=l;render()}
  $('ladder').append(button)
 }
}
$('prop').onchange=()=>changeProp()
$('range').oninput=$('windowSize').onchange=render
$('threshold').onchange=e=>{$('range').value=Math.round(+e.target.value*2)/2;render()}
$('swap').onclick=()=>{pick.reverse();menus();render()}
const propTabs=document.createElement('div')
propTabs.id='props'
for(const k of Object.keys(props)){
 const b=document.createElement('button')
 b.textContent=k;b.onclick=()=>{if(stat!==k){$('prop').value=k;changeProp()}}
 propTabs.append(b)
}
document.querySelector('.toolbox').before(propTabs)
$('prop').parentElement.hidden=true
changeProp(Q.get('line'))

// Align the most recent results on the right, even for unequal history lengths.
function drawPair(rows,line){
 let panel=$('joint')
 if(!panel){
  panel=document.createElement('article');panel.id='joint'
  $('mobilePair').after(panel)
 }
 const count=Math.max(...rows.map(r=>r.length))
 panel.replaceChildren()
 if(!count)return
 const [low,high]=scaleFor(rows.flat(),line)
 const title=document.createElement('h3')
 title.textContent='Recent games · '+statLabel(stat)
 const graph=document.createElement('div')
 graph.className='jointPlot'
 const hint=document.createElement('div')
 hint.className='muted';hint.setAttribute('aria-live','polite')
 const y=x=>100*(x-low)/(high-low)
 graph.style.setProperty('--cut',y(line)+'%')
 for(let j=0;j<count;j++){
  const b=document.createElement('button'),labels=[]
  for(let k=0;k<2;k++){
   const row=rows[k][j+rows[k].length-count]
   const bar=document.createElement('span')
   if(row){
    const v=row[3]
    bar.style.bottom=Math.min(y(0),y(v))+'%'
    bar.style.height=Math.max(.8,Math.abs(y(v)-y(0)))+'%'
    labels.push(P[pick[k]].name+' · W'+row[1]+' '+row[2]+' · '+v)
   }
   b.append(bar)
  }
  b.setAttribute('aria-label',labels.join(' / '))
  b.onfocus=b.onclick=()=>{
   for(const other of graph.children)other.classList.toggle('chosen',other===b)
   hint.textContent=labels.join('  /  ')
  }
  graph.append(b)
 }
 hint.textContent='Line '+line+' · Tap bars for results. Newest games on the right.'
 panel.append(title,graph,hint)
}
matchMedia('(max-width:850px)').addEventListener('change',e=>{if(e.matches)render()})
