// Loaded only after the server confirms the signed-in account is an admin.
window.adminActivity=(()=>{
 const menus={journal:'note',comics:'comic',games:'games',guest:'guest'}
 let unread={},queue=Promise.resolve()
 function paint(el,on){
  el.classList.toggle('hasUnread',on)
  if(on)el.setAttribute('aria-description',({en:'New activity',fr:'Nouveauté',ja:'新着'})[document.documentElement.lang]||'새 소식')
  else el.removeAttribute('aria-description')
 }
 function render(){
  const groups=new Set(Object.keys(unread).map(key=>key.split(':')[0]))
  for(const [group,id] of Object.entries(menus))paint($('nav a[href="#'+id+'"]'),groups.has(group))
  for(const el of document.querySelectorAll('[data-activity]')){
   const key=el.dataset.activity
   paint(el,key==='guest'?groups.has('guest'):!!unread[key])
  }
 }
 function bind(el,thread){
  el.dataset.activity=thread
  paint(el,!!unread[thread])
 }
 // Serialize reads with refreshes so older replies never restore a cleared dot.
 function sync(body){
  queue=queue.then(async()=>{
   unread=await backend.call('/rest/v1/rpc/admin_activity',{method:'POST',body,timeout:10000})||{}
   render()
  }).catch(console.warn)
  return queue
 }
 const refresh=()=>sync({})
 function read(thread,id){
  if(!id)return
  return sync({p_thread:thread,p_through:id})
 }
 bind($('#listGuest'),'guest')
 // The same hash does not trigger navigation when a new entry arrives here.
 $('nav a[href="#guest"]').addEventListener('click',e=>{
  if(location.hash==='#guest'&&unread.guest&&!document.querySelector('.guestReplies[open]')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)
   window.dispatchEvent(new Event('hashchange'))
 })
 refresh()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 setInterval(()=>{if(!document.hidden)refresh()},60000)
 return {bind,read,refresh}
})()
