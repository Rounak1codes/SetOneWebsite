const book = document.querySelector('.book');
const model = document.querySelector('.model');
const turn = document.querySelector('#turn');
const leaves = [...document.querySelectorAll('[data-leaf]')];
const chapters = [...document.querySelectorAll('[data-chapter]')];
const caption = document.querySelector('.object-caption > span:nth-child(2)');
const status = document.querySelector('#announcement');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const names = ['Today', 'Nutrition', 'Study & Focus'];
let active = 0;
let alternate = false;
let drag = null;

function show(index) {
  active = index;
  for (const leaf of leaves) {
    leaf.dataset.depth = (Number(leaf.dataset.leaf) - index + leaves.length) % leaves.length;
  }
  chapters.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  caption.textContent = names[index] + ' / Sample day';
  status.textContent = names[index] + ' is the front layer. ' + chapters[index].closest('article').querySelector('p').textContent;
}

function view(yaw, pitch) {
  book.style.setProperty('--yaw', yaw + 'deg');
  book.style.setProperty('--pitch', pitch + 'deg');
}

function resetView() {
  alternate = false;
  turn.setAttribute('aria-pressed', 'false');
  view(-19, 32);
}

chapters.forEach((button, index) => button.addEventListener('click', () => {
  show(index);
  if (model.getBoundingClientRect().bottom < 80) model.scrollIntoView({block: 'center'});
}));

const next = document.createElement('button');
next.textContent = 'Next layer →';
next.addEventListener('click', () => show((active + 1) % leaves.length));
turn.before(next);
turn.hidden = false;
turn.addEventListener('click', () => {
  alternate = !alternate;
  turn.setAttribute('aria-pressed', String(alternate));
  view(alternate ? 24 : -19, alternate ? 13 : 32);
});

model.addEventListener('pointerdown', event => {
  if (event.button !== 0 || reduced.matches) return;
  drag = {x: event.clientX, y: event.clientY, yaw: parseFloat(book.style.getPropertyValue('--yaw')) || -19, pitch: parseFloat(book.style.getPropertyValue('--pitch')) || 32};
  model.setPointerCapture(event.pointerId);
  book.classList.add('dragging');
});
model.addEventListener('pointermove', event => {
  if (!drag) return;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  view(clamp(drag.yaw + (event.clientX - drag.x) * .32, -52, 52), clamp(drag.pitch - (event.clientY - drag.y) * .2, 8, 58));
});
function finishDrag() {
  drag = null;
  book.classList.remove('dragging');
}
model.addEventListener('lostpointercapture', finishDrag);
reduced.addEventListener('change', () => { finishDrag(); resetView(); });
show(0);
