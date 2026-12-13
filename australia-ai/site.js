const find = selector => document.querySelector(selector);
const menu = find('.menu');
const links = find('nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  links.classList.toggle('open', open);
}
document.addEventListener('click', event => {
  setMenu(menu.contains(event.target) && !links.classList.contains('open'));
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && links.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

const share = find('#share');
const initial = share.innerHTML;
let timer;
share.addEventListener('click', async () => {
  const url = location.protocol === 'file:'
    ? 'https://github.com/Ala-Ismail/public_article/blob/main/australia_ai.md'
    : location.href;
  try {
    if (navigator.share) return await navigator.share({title: document.title, url});
    await navigator.clipboard.writeText(url);
    share.textContent = 'Copied!';
    clearTimeout(timer);
    timer = setTimeout(() => share.innerHTML = initial, 2200);
  } catch (error) {
    if (error.name !== 'AbortError') window.prompt('Copy article link', url);
  }
});

const cost = find('#cost');
const saving = find('#saving');
function calculate() {
  find('#costLabel').value = 'A$' + cost.value + ' million';
  find('#savingLabel').value = 'A$' + saving.value;
  const volume = Math.ceil(cost.value * 1000000 / saving.value);
  find('#units').value = volume.toLocaleString('en-AU') + ' units';
}
find('.calc').addEventListener('input', calculate);
calculate();

const sections = [...document.querySelectorAll('section')];
const contents = document.querySelectorAll('aside a');
function markSection() {
  let current = sections.findLastIndex(section => section.getBoundingClientRect().top <= 140);
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 2) current = sections.length - 1;
  contents.forEach((link, i) => link.classList.toggle('active', i === current));
}
window.addEventListener('scroll', markSection, {passive:true});
markSection();
