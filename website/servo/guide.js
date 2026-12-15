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
  $('output').style.setProperty('--accent', used <= budget ? '#55e4dc' : '#ffb577');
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
