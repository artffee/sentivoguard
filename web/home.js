const menu=document.querySelector('.menu'),nav=menu.closest('nav');
function setMenu(open){nav.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'Close':'Menu'}
menu.onclick=()=>setMenu(!nav.classList.contains('open'));
nav.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){setMenu(false);menu.focus()}});
const groups=[1,1,1,2,2,3,3,2,2];
const filters=document.querySelectorAll('[data-group]');
filters.forEach(button=>button.onclick=()=>{
const group=+button.dataset.group;
filters.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
document.querySelectorAll('.tool-card').forEach((el,i)=>el.hidden=group!==0&&groups[i]!==group)
});
