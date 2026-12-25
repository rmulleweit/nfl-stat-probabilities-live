'use strict'
const Defense=(()=>{
 const {stats,teams}=D.defense
 const cache=new Map()
 const label=k=>k==='Anytime TD'?'Rush + rec TDs':k
 const format=(x,k)=>x.toFixed(isTD(k)?2:1)
 function league(stat,position='All',span=0){
  const key=[stat,position,span].join('|')
  if(cache.has(key))return cache.get(key)
  const index=stats.indexOf(stat)
  const ordered=Object.entries(teams).filter(([,games])=>games.length).map(([code,all])=>{
   const games=all.slice(-span)
   const values=games.map(g=>g.values[position][index])
   const sum=values.reduce((a,b)=>a+b,0)
   return {code,games,values,sum,avg:sum/games.length}
  }).sort((a,b)=>a.avg-b.avg||a.code.localeCompare(b.code))
  ordered.forEach((row,i)=>row.rank=i&&ordered[i-1].avg===row.avg?ordered[i-1].rank:i+1)
  const avg=ordered.reduce((a,b)=>a+b.sum,0)/ordered.reduce((a,b)=>a+b.games.length,0)
  const data={ordered,avg,byTeam:Object.fromEntries(ordered.map(x=>[x.code,x]))}
  cache.set(key,data)
  return data
 }
 function panel(el,team,stat,pos='All'){
  if(!el||el.dataset.context===[team,stat,pos].join('|'))return
  el.dataset.context=[team,stat,pos].join('|')
  if(!teams[team]?.length){el.textContent='No recorded defensive stats for this team.';return}
  el.innerHTML='<div class="row"><h3>'+teamMark(team)+Weather.escape(D.teams[team])+' defense</h3><div class="dFilters">'+
   '<select aria-label="Offensive position" class="dPos">'+['All','QB','RB','WR','TE'].map(v=>'<option value="'+v+'">'+(v==='All'?'All positions':'vs '+v)+'</option>').join('')+'</select>'+
   '<select aria-label="Defense sample" class="dSpan"><option value="0">Season</option><option value="5">Last 5</option><option value="10">Last 10</option></select></div></div>'+
   '<div class="dBody"><div class="dTable"></div><div class="dGraph"><div class="row"><strong></strong><button class="dAll">All defenses ↗</button></div><div class="dBars"></div><div class="dTip muted"></div></div></div>'+
   '<p class="muted">Regular season · Rank 1 allows the least per game. Passing yards are gross. Passing TDs and anytime TDs use opponent totals adjusted for schedule strength. Changing these filters does not change the forecast.</p>'
  const get=selector=>el.querySelector(selector)
  const position=get('.dPos'),span=get('.dSpan')
  position.value=pos
  let current=stat
  function draw(){
   const list=get('.dTable')
   const keys=stats.filter(k=>position.value==='All'||k==='Anytime TD'||(k.startsWith('Pass')||k==='Completions'?position.value==='QB':k.startsWith('Rush')||k==='Carries'?['QB','RB'].includes(position.value):position.value!=='QB'))
   if(!keys.includes(current))current=keys[0]
   const rows=keys.map(k=>{
    const data=league(k,position.value,+span.value),r=data.byTeam[team]
    return '<button aria-pressed="'+(k===current)+'"><span>'+label(k)+'</span><span>'+format(r.avg,k)+'</span><span>'+format(data.avg,k)+'</span><strong>#'+r.rank+'</strong></button>'
   })
   list.innerHTML='<div><span>Allowed / game</span><span>'+team+'</span><span>NFL</span><span>Rank</span></div>'+rows.join('')
   list.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{current=keys[i];draw();list.querySelectorAll('button')[i].focus({preventScroll:true})})
   const {byTeam,avg,ordered}=league(current,position.value,+span.value)
   const r=byTeam[team],games=r.games.map((g,i)=>[D.year,g.week,g.opponent,r.values[i]])
   get('.dGraph strong').textContent=label(current)+' allowed · '+games.length+' games'
   const chart=get('.dBars'),tip=get('.dTip')
   gameChart(chart,games,avg,scaleFor(games,avg),tip)
   const base='NFL average '+format(avg,current)
   tip.textContent='Dashed line · '+base+' · Select a game for details'
   chart.querySelectorAll('g').forEach((g,i)=>{
    const game=r.games[i]
    const detail='Week '+game.week+' vs '+game.opponent+' · '+r.values[i]+' allowed · '+base
    g.setAttribute('aria-label',detail)
    g.onfocus=g.onclick=g.onmouseenter=()=>{
     tip.textContent=detail+' · '
     const a=document.createElement('a')
     a.textContent='Game recap ↗'
     a.href='Matchups.html?'+new URLSearchParams({game:game.game,prop:current})
     tip.append(a)
    }
    const labels=g.querySelectorAll('text')
    labels[labels.length-1].textContent='W'+game.week
    labels[labels.length-2].textContent=game.opponent
   })
   get('.dAll').onclick=()=>{
    const content=document.getElementById('content')
    content.innerHTML='<h2>'+label(current)+' allowed</h2><p>'+position.selectedOptions[0].text+' · '+span.selectedOptions[0].text+' · Per game</p>'+ordered.map(x=>'<div class="rankLine '+(x.code===team?'highlight':'')+'"><span>#'+x.rank+'</span>'+teamMark(x.code)+'<span>'+Weather.escape(D.teams[x.code])+'</span><strong>'+format(x.avg,current)+'</strong></div>').join('')
    document.getElementById('modal').showModal()
    document.getElementById('modal').scrollTop=0
   }
  }
  position.onchange=span.onchange=draw
  draw()
 }
 function badge(team,stat,pos){
  const row=league(stat,pos).byTeam[team]
  if(!row)return ''
  return '<span class="dRank" title="'+label(stat)+' allowed per game vs '+pos+'">'+team+' defense vs '+pos+' · #'+row.rank+' · '+format(row.avg,stat)+'/game</span>'
 }
 return {league,panel,badge,format,label}
})()

