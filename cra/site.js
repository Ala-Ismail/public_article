const contents = document.querySelector('details')
document.addEventListener('click', event => {
  if (!event.target.closest('summary')) contents.open = false
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && contents.open) {
    contents.open = false
    contents.querySelector('summary').focus()
  }
})
document.querySelector('#print').addEventListener('click', () => window.print())

const sections = [...document.querySelectorAll('section')]
const links = document.querySelectorAll('aside a')
function highlightSection() {
  const distance = document.documentElement.scrollHeight - window.innerHeight
  const progress = distance > 0 ? window.scrollY / distance : 0
  document.documentElement.style.setProperty('--progress', Math.min(100, progress * 100) + '%')
  const current = sections.findLastIndex(section => section.getBoundingClientRect().top <= 115)
  links.forEach((link, index) => {
    if (index === Math.max(0, current)) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  })
}
window.addEventListener('scroll', highlightSection, { passive: true })
highlightSection()

const units = document.querySelector('#units')
const size = document.querySelector('#size')
const result = document.querySelector('#result')
function calculate() {
  const count = units.valueAsNumber
  const balance = count * 15 - 10000
  size.value = count.toLocaleString('en-GB') + ' units'
  result.textContent = '€' + Math.abs(balance).toLocaleString('en-GB') + (balance < 0 ? ' short' : ' surplus')
}
units.addEventListener('input', calculate)
calculate()
