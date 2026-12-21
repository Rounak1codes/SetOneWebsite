const byId = id => document.getElementById(id);
const track = document.querySelector('.phone-pages');
const screens = [...track.children];
const links = [...document.querySelectorAll('.phone-nav a')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const announce = message => { byId('announcement').textContent = message; };

function selectScreen(index, focusHeading = false) {
  track.scrollTo({left: index * track.clientWidth, behavior: motion.matches || focusHeading ? 'instant' : 'smooth'});
  if (focusHeading) {
    const heading = screens[index].querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }
}
function markScreen() {
  const index = Math.round(track.scrollLeft / track.clientWidth);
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

const portion = byId('portion');
const views = ['capture-view','estimate-view','logged-view'];
function showMealView(id, focusId) {
  views.forEach(name => { byId(name).hidden = name !== id; });
  byId(focusId).focus({preventScroll:true});
}
function updateEstimate() {
  const amount = Number(portion.value);
  byId('rice-weight').textContent = 160 * amount + ' g';
  byId('dal-weight').textContent = 180 * amount + ' g';
  byId('meal-kcal').textContent = 480 * amount;
}
portion.addEventListener('change',updateEstimate);
byId('capture').addEventListener('click', () => {
  showMealView('estimate-view','portion');
  announce('Sample estimate ready. Adjust the servings and confirm to log.');
});
byId('confirm-meal').addEventListener('click', () => {
  const energy = byId('meal-kcal').textContent + ' kcal';
  byId('day-energy').textContent = energy;
  byId('lunch-entry').textContent = 'Rice & dal';
  byId('saved-summary').textContent = 'Rice & dal · ' + energy + ' added to Today.';
  showMealView('logged-view','open-today');
  announce(byId('saved-summary').textContent);
});
byId('open-today').addEventListener('click', () => selectScreen(1,true));
byId('restart').addEventListener('click', () => {
  portion.value = '1';
  updateEstimate();
  byId('day-energy').textContent = '0 kcal';
  byId('lunch-entry').textContent = 'Lunch break';
  byId('sample-rating').value = '7';
  byId('next-review').textContent = 'Next review in 7 days.';
  showMealView('capture-view','capture');
  announce('Sample day reset.');
});
byId('sample-rating').addEventListener('change', event => {
  const days = Number(event.target.value);
  const message = 'Next review in ' + days + (days === 1 ? ' day.' : ' days.');
  byId('next-review').textContent = message;
  announce(message);
});
