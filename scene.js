import {animate, inView, stagger} from 'framer-motion/dom';

const track = document.querySelector('.phone-pages');
const screens = [...track.children];
const links = [...document.querySelectorAll('.phone-nav a')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const ease = [.22, 1, .36, 1];
const reveal = (target, {distance = 18, duration = .62, delay = 0} = {}) => {
  if (reducedMotion.matches) return;
  animate(target, {opacity:[.55, 1], transform:[`translateY(${distance}px)`, 'translateY(0px)']}, {duration, delay, ease});
};

if (!reducedMotion.matches) {
  reveal('.lead > *', {distance:12, delay:stagger(.06)});
  reveal('.handset', {distance:18, delay:.14});
  if (matchMedia('(min-width: 751px)').matches) {
    reveal('.stage-note', {distance:14, delay:stagger(.07, {startDelay:.19})});
  }
  inView('.spread .workbench, .field-intro, .features-copy, .notes dl, .release', element => {
    reveal(element);
  }, {amount:.2});
}

document.querySelectorAll('.spread fieldset').forEach(fieldset => {
  fieldset.addEventListener('change', () => {
    reveal(fieldset.closest('.spread').querySelector('figcaption'), {distance:5, duration:.3});
  });
});

/* Screens: nav links, touch swipes, and mouse drags all move the same scroll track. */
const currentScreen = () => Math.round(track.scrollLeft / track.clientWidth);
function selectScreen(index) {
  track.scrollTo({left: index * track.clientWidth, behavior: reducedMotion.matches ? 'instant' : 'smooth'});
}
function markScreen() {
  const index = currentScreen();
  screens[0].inert = index !== 0;
  links.forEach((link, i) => {
    if (i === index) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  });
}
links.forEach((link,index) => link.addEventListener('click', event => {
  event.preventDefault();
  selectScreen(index);
}));
track.addEventListener('scroll',markScreen,{passive:true});
window.addEventListener('resize',markScreen);
markScreen();

let drag = null;
let settle;
track.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('a,button,label')) return;
  clearTimeout(settle);
  drag = {x:event.clientX, left:track.scrollLeft, screen:currentScreen()};
  track.classList.add('dragging');
});
window.addEventListener('pointermove', event => {
  if (drag) track.scrollLeft = drag.left + drag.x - event.clientX;
});
function endDrag(event) {
  if (!drag) return;
  const moved = drag.x - event.clientX;
  const step = event.type === 'pointerup' && Math.abs(moved) > 40 ? Math.sign(moved) : 0;
  selectScreen(Math.max(0, Math.min(screens.length - 1, drag.screen + step)));
  drag = null;
  // Snapping stays off until the glide ends, otherwise the browser jumps straight to a screen.
  settle = setTimeout(() => track.classList.remove('dragging'), 500);
}
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);

/* The sample scan runs entirely in this page. */
const byId = id => document.getElementById(id);
const demoPanel = byId('snap-interactive');
const reference = byId('snap-reference');
const scan = byId('snap-scan');
const viewfinder = byId('snap-viewfinder');
const confirmMeal = byId('snap-confirm');
const backDemo = byId('snap-back-demo');
const portions = document.querySelector('.snap-portions');
const steps = ['snap-capture', 'snap-estimate', 'snap-logged'];
const sample = {rice:160, dal:180, kcal:480, protein:18, carbs:64, fat:17};
const breakfast = {kcal:360, protein:24, carbs:32, fat:15};
const nutrients = ['protein', 'carbs', 'fat'];
const nutrientLabels = {protein:'Protein', carbs:'Carbohydrates', fat:'Fat'};

function announce(message) {
  byId('snap-announcement').textContent = message;
}

function showStep(step, focusId) {
  for (const id of steps) byId(id).hidden = id !== step;
  if (!demoPanel.hidden && currentScreen() === 0) {
    reveal(byId(step), {distance:6, duration:.32});
    byId(focusId).focus({preventScroll:true});
  }
}

function estimate() {
  const servings = Number(portions.querySelector('input:checked').value);
  const values = Object.fromEntries(Object.entries(sample).map(([key, value]) => [key, value * servings]));
  byId('snap-kcal').textContent = values.kcal;
  for (const key of ['rice', 'dal', ...nutrients]) byId('snap-' + key).textContent = values[key] + ' g';
  return values;
}

function setLoggedMeal(meal) {
  byId('snap-timeline-status').textContent = meal ? meal.kcal + ' kcal · Logged' : 'Lunch · planned';
  byId('demo-energy').textContent = breakfast.kcal + (meal?.kcal ?? 0);
  byId('demo-meal-count').textContent = meal ? '2 meals logged' : '1 meal logged';
  for (const key of nutrients) {
    const value = breakfast[key] + (meal?.[key] ?? 0);
    const field = byId('demo-' + key);
    field.textContent = value + ' g';
    field.setAttribute('aria-label', nutrientLabels[key] + ': ' + value + ' grams');
  }
  byId('demo-meal-name').textContent = meal ? 'Rice & dal' : 'Plain dosa';
  byId('demo-meal-detail').textContent = meal ? '12:30 · ' + meal.kcal + ' kcal' : '08:00 · 360 kcal';
}

scan.addEventListener('click', () => {
  function finishScan() {
    viewfinder.classList.remove('is-scanning');
    scan.disabled = false;
    showStep('snap-estimate', 'snap-estimate-title');
    announce('Sample estimate ready. Adjust the servings and confirm to log.');
  }
  if (reducedMotion.matches) {
    finishScan();
    return;
  }
  scan.disabled = true;
  viewfinder.classList.add('is-scanning');
  setTimeout(finishScan, 600);
});

portions.addEventListener('change', () => announce(estimate().kcal + ' kcal estimated.'));
confirmMeal.addEventListener('click', () => {
  const meal = estimate();
  setLoggedMeal(meal);
  const summary = 'Rice & dal · ' + meal.kcal + ' kcal added to Today.';
  byId('snap-saved').textContent = summary;
  showStep('snap-logged', 'snap-open-today');
  announce(summary);
});
byId('snap-open-today').addEventListener('click', () => {
  const today = links.find(link => link.hash === '#today-demo');
  today.focus({preventScroll:true});
  selectScreen(links.indexOf(today));
});
byId('snap-reset').addEventListener('click', () => {
  portions.querySelector('[value="1"]').checked = true;
  estimate();
  setLoggedMeal(null);
  showStep('snap-capture', 'snap-scan');
  announce('Sample meal reset.');
});
byId('snap-app-screen').addEventListener('click', () => {
  demoPanel.hidden = true;
  reference.hidden = false;
  backDemo.focus({preventScroll:true});
});
backDemo.addEventListener('click', () => {
  reference.hidden = true;
  demoPanel.hidden = false;
  byId('snap-app-screen').focus({preventScroll:true});
});
reference.hidden = true;
demoPanel.hidden = false;
backDemo.hidden = false;
