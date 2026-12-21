import {animate, inView, stagger} from 'framer-motion/dom';

const byId = id => document.getElementById(id);
const track = document.querySelector('.phone-pages');
const screens = [...track.children];
const links = [...document.querySelectorAll('.phone-nav a')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const announce = message => { byId('announcement').textContent = message; };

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

/* Meal Snap: photo, estimate, servings, confirm, Today. Nothing is stored. */
const views = ['capture-view','estimate-view','logged-view'];
const viewfinder = document.querySelector('.viewfinder');
const servings = byId('portions');
const checked = group => group.querySelector('input:checked');
function showMealView(id, focusId) {
  const active = document.activeElement;
  const keepFocus = active !== document.body && !byId('snap-demo').contains(active);
  views.forEach(name => { byId(name).hidden = name !== id; });
  reveal(byId(id), {distance:10, duration:.38});
  if (!keepFocus) byId(focusId).focus({preventScroll:true});
}
function updateEstimate() {
  const amount = Number(checked(servings).value);
  byId('rice-weight').textContent = 160 * amount + ' g';
  byId('dal-weight').textContent = 180 * amount + ' g';
  byId('meal-kcal').textContent = 480 * amount;
}
servings.addEventListener('change', () => {
  updateEstimate();
  announce(byId('meal-kcal').textContent + ' kcal estimated.');
});
function showEstimate() {
  viewfinder.classList.remove('snapping');
  showMealView('estimate-view','estimate-title');
  announce('Sample estimate ready. Adjust the servings and confirm to log.');
}
byId('capture').addEventListener('click', () => {
  if (viewfinder.classList.contains('snapping')) return;
  if (reducedMotion.matches) { showEstimate(); return; }
  viewfinder.classList.add('snapping');
  setTimeout(showEstimate, 750);
});
byId('confirm-meal').addEventListener('click', () => {
  const energy = byId('meal-kcal').textContent + ' kcal';
  byId('day-energy').textContent = energy;
  byId('day-meals').textContent = '1 meal logged';
  byId('lunch-entry').textContent = 'Rice & dal';
  byId('lunch-row').classList.add('is-logged');
  byId('saved-summary').textContent = 'Rice & dal · ' + energy + ' added to Today.';
  showMealView('logged-view','open-today');
  announce(byId('saved-summary').textContent);
});
byId('open-today').addEventListener('click', () => {
  const heading = byId('today-title');
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  selectScreen(1);
});

/* Study & Focus: the rating sets the next review date. */
const recall = byId('recall');
function updateReview() {
  const {value, dataset} = checked(recall);
  byId('next-review').textContent = 'Next review in ' + value + (value === '1' ? ' day' : ' days');
  byId('next-date').textContent = dataset.date;
}
recall.addEventListener('change', () => {
  updateReview();
  reveal(byId('next-date'), {distance:5, duration:.3});
  announce(byId('next-review').textContent + ', ' + byId('next-date').textContent + '.');
});

byId('restart').addEventListener('click', () => {
  servings.querySelector('[value="1"]').checked = true;
  recall.querySelector('[value="7"]').checked = true;
  updateEstimate();
  updateReview();
  byId('day-energy').textContent = '0 kcal';
  byId('day-meals').textContent = 'No meals logged for this date.';
  byId('lunch-entry').textContent = 'Lunch break';
  byId('lunch-row').classList.remove('is-logged');
  showMealView('capture-view','capture');
  announce('Sample day reset.');
});
