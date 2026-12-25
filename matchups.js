'use strict'
const $=id=>document.getElementById(id), P=D.players, Q=new URLSearchParams(location.search)
const fixtures=Object.values(D.schedule), teams=Object.keys(D.teams).sort(), weeks=[...new Set(fixtures.map(g=>g.week))].sort((a,b)=>a-b)
const defaults={'Passing yards':250,Completions:20,'Rushing yards':50,Carries:12,'Receiving yards':50,Receptions:5,'Passing TDs':1,'Receiving TDs':1,'Rushing TDs':1,'Anytime TD':1}
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let weatherFocus=Q.get('player')
let prop=Object.hasOwn(defaults,Q.get('prop'))?Q.get('prop'):'Passing yards',game,picks={},lists={},value
const dateLabel=g=>new Date(g.day+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+' · '+(g.time?new Date(g.day+'T'+g.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})+' ET':'TBD')
const logo=teamMark
const nextFor=(g,tm)=>{const e=D.games[tm];return e&&e.week===g.week&&e.home===g.home&&e.away===g.away?e:null}
const sides=['away','home']
const custom=(away,home)=>({away,home,custom:true})
function findGame(tm,vs){
 const games=fixtures.filter(g=>[g.home,g.away].includes(tm)&&(!vs||[g.home,g.away].includes(vs)))
 return games.find(g=>nextFor(g,tm))||games.find(g=>!g.score)||games.at(-1)||(vs?custom(tm,vs):fixtures.at(-1))
}
function choose(g){
 game=g;picks={};$('status').removeAttribute('role')
 const focus=Q.get('player')
 const second=Q.get('right')
 if(P[second]&&P[second].team!==P[focus]?.team)picks[P[second].team]=second
 if(P[focus])picks[g.box?.[focus]?.team||P[focus].team]=focus
 if(g.week)$('week').value=g.week
 for(const side of sides)$(side).value=g[side]
 schedule()
 const e=nextFor(g,g.home)||nextFor(g,g.away)
 const team=(side,i)=>'<div class="team '+side+'">'+logo(g[side])+'<div><small>'+side+'</small><strong>'+safe(D.teams[g[side]])+'</strong></div>'+(g.score?'<b>'+g.score[i]+'</b>':'')+'</div>'
 $('banner').innerHTML=team('away',0)+'<div id=kick><strong>'+(g.custom?'Custom matchup':(g.score?'Final · ':'')+dateLabel(g))+'</strong><span>'+safe(g.venue||'Venue unconfirmed')+'</span></div>'+team('home',1)
 $('status').textContent=g.score&&!Object.keys(g.box).length?'Final score confirmed · Player statistics are pending from nflverse. Run Refresh.command after the feed updates.':g.score?'Final · Actual totals and reconstructed projections using earlier games and eligible adjustments. These were not archived forecasts. Charts stop before kickoff.':g.custom?'Scenario · Current form with eligible venue and defense adjustments. Opponent history is shown separately.':sides.every(side=>nextFor(g,g[side]))?'Select a player below either chart to change the comparison.':'Forward look · Includes confirmed indoor conditions or available forecasts. Other games use neutral conditions.'
 if(!g.score){
  for(const side of sides)if(Weather.lag(g[side]))$('status').textContent+=' '+g[side]+': '+Weather.lag(g[side])
 }
 render(value===undefined&&!Q.has('line'))
}
function schedule(){
 const w=+$('week').value
 $('prev').disabled=w===weeks[0];$('next').disabled=w===weeks.at(-1)
 $('slate').textContent='Choose a game · Week '+w
 $('fixtures').replaceChildren()
 for(const g of fixtures.filter(g=>g.week===w)){
  const b=document.createElement('button')
  b.setAttribute('aria-pressed',game.id===g.id)
  b.innerHTML='<small>'+(g.score?'FINAL':dateLabel(g))+'</small>'+sides.map((side,i)=>'<span>'+logo(g[side])+g[side]+'<em>'+(g.score?g.score[i]:'')+'</em></span>').join('')
  const wx=Weather.weather(nextFor(g,g.home)||nextFor(g,g.away)||g)
  if(!g.score){
   const caption=document.createElement('small')
   caption.className='forecastTag'
   caption.textContent=wx.title+(wx.tags?.length?' · '+wx.tags.join(' / '):'')
   b.append(caption)
  }
  b.onclick=()=>{choose(g);$('schedulePanel').open=false}
  $('fixtures').append(b)
 }
 const picked=$('fixtures').querySelector('[aria-pressed=true]')
 $('fixtures').scrollLeft=picked?Math.max(0,picked.offsetLeft-80):0
}
function collect(side){
 const tm=game[side],other=game[side==='away'?'home':'away'],a=[]
 for(const [id,r] of Object.entries(game.score?game.box:P)){
  if(r.team!==tm||!r.stats[prop]||!P[id]?.stats[prop])continue
  const player=P[id],s=player.stats[prop]
  const prediction=game.score?{proj:r.stats[prop][0]}:nextFor(game,tm)?s:s.scheduled?.[game.id]||scenarioFor(s,side,other,game.week)
  let rows=s.history.filter(h=>!game.score||h[0]<D.year||h[1]<game.week)
  rows=$('sample').value==='vs'?rows.filter(h=>h[2]===other):rows.slice(-Number($('sample').value))
  const result=record(rows,value)
  a.push({id,name:player.name,pos:r.pos,rows,result,proj:prediction.proj,actual:game.score?r.stats[prop][1]:null,
    chance:prediction.chance?.[2*value],missed:!game.score&&player.missed})
 }
 a.sort((x,y)=>y.proj-x.proj)
 if(!a.some(x=>x.id===picks[tm]))picks[tm]=(a.find(x=>!x.missed)||a[0])?.id
 if($('order').value==='name')a.sort((x,y)=>x.name.localeCompare(y.name))
 if($('order').value==='hit')a.sort((x,y)=>y.result.rate-x.result.rate)
 return a
}
function render(auto=false){
 if(auto===true&&!game.score){
  const first=collect('away').find(x=>x.id===picks[game.away])
  if(first){
   const data=P[first.id].stats[prop]
   $('range').value=prop==='Anytime TD'?1:openingLine(nextFor(game,game.away)?data:data.scheduled?.[game.id]||scenarioFor(data,'away',game.home,game.week))
  }
 }

 value=+$('range').value;$('threshold').value=value
 for(const b of $('props').children)b.setAttribute('aria-pressed',b.textContent===prop)
 let selected={}
 for(const side of sides){
  lists[side]=collect(side)
  selected[side]=lists[side].find(r=>r.id===picks[game[side]])
 }
 const focus=Object.values(selected).find(r=>r?.id===weatherFocus)||selected.away||selected.home
 $('weatherPanel').innerHTML=Weather.strip(nextFor(game,game.home)||nextFor(game,game.away)||game,prop,null,false,focus?.id,value)
 const period=$('sample').value
 Site.sync({id:focus?.id||Q.get('player'),prop,line:value,game:game.id||null,team:game.away,vs:game.home,period:period==='vs'?Q.get('period'):period,right:Q.get('right')||Object.values(selected).find(r=>r&&r!==focus)?.id})
 $('defensePair').hidden=!!game.score
 if(!game.score){
  for(const side of sides)Defense.panel($(side+'Defense'),game[side],prop)
 }
 const scale=scaleFor(Object.values(selected).flatMap(r=>r?.rows||[]),value)
 for(const side of sides){
  const tm=game[side],a=lists[side],r=selected[side],card=$(side+'Card')
  if(!r){card.innerHTML='<h3>'+tm+'</h3><p class=empty>'+(game.score&&!Object.keys(game.box).length?'Player statistics pending.':'No recorded players for this prop.')+'</p>';continue}
  const prob=x=>game.score?x.actual:displayChance(x.chance)
  const rate=x=>x.rows.length?x.result.hits+'/'+x.rows.length:'—'
  if(card.dataset.id!==r.id||!card.querySelector('.graph')){
   card.dataset.id=r.id
   card.innerHTML='<div class=profile><div><a></a><p></p></div></div><div class=scores></div><div class=graph></div><div class=muted></div><div class=roster></div>'
   const profile=card.querySelector('.profile')
   profile.prepend(portrait(P[r.id]))
   profile.insertAdjacentHTML('beforeend',teamMark(tm))
   profile.append(Site.star(r.id))
  }
  const link=card.querySelector('a')
  link.textContent=r.name+' ↗'
  link.href='fourth-and-forecast.html?'+new URLSearchParams({id:r.id,prop,line:value})
  link.title='Open current player page'
  card.querySelector('p').textContent=tm+' · '+r.pos+' · '+value+'+ '+statLabel(prop)+(r.missed?' · Last recorded W'+r.missed:'')
  card.querySelector('.scores').innerHTML='<div>Projection<b>'+r.proj+'</b></div><div>'+(game.score?'Actual':'Probability')+'<b>'+prob(r)+'</b></div><div>Line reached<b>'+rate(r)+'</b></div>'
  card.querySelector('.jumpDefense')?.remove()
  if(!game.score){
   const other=side==='away'?'home':'away'
   const btn=document.createElement('button')
   btn.className='jumpDefense'
   btn.innerHTML=Defense.badge(game[other],prop,r.pos)
   btn.onclick=()=>{
    $('defensePair').open=true
    const panel=$(other+'Defense')
    panel.removeAttribute('data-context')
    Defense.panel(panel,game[other],prop,r.pos)
    panel.scrollIntoView({block:'start'})
   }
   card.querySelector('.scores').after(btn)
  }
  const graph=card.querySelector('.graph'),tip=card.querySelector('.muted')
  gameChart(graph,r.rows,value,scale,tip,$('sample').value==='vs')
  if(!r.rows.length)graph.innerHTML='<p class=empty>No prior games in this view.</p>'
  const roster=card.querySelector('.roster')
  roster.innerHTML='<div><span>'+tm+' · '+a.length+' players</span><span>Proj</span><span>'+(game.score?'Actual':'Prob.')+'</span><span>Hits</span></div>'
  for(const x of a){
   const b=document.createElement('button')
   b.setAttribute('aria-pressed',r.id===x.id)
   b.innerHTML='<span>'+safe(x.name)+' <small>'+x.pos+(x.missed?' · W'+x.missed:'')+'</small></span><span>'+x.proj+'</span><span>'+prob(x)+'</span><span>'+rate(x)+'</span>'
   b.onclick=()=>{picks[tm]=x.id;weatherFocus=x.id;render();if(innerWidth<851)card.scrollIntoView({behavior:'smooth'})}
   roster.append(b)
  }
 }
}
function setProp(k,n){
 prop=k
 const example=Object.values(P).find(p=>p.stats[k]).stats[k]
 $('range').max=$('threshold').max=(example.chance.length-1)/2
 $('range').value=n??defaults[k]
}
$('date').textContent=D.year+' season'
$('source').textContent='nflverse · '+D.stamp+' · Current groups use the latest recorded team for each skill player. W labels flag a missed team week. Defense adjustments apply to passing TDs and anytime TDs only. Injury status is not modeled. Player links open next-game projections.'
for(const w of weeks)$('week').add(new Option('Week '+w,w))
for(const side of sides)for(const tm of teams)$(side).add(new Option(D.teams[tm],tm))
for(const k of Object.keys(defaults)){
 const b=document.createElement('button');b.textContent=k
 b.onclick=()=>{if(prop!==k){setProp(k);render(true)}}
 $('props').append(b)
}
$('range').oninput=$('sample').onchange=$('order').onchange=render
$('threshold').onchange=e=>{$('range').value=Math.round(+e.target.value*2)/2;render()}
$('week').onchange=()=>{choose(fixtures.find(g=>g.week===+$('week').value));$('schedulePanel').open=true}
for(const [id,delta] of [['prev',-1],['next',1]])$(id).onclick=()=>{$('week').selectedIndex+=delta;$('week').onchange()}
$('flip').onclick=()=>{const a=$('away').value;$('away').value=$('home').value;$('home').value=a;$('create').click()}
$('create').onclick=()=>{
 if($('away').value===$('home').value){$('status').textContent='Select two different teams.';return}
 choose(custom($('away').value,$('home').value))
}
if(['5','10','20'].includes(Q.get('period')))$('sample').value=Q.get('period')
setProp(prop,Q.get('line'))
const tm=teams.includes(Q.get('team'))?Q.get('team'):'BUF'
choose(fixtures.find(g=>g.id===Q.get('game'))||findGame(tm,teams.includes(Q.get('vs'))&&tm!==Q.get('vs')?Q.get('vs'):null))

$('customToggle').onclick=()=>{
 $('customPanel').hidden=!$('customPanel').hidden
 $('customToggle').textContent=$('customPanel').hidden?'Custom matchup':'Close'
}
