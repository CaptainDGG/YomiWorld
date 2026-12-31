// The fragment is provided to the recipient separately and never sent to the server.
;(async()=>{
 const panel=document.getElementById('opening')
 const token=location.hash.slice(1)
 const message=(text,retry=false)=>{
  const card=document.createElement('div'),title=document.createElement('h1'),note=document.createElement('p')
  card.style.cssText='position:relative;text-align:center;color:#173e52;padding:24px'
  title.textContent='Yomi’s World'
  title.style.cssText='font:400 clamp(38px,7vw,80px)/1.7 Brush,cursive;margin:0'
  note.textContent=text
  note.style.cssText='font:400 16px/1.8 YomiHan,sans-serif;margin:12px auto'
  card.append(title,note)
  if(retry){
   const button=document.createElement('button')
   button.textContent='重新打开'
   button.style.cssText='margin-top:18px;border-radius:30px;background:#173e52;color:white;padding:12px 24px'
   button.onclick=()=>location.reload()
   card.append(button)
  }
  panel.replaceChildren(card)
 }
 const incomplete='请使用收到的完整链接打开，记得保留 # 和后面的内容。'
 addEventListener('hashchange',()=>{if(location.hash.slice(1)!==token)location.reload()})
 if(!/^[\w-]{43}$/.test(token))return message(incomplete)
 if(!crypto.subtle||!window.DecompressionStream)return message('请用新版 Chrome、Edge 或 Safari 打开完整链接。')
 panel.querySelector('.loader').disabled=true
 panel.querySelector('.loader span').textContent='…'
 const raw=Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')+'='),x=>x.charCodeAt(0))
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 async function get(file){
  const r=await fetch('./'+file,{credentials:'omit',referrerPolicy:'no-referrer'})
  if(!r.ok)throw new Error('Resource unavailable')
  const bytes=new Uint8Array(await r.arrayBuffer())
  return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},key,bytes.subarray(12))
 }
 let edition
 try{
  const content=await get('content.bin')
  const stream=new Blob([content]).stream().pipeThrough(new DecompressionStream('gzip'))
  edition=await new Response(stream).json()
 }catch(e){
  return message(e.name==='OperationError'?incomplete:'页面暂时没有加载完成，请检查网络后重试。',true)
 }
 const cache=new Map()
 function picture(id){
  if(!cache.has(id))cache.set(id,get('media/'+id+'.bin').then(data=>URL.createObjectURL(new Blob([data],{type:edition.types[id]}))).catch(e=>{cache.delete(id);throw e}))
  return cache.get(id)
 }
 function watchImages(root){
  root.addEventListener('load',async ev=>{
   const img=ev.target
   if(!(img instanceof HTMLImageElement))return
   const src=img.getAttribute('src'),m=src?.match(/#yw-(\d+)$/)
   if(!m||!edition.types[+m[1]])return
   for(let attempt=0;attempt<3;attempt++){
    try{
     const url=await picture(+m[1])
     if(img.getAttribute('src')===src)img.src=url
     return
    }catch{
     if(img.getAttribute('src')!==src)return
     await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)))
    }
   }
   if(img.getAttribute('src')===src){img.removeAttribute('src');img.alt='图片暂时未加载，请刷新再试'}
  },true)
 }
 watchImages(document)
 edition.watchImages=watchImages
 // Audio is only requested after unlocking the visitor edition. Retry transient failures.
 const recordings=new Map()
 edition.soundtrack=index=>{
  if(!recordings.has(index))recordings.set(index,get('record-'+index+'.bin')
   .then(bytes=>URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'})))
   .catch(err=>{recordings.delete(index);throw err}))
  return recordings.get(index)
 }
 window.YomiEdition=edition
 const script=document.createElement('script')
 script.src='./world.js?v=vinyl1'
 script.onerror=()=>message('页面暂时没有加载完成，请检查网络后重试。',true)
 script.onload=()=>{panel.querySelector('.loader').disabled=panel.classList.contains('done')}
 document.body.append(script)
})()
