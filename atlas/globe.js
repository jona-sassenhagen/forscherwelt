let destroyMap, lastView
function mapView(){
 main.innerHTML=`<div class="mapbar"><h2>Geburtsorte</h2>
 <button id="europe">Europa</button><button id="world">🌍 Welt</button></div>
 <div id="atlas" tabindex="0" role="region" aria-label="Globus mit Geburtsorten. Drehen mit den Pfeiltasten, zoomen mit Plus und Minus.">
 <canvas aria-hidden="true"></canvas><div id="faces"></div>
 <div class="magnify"><button aria-label="Näher heran">+</button><button aria-label="Weiter weg">−</button></div></div>
 <div class="mapbar"><button id="back" aria-label="Zurück">‹</button>
 <button id="fly">✈ Zum nächsten Ort</button><button id="next" aria-label="Weiter">›</button></div>
 <p class="hint">Dreh die Erde mit dem Finger. Tippe auf eine Zahl, um näher zu fliegen. Ein Gesicht erzählt dir seine Geschichte.</p>
 <div class="destinations">${people.map((p,n)=>`<button data-fly="${n}">${portrait(p)}<span>${p.name}<small>${places[n][0]}</small></span></button>`).join('')}</div>`
 const box=$('#atlas'), canvas=$('#atlas canvas'), ctx=canvas.getContext('2d')
 const projection=geo.geoOrthographic().precision(.6)
 const path=geo.geoPath(projection,ctx), grid=geo.geoGraticule10()
 const palette=['#8bd29f','#dce49f','#96dfbf','#b0d992','#e7d594','#73c796','#c1e19a']
 const points=places.map(([,lat,lon])=>[lon,lat])
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
 let {center,zoom,index}=lastView||{center:[13,36],zoom:1,index:-1}
 let w,h,r,frame,finish,expanded=false
 const clamp=z=>Math.max(1,Math.min(90,z))
 const pins=new Map()
 // Reduce vertex count while moving. Resting frames use the full outlines.
 const preview=land.features.map(f=>{
  const ring=coords=>coords.length<15?coords:coords.filter((_,i)=>i%5===0||i===coords.length-1)
  const poly=coords=>coords.map(ring)
  const g=f.geometry
  const coordinates=g.type==='Polygon'?poly(g.coordinates):g.coordinates.map(poly)
  return {...f,geometry:{type:g.type,coordinates}}
 })
 function draw(moving=false){
  const radius=r*zoom
  projection.translate([w/2,h/2]).scale(radius).rotate([-center[0],-center[1]]).clipExtent([[0,0],[w,h]])
  ctx.clearRect(0,0,w,h)
  ctx.save()
  ctx.beginPath()
  ctx.arc(w/2,h/2,radius,0,Math.PI*2)
  ctx.shadowColor='#69d9ff'
  ctx.shadowBlur=zoom<2?22:0
  ctx.fillStyle='#459cde'
  ctx.fill()
  ctx.shadowBlur=0
  ctx.clip()
  ctx.lineWidth=.8
  ctx.strokeStyle='#e3faff55'
  ctx.beginPath()
  path(grid)
  ctx.stroke()
  ctx.strokeStyle='#f8ffe5'
  ctx.lineWidth=zoom>3?1.15:.55
  for(const f of moving&&zoom<4?preview:land.features){
   const [,south,,north]=f.bbox
   if(zoom>2 && (south>center[1]+100/zoom||north<center[1]-100/zoom) && h<=w)continue
   ctx.beginPath()
   path(f)
   ctx.fillStyle=palette[f.properties.color-1]||'#b7db9a'
   ctx.fill()
   ctx.stroke()
  }
  const shade=ctx.createRadialGradient(w/2-radius*.35,h/2-radius*.4,0,w/2,h/2,radius)
  shade.addColorStop(0,'#ffffed44')
  shade.addColorStop(.64,'#09295200')
  shade.addColorStop(.97,'#091f5577')
  shade.addColorStop(1,'#b1faff99')
  ctx.fillStyle=shade
  ctx.fillRect(0,0,w,h)
  ctx.restore()
  renderPins()
 }
 function renderPins(){
  const groups=[]
  points.forEach((point,i)=>{
   if(geo.geoDistance(center,point)>=Math.PI/2)return
   const [x,y]=projection(point)
   if(x<22||x>w-22||y<22||y>h-22)return
   let group={x,y,ids:[i]}
   // Merge overlapping groups at their weighted screen centre.
   for(let j=0;j<groups.length;){
    const other=groups[j]
    if(Math.hypot(group.x-other.x,group.y-other.y)>65){j++;continue}
    const ids=group.ids.concat(other.ids)
    const t=other.ids.length/ids.length
    group={x:group.x+(other.x-group.x)*t,y:group.y+(other.y-group.y)*t,ids}
    groups.splice(j,1)
    j=0
   }
   groups.push(group)
  })
  const live=new Set()
  function pin(ids,x,y){
   const key=ids.join('-')
   live.add(key)
   let b=pins.get(key)
   if(!b){
    b=document.createElement('button')
    const p=people[ids[0]]
    b.className=ids.length>1?'face bunch':'face'
    b.title=ids.length>1?ids.length+' Forschende · Näher ansehen':p.name+' · '+places[ids[0]][0]
    b.setAttribute('aria-label',b.title)
    b.innerHTML=portrait(p)+(ids.length>1?'<b>'+ids.length+'</b>':'')
    b.onclick=()=>{
     if(ids.length===1)return openStory(p)
     const [lon]=points[ids[0]]
     const avg=ids.reduce((a,i)=>[a[0]+((points[i][0]-lon+540)%360-180)/ids.length,a[1]+points[i][1]/ids.length],[lon,0])
     visit(avg,Math.max(zoom*2.7,6),true)
    }
    pins.set(key,b)
    $('#faces').append(b)
   }
   b.style.left=x+'px'
   b.style.top=y+'px'
   b.classList.toggle('chosen',ids.length===1&&ids[0]===index)
  }
  for(const {ids,x,y} of groups){
   if(expanded&&ids.length>1&&Math.hypot(x-w/2,y-h/2)<65 && (zoom>=89||ids.every(i=>geo.geoDistance(points[i],points[ids[0]])<1e-6))){
    ids.forEach((i,k)=>{
     const angle=k*2*Math.PI/ids.length-Math.PI/2
     const dx=x+51*Math.cos(angle),dy=y+51*Math.sin(angle)
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dx,dy)
     ctx.strokeStyle='#24478d';ctx.lineWidth=2;ctx.stroke()
     pin([i],dx,dy)
    })
   }else pin(ids,x,y)
  }
  for(const [key,b] of pins)if(!live.has(key)){b.remove();pins.delete(key)}
 }
 function stop(){
  cancelAnimationFrame(frame)
  clearTimeout(finish)
  expanded=false
 }
 function visit(target,z,spread=false){
  stop()
  const route=geo.geoInterpolate(center,target)
  const from=zoom,to=clamp(z),start=performance.now()
  const dip=Math.min(from,to,Math.max(1,2/(route.distance+.001)))
  function step(now){
   const t=motion?Math.min(1,Math.max(0,(now-start)/(500+route.distance*300))):1
   const u=t*t*(3-2*t)
   center=route(u)
   zoom=Math.exp((1-u)*Math.log(from)+u*Math.log(to)-4*u*(1-u)*Math.log(Math.min(from,to)/dip))
   if(t===1){zoom=to;center=target;expanded=spread}
   draw(t<1)
   if(t<1)frame=requestAnimationFrame(step)
  }
  frame=requestAnimationFrame(step)
 }
 function fly(n){
  index=(n+people.length)%people.length
  $('#fly').textContent='✈ '+places[index][0]
  visit(points[index],90,true)
 }
 $('#europe').onclick=()=>visit([10,50],6)
 $('#world').onclick=()=>visit([13,36],1)
 $('#back').onclick=()=>fly(index<0?49:index-1)
 $('#fly').onclick=$('#next').onclick=()=>fly(index+1)
 document.querySelectorAll('[data-fly]').forEach(b=>b.onclick=()=>fly(Number(b.dataset.fly)))
 document.querySelectorAll('.magnify button').forEach((b,i)=>b.onclick=()=>visit(center,zoom*(i ? .5 : 2),true))
 function rotate(dx,dy){
  const k=57.296/(zoom*r)
  center=[center[0]-dx*k/Math.max(.25,Math.cos(center[1]*Math.PI/180)),Math.max(-90,Math.min(90,center[1]+dy*k))]
 }
 function schedule(){
  stop()
  frame=requestAnimationFrame(()=>draw(true))
  finish=setTimeout(()=>draw(),135)
 }
 const fingers=new Map()
 let dragged=false
 function distance(){
  const [a,b]=[...fingers.values()]
  return Math.hypot(a.x-b.x,a.y-b.y)||1
 }
 box.ondragstart=()=>false
 box.onpointerdown=e=>{
  if(e.target.closest('.magnify')||e.button!==0)return
  if(!fingers.size)dragged=false
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 box.onpointermove=e=>{
  const prev=fingers.get(e.pointerId)
  if(!prev)return
  const dx=e.clientX-prev.x,dy=e.clientY-prev.y
  if(!dragged&&Math.hypot(dx,dy)<4)return
  dragged=true
  box.setPointerCapture(e.pointerId)
  const old=fingers.size===2?distance():0
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(old)zoom=clamp(zoom*distance()/old)
  else rotate(dx,dy)
  schedule()
 }
 box.onpointerup=box.onpointercancel=e=>fingers.delete(e.pointerId)
 box.onpointerleave=e=>{
  if(!box.hasPointerCapture(e.pointerId))fingers.delete(e.pointerId)
 }
 box.addEventListener('click',e=>{
  if(dragged&&e.detail&&!e.target.closest('.magnify'))e.stopPropagation()
 },true)
 box.onwheel=e=>{
  e.preventDefault()
  const rect=box.getBoundingClientRect()
  const x=e.clientX-rect.left-w/2,y=e.clientY-rect.top-h/2
  const before=zoom
  zoom=clamp(zoom*Math.exp(-e.deltaY*.0025))
  if(Math.hypot(x,y)<r*before){
   rotate(x*(1-zoom/before),y*(1-zoom/before))
  }
  schedule()
 }
 box.onkeydown=e=>{
  const dir={ArrowUp:[0,50],ArrowDown:[0,-50],ArrowLeft:[50,0],ArrowRight:[-50,0]}[e.key]
  if(dir)rotate(...dir)
  else if(['+','=','-'].includes(e.key))zoom=clamp(zoom*(e.key==='-' ? .65 : 1.55))
  else return
  e.preventDefault()
  schedule()
 }
 const resize=new ResizeObserver(()=>{
  w=box.clientWidth;h=box.clientHeight;r=Math.min(w,h)*.43
  const ratio=Math.min(2,devicePixelRatio)
  canvas.width=w*ratio;canvas.height=h*ratio
  ctx.setTransform(ratio,0,0,ratio,0,0)
  draw()
 })
 resize.observe(box)
 destroyMap=()=>{
  lastView={center,zoom,index}
  stop()
  resize.disconnect()
  destroyMap=null
 }
}
