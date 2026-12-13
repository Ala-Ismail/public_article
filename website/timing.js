const schedule = document.querySelector('.schedule');
const modeSwitch = document.querySelector('.mode-switch');
const modeButtons = [...modeSwitch.querySelectorAll('button')];
const stepControls = document.querySelector('.step-controls');
const stepButton = document.querySelector('#step');
const resetButton = document.querySelector('#reset');
const unit = document.querySelector('#timing-unit');
const caption = document.querySelector('#timing-caption');

const models = {
  cpu: {
    title: 'Single-core CPU schedule',
    unit: 'Scalar loop · conceptual turns',
    columns: ['Turn 1', 'Turn 2', 'Turn 3', 'Turn 4'],
    rows: [
      ['Calculate', '', '', ''],
      ['', 'Calculate', '', ''],
      ['', '', 'Calculate', ''],
      ['', '', '', 'Calculate'],
    ],
    overview: 'The scalar loop visits one channel at a time. A turn represents a whole calculation and can span many CPU cycles.',
    describe: (index) => `Turn ${index + 1} of 4. The core calculates channel ${index}. ${index + 1} of 4 results complete by the end of this turn.`,
  },
  fpga: {
    title: 'Four FPGA lanes schedule',
    unit: 'Dedicated lanes · clock cycles',
    columns: ['Edge 0–1', 'Edge 1–2', 'Edge 2–3'],
    rows: Array.from({ length: 4 }, () => ['Multiply', 'Add', 'Compare']),
    overview: 'Four lanes advance together. The first group reaches all four threshold results at edge 3, assuming the pipeline runs without stalls.',
    describe: (index) => [
      'Edges 0–1. All four lanes multiply their samples at the same time.',
      'Edges 1–2. All four lanes add their offsets. The multiply stages can now accept another group.',
      'Edges 2–3. All four lanes compare their sums. The four results are registered together at edge 3.',
    ][index],
  },
};

let mode = 'cpu';
let activeStep = -1;

function renderSchedule() {
  const model = models[mode];
  schedule.dataset.mode = mode;
  schedule.setAttribute('aria-label', model.title);
  unit.textContent = model.unit;
  const headerRow = schedule.tHead.rows[0];
  const headings = ['Channel', ...model.columns].map((name) => {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = name;
    return heading;
  });
  headerRow.replaceChildren(...headings);

  [...schedule.tBodies[0].rows].forEach((row, channel) => {
    const label = row.cells[0];
    const cells = model.rows[channel].map((operation) => {
      const cell = document.createElement('td');
      cell.textContent = operation || '—';
      cell.classList.toggle('work', Boolean(operation));
      return cell;
    });
    row.replaceChildren(label, ...cells);
  });
}

function showStep() {
  const model = models[mode];
  for (const row of schedule.rows) {
    [...row.cells].forEach((cell, column) => {
      const isActive = activeStep >= 0 && column === activeStep + 1;
      cell.classList.toggle('active', isActive && (row.parentElement === schedule.tHead || cell.classList.contains('work')));
    });
  }
  caption.textContent = activeStep < 0 ? model.overview : model.describe(activeStep);
  const isLastStep = activeStep === model.columns.length - 1;
  stepButton.textContent = isLastStep ? 'Replay' : 'Step →';
  resetButton.disabled = activeStep < 0;
}

for (const button of modeButtons) {
  button.addEventListener('click', () => {
    if (mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    activeStep = -1;
    for (const option of modeButtons) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    renderSchedule();
    showStep();
  });
}

stepButton.addEventListener('click', () => {
  activeStep = (activeStep + 1) % models[mode].columns.length;
  showStep();
});

resetButton.addEventListener('click', () => {
  activeStep = -1;
  showStep();
  stepButton.focus();
});

renderSchedule();
showStep();
modeSwitch.hidden = false;
stepControls.hidden = false;
