'use strict'
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search),esc=Weather.escape
const game=Object.values(D.schedule).find(g=>g.id===Q.get('game'))||D.schedule[D.events[0]?.id]||Object.values(D.schedule).at(-1)
const event=D.events.find(e=>e.id===game.id),f=event?.conditions
const indoor=['dome','closed'].includes(game.roof),observed=D.observations[game.id],target=f||observed
const hasReadings=a=>a?.temp!=null&&a.wind!=null
const pct=v=>displayChance(v),delta=(a,b)=>{const d=+(a-b).toFixed(isTD(stat)?2:1);return (d>0?'+':'')+d}
const unit=(v,u,n=1)=>v==null?'—':Number(v).toFixed(n)+u
const entries=Object.entries(game.score?game.box:D.players).filter(([id,p])=>[game.home,game.away].includes(p.team)&&D.players[id])
const byId=Object.fromEntries(entries)
const player=id=>D.players[id]
const team=id=>byId[id].team
const label=id=>player(id).name+' · '+team(id)+' '+byId[id].pos
const lineData=(id,k)=>player(id).stats[k]
const sorted=entries.map(([id])=>id).sort((a,b)=>team(a).localeCompare(team(b))||player(a).name.localeCompare(player(b).name))
let id=sorted.includes(Q.get('player'))?Q.get('player'):sorted.filter(i=>team(i)===game.away&&lineData(i,'Passing yards')).sort((a,b)=>lineData(b,'Passing yards').proj-lineData(a,'Passing yards').proj)[0]||sorted[0]
let stat=Q.get('prop')
function table(headers,rows){
 return '<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
function forecast(){
 $('players').href='fourth-and-forecast.html'
 if(!offlineDemo&&event&&Date.now()/1000>=event.kickoff)$('venue').insertAdjacentHTML('beforebegin','<div class="stale">Kickoff has passed. Run Refresh.command to update this snapshot.</div>')
 $('date').textContent=D.year+' · Week '+game.week
 $('title').textContent=D.teams[game.away]+' at '+D.teams[game.home]
 $('venue').textContent=[game.venue,event?.date||game.day+' · '+(game.time?game.time+' ET':'Time TBD'),game.score?'Final':''].filter(Boolean).join('  /  ')
 $('match').href='Matchups.html?game='+encodeURIComponent(game.id)
 $('source').textContent='nflverse game records since 2021 · '+D.stamp+(offlineDemo?' · Forecasts as of snapshot.':' · Run Refresh.command to update forecasts.')
 if(!f?.hours?.length){
  const description=indoor?'Indoor game. Field conditions are protected from outside wind and precipitation.':game.score?'Recorded conditions only. No archived hourly forecast is available.':!game.roof?'The roof status is unconfirmed. No outdoor forecast was used.':'Hourly forecast unavailable for this game. Refresh closer to kickoff.'
  $('hourly').innerHTML='<h3>'+(indoor?'Indoors':game.score?'Game conditions':'Hourly outlook')+'</h3><p>'+description+'</p>'+(!indoor&&hasReadings(target)?unit(target.temp,'°F')+' · '+unit(target.wind,' mph'):'')
  return
 }
 const dry=f.hours.every(h=>h.precip===0&&h.snow===0)
 const hours=f.hours.map(h=>{
  const hour=Number(h.time.slice(11,13)),active=h.time.slice(11,13)===game.time.slice(0,2)
  return '<div class="hour '+(active?'kick':'')+'"><span>'+(hour%12)+(hour<12?' AM':' PM')+(active?' · Kickoff hour':'')+'</span><strong>'+unit(h.temp,'°F',0)+'</strong><div>Wind '+unit(h.wind,' mph')+'</div>'+(dry?'':'<div>Precip '+unit(h.precip,' in',2)+'</div><div>Snow '+unit(h.snow,' in',2)+'</div>')+'</div>'
 }).join('')
 $('hourly').innerHTML='<div class=row><h3>Hourly forecast · ET</h3><span>'+esc(f.source)+' · '+esc(D.stamp)+'</span></div><div class=hours>'+hours+'</div><p>'+(dry?'No precipitation expected during these hours.':'Precipitation includes the water equivalent of snow.')+' The model uses kickoff temperature and wind plus the first four hours of rain or snow.</p>'
}
function values(i){
 const s=lineData(i,stat),home=team(i)===game.home
 const neutral=scenarioFor(s,home?'home':'away',home?game.away:game.home,game.week)
 const next=D.games[team(i)]?.id===game.id
 const applied=indoor||!!f
 return {neutral,adjusted:next?s:(s.scheduled?.[game.id]||neutral),applied}
}
function effects(limit){
 const {neutral,adjusted,applied}=values(id)
 $('effectTitle').textContent=player(id).name+' · '+statLabel(stat)
 $('availability').textContent=game.score?'':Weather.lag(team(id))||(player(id).missed?'Last recorded in Week '+player(id).missed+'. Check player availability.':'')
 if(game.score){
  const [proj,actual]=byId[id].stats[stat]
  $('impact').innerHTML=table([isTD(stat)?'Expected TDs':'Reconstructed median','Actual'],[[proj,actual]])
  $('explain').textContent='The historical projection uses earlier games and eligible adjustments. No pregame weather adjustment was saved.'
  return
 }
 const base=neutral.chance[limit*2],now=adjusted.chance[limit*2]
 $('impact').innerHTML=table(['Conditions','Projection',limit+'+ chance'],[['Neutral outdoors',neutral.proj,pct(base)],['Game projection',adjusted.proj,pct(now)],['Change',delta(adjusted.proj,neutral.proj),delta(now,base)+' pp']])
 const reason=!applied?'Weather unavailable. The model uses neutral outdoor conditions.':indoor?'Indoor conditions apply. The roof shields the field from outdoor weather.':Weather.description(event)+' · The model checks temperatures at or below 35°F, winds of at least 15 mph, and four-hour rain or snow totals.'
 $('explain').textContent=reason+' Venue and any defense adjustment stay fixed. Chance changes are in percentage points (pp).'
}
function historyView(limit){
 const all=lineData(id,stat).history.filter(r=>r[0]<D.year||r[1]<game.week)
 const band=$('band').value,wet=['wet','snow'].includes(band)
 const matching=all.filter(r=>{
  const a=D.observations[r[4]]
  if(!a)return false
  if(indoor)return ['closed','dome'].includes(a.roof)
  if(!['open','outdoors'].includes(a.roof))return false
  if(wet)return (band==='snow'?a.snow_in:a.precip_in)>=.1
  return hasReadings(target)&&hasReadings(a)&&Math.abs(a.temp-target.temp)<=+band&&Math.abs(a.wind-target.wind)<=Math.ceil(+band/2)
 })
 const m=record(matching,limit),base=record(all,limit)
 $('band').hidden=indoor
 $('logTitle').textContent=player(id).name+' · '+matching.length+' matching games'
 $('criteria').textContent=(indoor?'Dome or closed roof.':wet?'Outdoor games with at least 0.1 in of '+(band==='snow'?'snow':'precipitation')+' in the first four hours, from the 2021–25 Open-Meteo archive. Temperature and wind filters are off.':hasReadings(target)?'Outdoor games within '+band+'°F and '+Math.ceil(+band/2)+' mph of '+unit(target.temp,'°F')+' and '+unit(target.wind,' mph')+'. Precipitation is not used in this filter.':'Temperature or wind unavailable. Select wet or snow games to explore historical conditions.')+' Games missing the required observations are excluded.'
 $('sampleStats').innerHTML='<div class=scores><div>Matching avg<b>'+m.avg+'</b></div><div>All games avg<b>'+base.avg+'</b></div><div>'+limit+'+ hits<b>'+(matching.length?m.hits+'/'+matching.length:'—')+'</b></div></div>'
 $('tip').textContent=''
 if(matching.length){
  const recent=matching.slice(-10)
  gameChart($('graph'),recent,limit,scaleFor(recent,limit),$('tip'),true)
  $('tip').textContent=matching.length<5?'Small sample. These results are context only.':'Most recent '+recent.length+' matches · Select a bar for details'
 }else $('graph').innerHTML='<p>No comparable games with the required readings.</p>'
 $('historyRows').innerHTML=matching.length?table(['Game','Opponent','Temp','Wind','Precip','Snow',esc(stat),'Result'],matching.slice().reverse().map(([yr,w,o,v,key])=>{
  const a=D.observations[key]
  return [yr+' W'+w,esc(o),unit(a.temp,'°F',0),unit(a.wind,' mph'),unit(a.precip_in,' in',2),unit(a.snow_in,' in',2),v,v>=limit?'Hit':'Miss']
 })):''
}
function roster(limit){
 $('teamTitle').textContent='Both teams · '+statLabel(stat)+' · '+limit+'+'
 const rows=sorted.filter(i=>byId[i].stats[stat]&&lineData(i,stat)).map(i=>{
  const {neutral,adjusted}=values(i)
  const link='<button data-id="'+esc(i)+'">'+esc(label(i))+'</button>'
  if(game.score)return [link,...byId[i].stats[stat]]
  return [link,neutral.proj,adjusted.proj,delta(adjusted.proj,neutral.proj),pct(adjusted.chance[limit*2])]
 }).sort((a,b)=>b[1]-a[1])
 $('allPlayers').innerHTML=table(game.score?['Player','Reconstructed','Actual']:['Player','Neutral','Game','Change','Chance'],rows)
 for(const b of $('allPlayers').querySelectorAll('button')){
  b.setAttribute('aria-pressed',b.dataset.id===id)
  b.onclick=()=>{select(b.dataset.id,limit);$('player').scrollIntoView({block:'center'})}
 }
}
function render(){
 const limit=Math.min(+$('limit').max,Math.max(0,Math.round(+$('limit').value*2)/2))
 $('limit').value=limit
 $('players').href='fourth-and-forecast.html?'+new URLSearchParams({id,prop:stat,line:limit})
 $('match').href='Matchups.html?'+new URLSearchParams({game:game.id,player:id,prop:stat,line:limit})
 Site.sync({id,prop:stat,line:limit,game:game.id})
 const profile=$('weatherProfile')
 if(profile.dataset.player!==id){
  profile.dataset.player=id
  profile.replaceChildren(portrait(player(id)))
  profile.insertAdjacentHTML('beforeend',teamMark(team(id)))
  profile.append(Site.star(id))
 }
 effects(limit);historyView(limit);roster(limit)
}
function select(i,limit){
 id=i;$('player').value=i
 const props=Object.keys(byId[i].stats).filter(k=>lineData(i,k))
 if(!props.includes(stat)){stat=props[0];limit=null}
 $('stat').replaceChildren(...props.map(k=>new Option(k,k)))
 $('stat').value=stat
 $('limit').max=(lineData(id,stat).chance.length-1)/2
 $('limit').value=limit??(game.score?Math.max(1,Math.round(byId[id].stats[stat][0])):openingLine(values(id).adjusted))
 render()
}
forecast()
const profileBar=document.createElement('div')
profileBar.id='weatherProfile'
document.querySelector('.filters').prepend(profileBar)
if(!id){
 Site.sync({game:game.id})
 $('hourly').insertAdjacentHTML('afterend','<p>Player statistics pending from nflverse.</p>')
 for(const el of document.querySelectorAll('.filters,.duo,main>details'))el.hidden=true
}else{
 for(const i of sorted)$('player').add(new Option(label(i),i))
 select(id,Q.get('line'))
 $('player').onchange=e=>select(e.target.value,+$('limit').value)
 $('stat').onchange=e=>{stat=e.target.value;select(id)}
 $('band').onchange=$('limit').onchange=render
}
