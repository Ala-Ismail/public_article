const $ = selector => document.querySelector(selector);
function switcher(section, update) {
  const buttons = document.querySelectorAll(section + ' .tabs button');
  buttons.forEach((button,index) => button.onclick = () => {
    buttons.forEach(item => item.setAttribute('aria-pressed',item === button));
    update(index);
  });
}
const stages = document.querySelectorAll('.calc');
const original = $('#description').textContent;
switcher('#architecture', firmware => {
  const names = firmware ? ['Register bus','RISC-V + RAM','Write commands'] : ['Subtract position','Multiply by Kp','Add & limit'];
  stages.forEach((stage,i) => stage.textContent = names[i]);
  $('#description').textContent = firmware ?
    'A sample interrupt starts the firmware. The processor reads latched inputs, computes each limited velocity and writes all four commands. Hardware checks the sample ID before applying the complete set.' : original;
});
const format = n => n.toLocaleString('en-US');
function calculate(){
  const clock = +$('#clock').value, cost = +$('#cycles').value;
  const used = 800 + 4*cost, budget = 80*clock;
  $('#mhz').textContent = clock+' MHz';
  $('#cost').textContent = format(cost);
  $('#time').textContent = (used/clock).toFixed(1)+' µs';
  $('#status').textContent = used <= budget ? 'Within budget' : used >= 100*clock ? 'Missed update' : 'Using reserved margin';
  $('output').style.setProperty('--accent', used <= budget ? '#dedede' : '#ffb577');
  $('.track i').style.width = Math.min(100,used/budget*100)+'%';
  $('#budget').textContent = format(used)+' of '+format(budget)+' cycles · '+format((budget-800)/4)+' available per axis';
}
$('#cycles').oninput = $('#clock').oninput = calculate;
$('#reset').onclick = () => {$('#clock').value=100; $('#cycles').value=1500; calculate()};
calculate();

const criteria = [['Timing margin',5,5,2],['Low LE usage',5,3,2],['Few multipliers',5,1,3],['Low RAM usage',5,5,2],['Algorithm flexibility',2,2,5]];
function score(flexible){
  const weights = flexible ? [10,10,10,10,60] : [30,25,15,10,20];
  const totals = [1,2,3].map(col => (criteria.reduce((sum,row,i)=>sum+row[col]*weights[i],0)/100).toFixed(2));
  const rows = criteria.map(([name,...values],i)=>[name,weights[i]+'%',...values]);
  rows.push(['Score out of 5','100%',...totals]);
  $('#scores').innerHTML = rows.map(([name,...cells])=>'<tr><th>'+name+'</th><td>'+cells.join('</td><td>')+'</td></tr>').join('');
  $('#scores tr:last-child').className='pick';
  $('#winner').textContent = flexible ? 'Soft RISC-V leads if firmware meets the deadline.' : 'Shared RTL leads for a fixed control law.';
}
switcher('#decision',score);
score(false);

const gallery = $('.gallery');
const slides = [...gallery.querySelectorAll('img')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0;
let playing = !motion.matches;
let timer;
function scheduleSlide(){
  clearTimeout(timer);
  const active = playing && !document.hidden;
  slides.forEach(slide => slide.style.animationPlayState = active ? 'running' : 'paused');
  if(active) timer = setTimeout(() => changeSlide(1),7000);
  $('.toggle').setAttribute('aria-label',playing ? 'Pause slideshow' : 'Play slideshow');
  $('.toggle path').setAttribute('d',playing ? 'M8 5v14M16 5v14' : 'M7 4l12 8-12 8Z');
  $('.legend').setAttribute('aria-live',playing ? 'off' : 'polite');
}
function changeSlide(step,manual=false){
  if(manual) playing=false;
  current=(current+step+slides.length)%slides.length;
  slides.forEach((slide,i)=>slide.setAttribute('aria-hidden',i!==current));
  $('.legend b').textContent='0'+(current+1)+' / 03';
  $('.legend span').textContent=slides[current].dataset.title;
  scheduleSlide();
}
$('.prev').onclick=()=>changeSlide(-1,true);
$('.next').onclick=()=>changeSlide(1,true);
$('.toggle').onclick=()=>{playing=!playing; scheduleSlide()};
gallery.addEventListener('keydown',event=>{
  if(['ArrowLeft','ArrowRight'].includes(event.key)){
    event.preventDefault();
    changeSlide(event.key==='ArrowLeft'?-1:1,true);
  }
});
let touchX;
$('.frames').addEventListener('touchstart',e=>touchX=e.touches[0].clientX,{passive:true});
$('.frames').addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-touchX;
  if(Math.abs(dx)>50) changeSlide(dx<0?1:-1,true);
});
document.addEventListener('visibilitychange',scheduleSlide);
motion.addEventListener('change',()=>{playing=false; scheduleSlide()});
$('.gallerybar').hidden=false;
scheduleSlide();

$('#print').onclick=()=>window.print();
let collapsed=[];
window.addEventListener('beforeprint',()=>{
  collapsed=[...document.querySelectorAll('details:not([open])')];
  collapsed.forEach(item=>item.open=true);
});
window.addEventListener('afterprint',()=>collapsed.forEach(item=>item.open=false));


(() => {
  const bar = $('.reader');
  const menu = $('.reader select');
  const resume = $('#resume');
  const status = $('.reader [role=status]');
  const key = 'servo-white-paper:bookmark';
  for (const link of document.querySelectorAll('nav[aria-label="Contents"] a')) {
    menu.add(new Option(link.textContent.replace(/\s+/g,' '), link.hash.slice(1)));
  }
  const parts = Array.from(menu.options, option => document.getElementById(option.value));
  bar.hidden = false;
  function activePart(){
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) return parts.at(-1);
    const edge = bar.offsetHeight + 12;
    return parts.filter(part => part.getBoundingClientRect().top <= edge).pop() || parts[0];
  }
  function updateMenu(){
    if(document.activeElement !== menu) menu.value = activePart().id;
  }
  menu.onchange = () => {
    const part = parts[menu.selectedIndex];
    part.tabIndex = -1;
    part.focus({preventScroll:true});
    part.scrollIntoView();
  };
  menu.onblur = updateMenu;
  window.addEventListener('scroll', updateMenu, {passive:true});
  window.addEventListener('resize', updateMenu);
  updateMenu();

  let bookmark, notice;
  function showBookmark(place){
    const index = parts.findIndex(part => part.id === place?.id);
    if(index < 0 || !(place.offset >= 0 && place.offset <= 1)) return;
    bookmark = place;
    resume.hidden = false;
    resume.title = 'Resume at ' + menu.options[index].text;
  }
  try { showBookmark(JSON.parse(localStorage.getItem(key))); } catch {}
  $('#savePlace').onclick = () => {
    const part = activePart();
    const rect = part.getBoundingClientRect();
    const offset = Math.min(1,Math.max(0,(bar.offsetHeight - rect.top)/rect.height));
    showBookmark({id:part.id,offset});
    try {
      localStorage.setItem(key,JSON.stringify(bookmark));
      status.textContent = 'Saved in this browser · ' + menu.selectedOptions[0].text;
    } catch { status.textContent = 'Storage unavailable. Saved for this page only.'; }
    clearTimeout(notice);
    notice = setTimeout(()=>status.textContent='',3000);
  };
  resume.onclick = () => {
    const part = document.getElementById(bookmark.id);
    const rect = part.getBoundingClientRect();
    part.tabIndex = -1;
    part.focus({preventScroll:true});
    window.scrollBy(0,rect.top + bookmark.offset * rect.height - bar.offsetHeight);
  };
})();
