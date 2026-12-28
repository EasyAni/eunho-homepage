// Local processing only. Keep the original if the new file isn't smaller.
window.prepareMedia=(()=>{
 const limit=20*1024*1024
 const size=n=>n<1024?n+' B':n<1048576?Math.ceil(n/1024)+' KB':(n/1048576).toFixed(2)+' MB'
 function canvasFor(w,h,max){
  const scale=Math.min(1,max/Math.max(w,h))
  const c=document.createElement('canvas')
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  return c
 }
 function webp(c,quality){
  return new Promise((ok,no)=>c.toBlob(b=>b?.type==='image/webp'?ok(b):no(Error('WebP')),'image/webp',quality))
 }
 async function still(file,max){
  // Preserve animated PNG and WebP, including on devices without ImageDecoder.
  if(file.type==='image/webp'){
   const head=new DataView(await file.slice(0,21).arrayBuffer())
   if(head.getUint32(12)===0x56503858&&(head.getUint8(20)&2))return file
  }
  if(file.type==='image/png'){
   const bytes=new DataView(await file.arrayBuffer())
   for(let p=8;p+8<=bytes.byteLength;p+=12+bytes.getUint32(p)){
    if(bytes.getUint32(p+4)===0x6163544c)return file // acTL
    if(bytes.getUint32(p+4)===0x49444154)break // IDAT
   }
  }
  const img=await createImageBitmap(file)
  try{
   const c=canvasFor(img.width,img.height,max)
   const ctx=c.getContext('2d')
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(img,0,0,c.width,c.height)
   const quality=max===Infinity ? .90 : max===800 ? .80 : .83
   return await webp(c,quality)
  }finally{img.close()}
 }
 const le=(n,length)=>Uint8Array.from({length},(_,i)=>n>>>(8*i))
 function chunk(tag,...parts){
  const payload=new Blob(parts)
  return new Blob([tag,le(payload.size,4),payload,new Uint8Array(payload.size%2)])
 }
 // Each decoded GIF frame is fully composited. Store full replacement frames
 // so a transparent pixel can clear the previous frame.
 async function animation(file,progress){
  const decoder=new ImageDecoder({type:file.type,data:await file.arrayBuffer()})
  try{
   await decoder.tracks.ready
   const {frameCount,repetitionCount}=decoder.tracks.selectedTrack
   if(frameCount<2||frameCount>1500)return file
   const parts=[]
   let c,total=0
   for(let i=0;i<frameCount;i++){
    const {image}=await decoder.decode({frameIndex:i})
    const duration=Math.max(1,Math.round(image.duration/1000))
    try{
     c??=canvasFor(image.displayWidth,image.displayHeight,1280)
     const ctx=c.getContext('2d')
     ctx.clearRect(0,0,c.width,c.height)
     ctx.drawImage(image,0,0,c.width,c.height)
    }finally{image.close()}
    const encoded=await webp(c,.83)
    const bytes=new DataView(await encoded.arrayBuffer()),payload=[]
    for(let p=12;p+8<=bytes.byteLength;){
     const tag=bytes.getUint32(p),n=bytes.getUint32(p+4,true)
     const end=p+8+n+n%2
     if([0x414c5048,0x56503820,0x5650384c].includes(tag))payload.push(encoded.slice(p,end))
     p=end
    }
    if(!payload.length)throw Error('WebP frame')
    const frame=chunk('ANMF',new Uint8Array(6),le(c.width-1,3),le(c.height-1,3),le(duration,3),le(2,1),...payload)
    parts.push(frame);total+=frame.size
    if(total>=file.size)return file
    progress((i+1)/frameCount)
   }
   const header=chunk('VP8X',le(0x12,4),le(c.width-1,3),le(c.height-1,3))
   const loop=Number.isFinite(repetitionCount)?Math.min(65535,repetitionCount+1):0
   const result=chunk('RIFF','WEBP',header,chunk('ANIM',le(0,4),le(loop,2)),...parts)
   const check=new ImageDecoder({type:'image/webp',data:await result.arrayBuffer()})
   try{
    await check.tracks.ready
    if(check.tracks.selectedTrack.frameCount!==frameCount)return file
    ;(await check.decode({frameIndex:frameCount-1})).image.close()
   }finally{check.close()}
   return result.slice(0,result.size,'image/webp')
  }finally{decoder.close()}
 }
 async function movie(file,progress){
  if(!window.VideoEncoder)return file
  const {Input,Output,BlobSource,BufferTarget,MP4,Mp4OutputFormat,Conversion}=await import('./vendor/mediabunny/mediabunny.min.mjs')
  const input=new Input({source:new BlobSource(file),formats:[MP4]})
  try{
   const track=await input.getPrimaryVideoTrack()
   if(!track)return file
   const w=await track.getDisplayWidth(),h=await track.getDisplayHeight()
   const scale=Math.min(1,1280/Math.max(w,h))
   const even=n=>Math.max(2,Math.round(n*scale/2)*2)
   const width=even(w),height=even(h)
   const duration=await input.computeDuration()
   const budget=(limit*.94*8/duration)-192000
   // Small drawings need less bandwidth. Keep the source frame rate and aspect ratio.
   const rate=Math.max(width,height)<=720?1:1.55
   const bitrate=Math.round(Math.min(Math.max(350000,width*height*rate),budget))
   if(bitrate<300000)return file
   const target=new BufferTarget()
   const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target})
   const job=await Conversion.init({input,output,video:{codec:'avc',width,height,fit:'contain',bitrate,forceTranscode:true}})
   if(!job.isValid||job.discardedTracks.length)return file
   job.onProgress=progress
   await job.execute()
   return new Blob([target.buffer],{type:'video/mp4'})
  }finally{input.dispose()}
 }
 return async(file,report=()=>{},max=1920)=>{
  if(!/^(image\/(png|jpeg|gif|webp)|video\/mp4)$/.test(file.type))throw Error('PNG, JPG, WebP, GIF, MP4 파일을 선택해 주세요.')
  let best=file
  const progress=f=>report('압축 중… '+Math.round(f*100)+'%')
  progress(0)
  try{
   const result=await (file.type==='video/mp4'?movie(file,progress):file.type==='image/gif'?animation(file,progress):still(file,max))
   if(result?.size&&result.size<file.size)best=result
  }catch(e){console.warn('원본 유지',e)}
  if(best.size>limit)throw Error('20MB 이하로 줄이지 못했어요. 더 작은 파일을 선택해 주세요.')
  report(best===file?'원본 유지 · '+size(file.size):size(file.size)+' → '+size(best.size))
  return best
 }
})()
