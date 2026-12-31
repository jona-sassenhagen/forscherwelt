const $=s=>document.querySelector(s)
const main=$('main'), dialog=$('dialog'), audio=$('audio')
const countries=new Intl.DisplayNames('de',{type:'region'})
const country=p=>countries.of(p.c)
const flag=c=>String.fromCodePoint(...[...c].map(l=>127397+l.charCodeAt(0)))
const year=p=>([10,48].includes(p.i)?'um ':'')+(p.y<0?-p.y+' v. Chr.':p.y)
const portrait=p=>`<img src="media/${p.i}.jpg" alt="">`
let sort='',dir=1
const keys={name:'Name',c:'Land',y:'Geburt'}
const value=p=>sort==='c'?country(p):p[sort]
function table(){
 const list=[...people]
 if(sort)list.sort((a,b)=>dir*(sort==='y'?a.y-b.y:value(a).localeCompare(value(b),'de')))
 main.innerHTML=`<table aria-label="Alle Forschenden"><thead><tr>${Object.entries(keys).map(([k,label])=>
 `<th aria-sort="${sort!==k?'none':dir===1?'ascending':'descending'}"><button data-sort="${k}">${label} ${sort!==k?'↕':dir===1?'↑':'↓'}</button></th>`).join('')}</tr></thead>
 <tbody>${list.map(p=>`<tr data-id="${p.i}"><td><button class="row">${portrait(p)}<span><strong>${p.name}</strong><small>${p.title}</small></span></button></td><td><span class="flag">${flag(p.c)}</span><span class="country">${country(p)}</span></td><td><span class="play">▶</span>${year(p)}</td></tr>`).join('')}</tbody></table>`
}
let shorten=true, focusYear=1870
function timeline(){
 const list=[...people].sort((a,b)=>a.y-b.y)
 // Continuous year numbering for distances: 1 BC is immediately before AD 1.
 const years=list.map(p=>p.y<0?p.y+1:p.y)
 const start=years[0], end=years.at(-1), scale=16
 const gaps=[]
 years.forEach((y,i)=>{
  if(shorten && y-years[i-1]>100)gaps.push([years[i-1],y])
 })
 function position(y){
  let distance=y-start
  for(const [a,b] of gaps){
   distance-=Math.max(0,Math.min(y,b)-a)*(1-18/(b-a))
  }
  return Math.round(distance*scale)
 }
 const extent=position(end)
 const lanes=Array(6).fill(-Infinity)
 const dots=list.map((p,i)=>{
  const x=position(years[i])
  const lane=lanes.findIndex(prev=>x-prev>=94)
  lanes[lane]=x
  const side=lane%2?'below':'above'
  const surname=p.i===48?'Ibn al-Haitham':p.name.split(' ').pop()
  return `<i class="stem ${side}" style="left:${x}px;height:${22+Math.floor(lane/2)*92}px"></i><button data-id="${p.i}" class="event ${side}" style="left:${x}px;--level:${Math.floor(lane/2)}" title="${p.name} · ${year(p)}" aria-label="${p.name}, ${year(p)}">${portrait(p)}<span>${surname}</span><b>${year(p)}</b></button>`
 }).join('')
 let ticks=''
 for(let y=-280;y<=end;y+=10){
  const n=y<0?y+1:y||1
  if(gaps.some(([a,b])=>n>a-3&&n<b+3))continue
  ticks+=`<span class="tick" style="left:${position(n)}px">${y<0?-y+' v. Chr.':n}</span>`
 }
 const breaks=gaps.map(([a,b])=>`<span class="timegap" style="left:${position(a)+34}px">⌁ &nbsp; ${b-a} Jahre &nbsp; ⌁</span>`).join('')
 main.innerHTML=`<div class="timehead"><h2>Wann wurden sie geboren?</h2>
 <label><input id="shorten" type="checkbox" ${shorten?'checked':''}> Lange Lücken kürzen</label></div>
 <div class="travel"><button id="earlier" aria-label="Vorheriger Geburtsjahrgang">‹</button>
 <div class="overview">${years.map(y=>`<i style="left:${100*position(y)/extent}%"></i>`).join('')}
 <input id="scrub" aria-label="Durch die Zeit reisen" type="range" min="0" max="${extent}" step="1"></div>
 <button id="later" aria-label="Nächster Geburtsjahrgang">›</button></div>
 <div class="timewindow" tabindex="0" role="region" aria-label="Zeitstrahl nach Geburtsjahr">
 <div class="track" style="width:${extent}px">${ticks}${breaks}${dots}</div></div>
 <p class="hint">Wische zur Seite oder schiebe den gelben Punkt. Die Pfeile bringen dich zum nächsten oder vorherigen Geburtsjahr. ${shorten?'Gewellte Linien zeigen gekürzte Abstände von mehr als 100 Jahren.':'Gleich lange Strecken bedeuten gleich viele Jahre.'}</p>`
 const view=$('.timewindow'), scrub=$('#scrub')
 const jump=y=>{view.scrollLeft=position(y)}
 function updatePosition(){
  const x=Math.min(extent,Math.max(0,view.scrollLeft))
  scrub.value=x
  // Invert the scale even when the centre is inside a shortened interval.
  let lo=start,hi=end
  while(lo<hi){
   const mid=Math.floor((lo+hi)/2)
   if(position(mid)<x)lo=mid+1
   else hi=mid
  }
  focusYear=lo
  scrub.setAttribute('aria-valuetext',lo<=0?(1-lo)+' vor Christus':String(lo))
  $('#earlier').disabled=x<=1
  $('#later').disabled=x>=extent-1
 }
 view.onscroll=updatePosition
 scrub.oninput=()=>{view.scrollLeft=Number(scrub.value)}
 $('#earlier').onclick=()=>jump(years.findLast(y=>position(y)<view.scrollLeft-1)??start)
 $('#later').onclick=()=>jump(years.find(y=>position(y)>view.scrollLeft+1)??end)
 $('#shorten').onchange=e=>{
  shorten=e.target.checked
  timeline()
  $('#shorten').focus({preventScroll:true})
 }
 jump(focusYear)
 updatePosition()
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 destroyMap?.()
 document.querySelectorAll('nav button').forEach(n=>n.setAttribute('aria-pressed',n===b))
 ;[table,mapView,timeline][b.dataset.view]()
})
main.onclick=e=>{
 const d=e.target.closest('[data-sort],[data-id]')?.dataset
 if(!d)return
 if(d.sort){
 dir=sort===d.sort?-dir:1
 sort=d.sort
 table()
 $(`[data-sort="${sort}"]`).focus({preventScroll:true})
 }else openStory(people[d.id-1])
}
const nameAudio=new Audio()
function openStory(p){
 nameAudio.pause()
 const recording=pronunciations[p.i]
 const [term,article=term,section]=discoveries[p.i-1]
 const wiki='https://de.wikipedia.org/wiki/'+encodeURIComponent(article.replaceAll(' ','_'))+(section?'#'+encodeURIComponent(section):'')
 $('article').innerHTML=`${portrait(p)}<h2 id="person">${p.name}</h2>
 ${recording?`<button class="sayname">🔊 ${recording.label||'Namen hören'}</button>`:''}
 <small>${flag(p.c)} ${places[p.i-1][0]}, ${country(p)} · geboren ${year(p)}${[10,48].includes(p.i)?' · Fantasiebild':''}</small>
 <h2>${p.title}</h2>
 <div class="strip" data-scene="${p.i}" aria-hidden="true">${p.icons.split(' ').map((icon,i)=>`<span style="--n:${i}">${icon}</span>`).join('')}</div>
 <a class="discovery" href="${wiki}" target="_blank" rel="noopener noreferrer" aria-label="${term} auf Wikipedia lesen (neuer Tab)">${term} <span aria-hidden="true">↗</span></a>
 <p>${p.story}</p>`
 dialog.showModal()
 dialog.scrollTop=0
 audio.src=(recording?.cut?'media/names/':'media/')+p.i+'.mp3'
 if(recording) $('.sayname').onclick=()=>{
  audio.pause()
  nameAudio.src='media/names/'+p.i+'-name.mp3'
  nameAudio.play().catch(()=>{})
 }
 play()
}
$('article').addEventListener('click',e=>{
 if(e.target.closest('.discovery')){audio.pause();nameAudio.pause()}
})
function play(){
 nameAudio.pause()
 audio.play().catch(()=>{if(dialog.open)$('#listen').textContent='▶ Anhören'})
}
function update(){ $('#listen').textContent=audio.ended?'↻ Noch mal hören':audio.paused?'▶ Weiterhören':'Ⅱ Pause' }
audio.onplay=audio.onpause=audio.onended=update
$('#listen').onclick=()=>audio.paused?play():audio.pause()
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{if(!dialog.open){audio.pause();nameAudio.pause()}}
dialog.onclick=e=>{
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){
  if(e.target===dialog)dialog.close()
 }
}
$('#random').onclick=()=>openStory(people[Math.floor(Math.random()*people.length)])
function soundCredit(p){
 const item=pronunciations[p.i]
 if(!item)return ''
 const source=item.page
 return ` · <a href="${source}">Aussprache</a> von ${item.author} (<a href="${item.license}">${item.license.includes('zero')?'CC0':(item.license.includes('by-sa')?'CC BY-SA ':'CC BY ')+item.license.split('/').at(-2)}</a>)`
}
$('ol').innerHTML=people.map(p=>`<li><a href="${p.url}">${p.name}</a> · <a href="https://en.wikipedia.org/wiki/File:${p.img}">Bildquelle</a>${soundCredit(p)}</li>`).join('')
$('nav button[data-view="1"]').click()
