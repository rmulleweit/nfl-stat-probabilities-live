// Only the phone search screen needs the small directory. Player deep links
// and all analysis screens still use the complete, consistent model snapshot.
;(()=>{
 const source=new URL(document.currentScript.dataset.source,location.href)
 const small=matchMedia('(max-width: 850px)').matches && !new URLSearchParams(location.search).get('id')
 const status=document.getElementById('seasonInfo')
 status.textContent=small?'Loading players…':'Loading projections…'
 function load(url){
  return new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.referrerPolicy='no-referrer'
   script.onload=resolve
   script.onerror=reject
   script.src=url
   document.body.append(script)
  })
 }
 const scripts=['weather.js','charts.js','site.js','defense.js','app.js','mobile.js']
 for(const name of scripts){
  const link=document.createElement('link')
  link.rel='preload';link.as='script';link.href=name;link.referrerPolicy='no-referrer'
  document.head.append(link)
 }
 async function start(){
  if(small)await load(new URL('directory.js',source)).catch(()=>load(source))
  else await load(source)
  for(const name of scripts)await load(name)
 }
 start().catch(()=>{
  status.textContent='Could not load the dashboard. '
  const retry=document.createElement('button')
  retry.textContent='Try again';retry.onclick=()=>location.reload();status.append(retry)
 })
})()
