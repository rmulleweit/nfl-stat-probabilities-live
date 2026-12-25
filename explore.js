'use strict'
const $=id=>document.getElementById(id)
const q=new URLSearchParams(location.search)
const lines={'Anytime TD':1,'Passing yards':225,'Completions':20,'Rushing yards':50,'Carries':12,'Receiving yards':50,'Receptions':5,'Passing TDs':2,'Receiving TDs':1,'Rushing TDs':1}
let stat=Object.hasOwn(lines,q.get('stat'))?q.get('stat'):'Anytime TD'
const pool=Object.entries(D.players).flatMap(([id,p])=>{
 const game=D.games[p.team]
 if(!game)return []
 return [{id,p,game,op:game.home===p.team?game.away:game.home,day:D.schedule[game.id].day}]
})
function populate(key,label,values){
 const control=$(key)
 control.add(new Option(label,''))
 for(const [v,name] of values)control.add(new Option(name,v))
 if([...control.options].some(o=>o.value===q.get(key)))control.value=q.get(key)
}
const teams=Object.entries(D.teams).sort((a,b)=>a[1].localeCompare(b[1]))
populate('team','All teams',teams)
populate('opponent','All opponents',teams)
populate('position','All positions',['QB','RB','WR','TE'].map(x=>[x,x]))
populate('day','All dates',[...new Set(pool.map(x=>x.day))].sort().map(day=>[day,new Date(day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})]))
$('minimum').value=q.get('min')||0
$('onlyFav').checked=q.get('fav')==='1'
if([...$('sorting').options].some(o=>o.value===q.get('sort')))$('sorting').value=q.get('sort')
let selected=[],expanded='',limit=25
function compareState(){
 $('comparePicks').disabled=selected.length!==2
 $('comparePicks').textContent='Compare ('+selected.length+'/2)'
 $('selection').replaceChildren()
 for(const id of selected){
  const b=document.createElement('button')
  b.textContent=D.players[id].name+' ×'
  b.onclick=()=>{selected=selected.filter(x=>x!==id);render()}
  $('selection').append(b)
 }
 document.querySelectorAll('.selectPair').forEach(b=>{
  b.disabled=selected.length===2&&!selected.includes(b.value)
  b.checked=selected.includes(b.value)
 })
}
$('comparePicks').onclick=()=>Site.go('Compare.html?'+new URLSearchParams({left:selected[0],right:selected[1],prop:stat,line:$('line').value}))
function details(row,line){
 const {p,id,game,op,series,recent}=row
 const el=document.createElement('div')
 el.className='xDetail'
 const query=new URLSearchParams({game:game.id,player:id,prop:stat,line})
 el.innerHTML='<div><strong>Recent games · '+stat+'</strong><div class="graph"></div><div class="muted"></div></div><div class="xLinks"><strong>'+Weather.escape(D.teams[op])+' defense</strong>'+
 Defense.badge(op,stat,p.pos)+'<span>'+Weather.escape(game.date)+'</span>'+
 '<a href="fourth-and-forecast.html?id='+id+'&prop='+encodeURIComponent(stat)+'&line='+line+'">Player dashboard ↗</a><a href="Matchups.html?'+query+'">View matchup ↗</a><a href="GameWeather.html?'+query+'">Game weather ↗</a></div>'
 gameChart(el.querySelector('.graph'),recent,line,scaleFor(recent,line),el.querySelector('.muted'))
 return el
}
function render(){
 const k=$('position').value,team=$('team').value,opp=$('opponent').value,day=$('day').value
 const min=+$('minimum').value,sort=$('sorting').value
 const line=Math.max(.5,Math.min(+$('line').max,Math.round(+$('line').value*2)/2))
 $('line').value=line;$('minValue').textContent=min+'%'
 const result=[]
 for(const x of pool){
  const {id,p,op}=x,series=p.stats[stat]
  if(!series||k&&k!==p.pos||team&&team!==p.team||opp&&opp!==op||day&&day!==x.day||$('onlyFav').checked&&!Site.isFavorite(id))continue
  const chance=series.chance[2*line]
  if(chance<min)continue
  const recent=series.history.slice(-10),hit=record(recent,line)
  result.push({...x,series,recent,hit,chance,proj:series.proj,rate:hit.hits/recent.length,rank:Defense.league(stat,p.pos).byTeam[op]?.rank||0})
 }
 result.sort((a,b)=>(sort==='name'?0:b[sort]-a[sort])||a.p.name.localeCompare(b.p.name))
 $('resultTitle').textContent=(stat==='Anytime TD'&&line===1?'Anytime touchdown scorers':line+'+ '+(stat==='Anytime TD'?'rushing + receiving TDs':statLabel(stat)))+' · '+result.length+' players'
 $('resultNote').textContent=(stat==='Anytime TD'?'Rushing and receiving only. ':'')+'Select a player for recent games. Check two boxes to compare.'
 const board=$('leaderboard')
 board.innerHTML='<div class="xRow xHead"><span></span><span>Player</span><span>Opponent</span><span>Probability</span><span>Projection</span><span>Last 10</span><span>DEF rank</span><span></span></div>'
 if(!result.length)board.innerHTML='<p class="empty">'+($('onlyFav').checked?'No favorites match. Star a player or change your filters.':'No players match these filters. Try a different line or lower the minimum chance.')+'</p>'
 for(const x of result.slice(0,limit)){
  const {id,p,hit,recent,game,op,rank}=x
  const el=document.createElement('div')
  el.className='xRow'
  el.innerHTML='<input class="selectPair" type="checkbox" value="'+id+'"><button class="xName" aria-expanded="'+(expanded===id)+'"><span>'+Weather.escape(p.name)+'<small>'+p.team+' · '+p.pos+(p.missed?' · Last played W'+p.missed:'')+'</small></span></button>'+
   '<a class="xOpponent" href="Matchups.html?'+new URLSearchParams({game:game.id,player:id,prop:stat,line})+'">'+teamMark(op)+(game.home===p.team?'vs ':'at ')+op+'</a>'+
   '<div class="xChance">'+displayChance(x.chance)+'<i style="--v:'+x.chance+'%"></i></div><span class="xProj">'+x.proj+'</span><span class="xHit">'+hit.hits+'/'+recent.length+'</span><button class="xRank">'+(rank?'#'+rank:'—')+'</button>'
  const box=el.querySelector('input')
  box.setAttribute('aria-label','Compare '+p.name)
  box.onchange=()=>{selected=box.checked?[...selected,id]:selected.filter(v=>v!==id);compareState()}
  const btn=el.querySelector('.xName')
  btn.prepend(portrait(p))
  btn.onclick=()=>{
   const old=expanded
   board.querySelector('.xDetail')?.remove()
   board.querySelector('[aria-expanded=true]')?.setAttribute('aria-expanded','false')
   expanded=old===id?'':id
   if(expanded){btn.setAttribute('aria-expanded','true');el.after(details(x,line))}
  }
  const rankButton=el.querySelector('.xRank')
  rankButton.title='See '+op+' defense vs '+p.pos
  rankButton.onclick=()=>Site.go('fourth-and-forecast.html?'+new URLSearchParams({id,prop:stat,line})+'#defense')
  const star=Site.star(id)
  star.addEventListener('click',()=>{if($('onlyFav').checked)render()})
  el.append(star)
  board.append(el)
  if(expanded===id)board.append(details(x,line))
 }
 compareState()
 $('morePlayers').hidden=result.length<=limit
 const url=new URL(location.href)
 for(const [key,value] of Object.entries({stat,target:line,min,sort,team,opponent:opp,position:k,day,fav:$('onlyFav').checked?1:0})){
  if(value)url.searchParams.set(key,value);else url.searchParams.delete(key)
 }
 try{history.replaceState(history.state,'',url)}catch{}
}
function setStat(next,target){
 stat=next;selected=[];expanded='';limit=25
 for(const b of $('props').children)b.setAttribute('aria-pressed',b.textContent===stat)
 const example=Object.values(D.players).find(p=>p.stats[stat]).stats[stat]
 $('line').max=(example.chance.length-1)/2
 $('line').value=target||lines[stat]
 for(const opt of $('position').options)opt.disabled=!!opt.value&&!pool.some(x=>x.p.pos===opt.value&&x.p.stats[stat])
 if($('position').selectedOptions[0]?.disabled)$('position').value=''
 render()
}
for(const k of Object.keys(lines)){
 const b=document.createElement('button');b.textContent=k
 b.onclick=()=>{if(k!==stat)setStat(k)}
 $('props').append(b)
}
for(const key of ['position','team','opponent','day','onlyFav','line','sorting'])$(key).onchange=()=>{limit=25;render()}
$('minimum').oninput=()=>{limit=25;render()}
$('morePlayers').onclick=()=>{limit+=25;render()}
$('resetFilters').onclick=()=>{
 for(const key of ['team','opponent','position','day','sorting'])$(key).selectedIndex=0
 $('onlyFav').checked=false;$('minimum').value=0;setStat('Anytime TD')
}
addEventListener('pageshow',render)
$('modal').addEventListener('close',render)
Site.sync({})
setStat(stat,q.get('target'))

