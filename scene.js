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
