'use strict'
const Weather=(()=>{
 const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const icons={
 cloud:'M6 19a4 4 0 1 1 .5-8 6 6 0 0 1 11.7-1A4.5 4.5 0 1 1 18 19Z',
 wind:'M2 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',
 snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3',
 rain:'M12 2C9 7 5 11 5 15a7 7 0 1 0 14 0C19 11 15 7 12 2Z',
 indoor:'M2 11 12 3l10 8M5 10v10h14V10M9 20v-6h6v6'
 }
 function icon(k){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'}
 function weather(g){
  const f=g?.conditions
  if(!g||g.custom)return {title:g?'Hypothetical matchup':'No upcoming game',detail:'No forecast applied',kind:'cloud'}
  if(['closed','dome'].includes(g.roof))return {title:'Indoors',detail:'Protected from outdoor conditions',kind:'indoor'}
  if(g.score)return {title:g.temp!=null?Math.round(g.temp)+'°F':'No temperature reported',detail:g.wind!=null?'Wind '+g.wind+' mph':'Wind unavailable',kind:'cloud'}
  if(!f)return {title:g.roof?'Forecast unavailable':'Roof unconfirmed',detail:'No weather adjustment',kind:'cloud'}
  const tags=[]
  if(f.wind>=15)tags.push('High wind')
  if(f.temp<=35)tags.push('Cold')
  if(f.snow>0)tags.push('Snow')
  else if(f.precip>0)tags.push('Precipitation')
  return {title:Math.round(f.temp)+'°F',detail:'Wind '+f.wind.toFixed(1)+' mph',kind:f.snow>0?'snow':f.precip>0?'rain':f.wind>=15?'wind':'cloud',tags}
 }
 function description(g){
  if(!g||g.weather==='unknown')return 'Weather unavailable'
  return g.weatherInputs?.length?g.weatherInputs.join(' + '):'Normal outdoors'
 }
 function strip(g,stat,player,small=false,focus=null,line=null){
  const w=weather(g),f=g?.conditions,old=!offlineDemo&&g?.kickoff && Date.now()/1000>=g.kickoff
  const forecast=g?.kickoff&&g.weather!=='unknown'
  let notes=''
  if(forecast){
   if(player){
    const s=player.stats[stat],side=g.home===player.team?'home':'away'
    const neutral=scenarioFor(s,side,side==='home'?g.away:g.home,g.week)
    const delta=+(s.proj-neutral.proj).toFixed(isTD(stat)?2:1)
    notes=delta?'Projection '+(delta>0?'+':'')+delta+' '+(isTD(stat)?'TDs':stat.includes('yards')?'yards':statLabel(stat))+' vs. neutral weather':'No change to projection'
   }else notes=description(g)+' · Weather included'
  }
  const tokens=[icon(w.kind)+'<strong>'+w.title+'</strong>',escape(w.detail)]
  if(f?.precip>0)tokens.push(icon('rain')+'Precip '+f.precip.toFixed(2)+' in')
  if(f?.snow>0)tokens.push(icon('snow')+'Snow '+f.snow.toFixed(2)+' in')
  
  if(w.tags?.length)tokens.push('<mark>'+w.tags.join(' · ')+'</mark>')
  const query=new URLSearchParams({game:g?.id||'',prop:stat,player:focus||''})
  if(line!=null)query.set('line',line)
  const href=g?.id?'GameWeather.html?'+query:'Weather.html'
  const when=g?.score?'Game conditions':g?.custom?'Scenario':'Game weather'
  const stamp=f?f.source+' · '+D.stamp:g?.score?'nflverse · '+D.stamp:D.stamp
  return '<div class="wx '+(small?'compact':'')+'"><div class="wxline"><a href="'+href+'">'+when+' ↗</a>'+tokens.map(x=>'<span>'+x+'</span>').join('')+'</div><div class="wxnote">'+(old?'<mark>Kickoff passed · refresh data</mark> ':'')+escape(notes||(!small&&g?.score?'nflverse':''))+'</div></div>'
 }
 if(offlineDemo){
  const el=document.createElement('div')
  el.className='savedDate'
  el.textContent='Saved snapshot · '+D.stamp+' · Player stats through Week '+D.week
  document.querySelector('header').after(el)
 }else if(Date.now()/1000-D.updated>21600){
  document.querySelector('header').insertAdjacentHTML('afterend','<div class="stale">Snapshot from '+escape(D.stamp)+'. Run Refresh.command for updated forecasts.</div>')
 }
 const pending=Object.values(D.schedule).filter(g=>g.score&&!Object.keys(g.box).length)
 function lag(team){
  const missing=pending.find(g=>g.home===team||g.away===team)
  return missing?'Week '+missing.week+' player stats pending.':''
 }
 return {weather,strip,escape,icon,lag,description}
})()
