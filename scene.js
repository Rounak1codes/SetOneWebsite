import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {SplitText} from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

/* The 3D scenes load once the page itself is done. Until then, and without WebGL 2, still images stay. */
const world = document.documentElement.classList;
if ('WebGL2RenderingContext' in window && innerHeight >= 520) {
  world.add('world3d');
  // Puts the still picture where world.js will draw the scene. Its frame is worked out the same way there.
  const poster = document.querySelector('.day-stage .stage-poster');
  const lead = document.querySelector('.hero .lead');
  const upright = matchMedia('(max-width: 750px), (max-width: 1000px) and (orientation: portrait)');
  new ResizeObserver((_, observer) => {
    if (document.querySelector('#day-canvas.ready')) return observer.disconnect();
    const {clientWidth:width, clientHeight:height} = poster.parentElement;
    const top = lead.offsetTop + lead.offsetHeight;
    const unit = Math.min(width, height * .46);
    const fit = Math.min(1, (height - top) / (unit * 1.13));
    // A transform, because moving it any other way counts as the page jumping.
    poster.style.transform = upright.matches
      ? `translateY(${(top + height) / 2 - .016 * unit * fit - poster.offsetTop}px) scale(${fit})`
      : `scale(${Math.min(1, width / height / 1.6) ** 1.5})`;
  }).observe(lead);
  const start = () => {
    const script = document.createElement('script');
    script.src = '/world.js';
    script.onerror = () => world.remove('world3d');
    document.head.append(script);
  };
  const whenIdle = () => window.requestIdleCallback ? requestIdleCallback(start, {timeout:1500}) : setTimeout(start, 200);
  if (document.readyState === 'complete') whenIdle();
  else addEventListener('load', whenIdle, {once:true});
}

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const ease = 'power4.out';
const reveal = (target, {distance = 18, duration = .62, stagger = 0} = {}) => {
  if (reducedMotion.matches) return;
  gsap.fromTo(target, {opacity:.55, y:distance}, {opacity:1, y:0, duration, stagger, ease, clearProps:'opacity,transform'});
};

/* Headline words rise from behind a clipped edge. The plain heading comes back once they have landed. */
const riseWords = (heading, vars) => {
  const split = SplitText.create(heading, {type:'words', mask:'words', wordsClass:'word', aria:'none'});
  return gsap.from(split.words, {yPercent:115, rotation:4, transformOrigin:'0% 100%', duration:.95, stagger:.055, ease,
    onComplete:() => split.revert(), ...vars});
};

if (!reducedMotion.matches) {
  // If the page has already been painted, hiding the headline to bring it in again would be a flash.
  if (performance.getEntriesByName('first-contentful-paint').length) reveal('.lead > *', {distance:12, stagger:.06});
  else {
    reveal('.lead > :not(h1)', {distance:12, stagger:.06});
    riseWords('#intro', {delay:.08});
    // The yellow marker is drawn under the second line after its words arrive.
    gsap.fromTo('#intro em', {backgroundRepeat:'no-repeat', backgroundSize:'0% 100%'},
      {backgroundSize:'100% 100%', duration:.8, delay:.75, ease:'power3.inOut', clearProps:'backgroundSize,backgroundRepeat'});
  }

  const waiting = element => element.getBoundingClientRect().top >= innerHeight;
  const arrive = trigger => ({trigger, start:'top 86%', once:true});

  for (const heading of document.querySelectorAll('.spread h2, .coach h2, .notes h2, .release h2, .questions h2')) {
    if (waiting(heading)) riseWords(heading, {scrollTrigger:arrive(heading)});
  }
  // Each group below the first screen waits lower down, then its parts settle in one after another.
  for (const selector of ['.demo-copy', '.coach-copy', '.features-copy', '.notes dl', '.release > div:first-child', '.answers']) {
    const group = document.querySelector(selector);
    if (!waiting(group)) continue;
    const parts = [...group.children].filter(part => !part.matches('.sr') && (selector === '.demo-copy' || !part.matches('h2')));
    gsap.from(parts, {opacity:0, y:34, duration:.75, stagger:.07, ease:'back.out(1.3)', clearProps:'opacity,transform', scrollTrigger:arrive(group)});
  }
  // The chat arrives, its day fills in from morning to night, then the questions follow.
  const chat = document.querySelector('.conversation');
  if (waiting(chat)) {
    gsap.timeline({defaults:{ease}, scrollTrigger:{trigger:chat, start:'top 78%', once:true}})
      .from(chat, {opacity:0, y:70, scale:.96, duration:.9, clearProps:'opacity,transform'})
      .from('.day-strip rect:not(.day-track)', {scaleX:0, transformOrigin:'0% 50%', duration:.55, stagger:.05}, .35)
      .from('.prompts button', {opacity:0, y:18, duration:.55, stagger:.07, clearProps:'opacity,transform'}, .5);
  }
  // These are tied to the scroll itself. The photo drifts inside its frame and the app icon turns to face you.
  gsap.fromTo('.features-photo', {scale:1.14, yPercent:-6}, {scale:1.14, yPercent:6, ease:'none',
    scrollTrigger:{trigger:'.notes', start:'top bottom', end:'bottom top', scrub:true}});
  gsap.from('.icon-stack', {rotationX:58, rotationY:-64, rotation:-30, scale:.8, ease:'none',
    scrollTrigger:{trigger:'.release', start:'top bottom', end:'center center', scrub:.6}});
  // The phone rises, grows and straightens as it arrives. The 3D phone replaces this one where it can run.
  gsap.from('.handset', {y:110, scale:.86, rotation:7, ease,
    scrollTrigger:{trigger:'.phone-stage', start:'top bottom', end:'center center', scrub:true}});
  // The page changes height when the 3D scenes load or an answer opens, so the start points are measured again.
  new ResizeObserver(() => ScrollTrigger.refresh(true)).observe(document.body);
}

/* The phone menu closes after a choice, a tap elsewhere or Escape. */
const phoneMenu = document.querySelector('.phone-menu');
document.addEventListener('click', event => {
  if (event.target.closest('.phone-menu a') || !phoneMenu.contains(event.target)) phoneMenu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !phoneMenu.open) return;
  phoneMenu.open = false;
  phoneMenu.querySelector('summary').focus();
});

/* The header takes the colour of the section passing under it. */
const header = document.querySelector('header');
for (const name of ['day', 'night']) {
  new IntersectionObserver(([entry]) => header.classList.toggle('over-' + name, entry.isIntersecting),
    {rootMargin:'-2px 0px -96% 0px'}).observe(document.querySelector('main > .' + name));
}

document.querySelectorAll('.spread fieldset').forEach(fieldset => {
  fieldset.addEventListener('change', () => {
    reveal(fieldset.closest('.spread').querySelector('figcaption'), {distance:5, duration:.3});
  });
});

/* The sample scan runs entirely in this page. */
const byId = id => document.getElementById(id);
const scan = byId('snap-scan');
const viewfinder = byId('snap-viewfinder');
const restart = byId('snap-reset');
const portions = document.querySelector('.snap-portions');
const steps = ['snap-capture', 'snap-estimate', 'snap-logged', 'today-demo'];
const stepNames = [...document.querySelectorAll('.demo-steps li')];
const sample = {rice:160, dal:180, kcal:480, protein:18, carbs:64, fat:17};
const dayBefore = {kcal:740, protein:49, carbs:90, fat:20};
const DAY_GOAL = 2500;
const GOALS = {protein:140, carbs:350, fat:70};
const nutrients = ['protein', 'carbs', 'fat'];
const ENERGY = [4, 4, 9]; // kcal per gram of each
const number = value => Math.round(value).toLocaleString('en-US');
const share = kcal => kcal / DAY_GOAL * 100 + '%';
let counting = null;

function announce(message) {
  byId('snap-announcement').textContent = message;
}

/* Steps move like pages: forward steps arrive from the right, a restart from the left. */
function showStep(step, focusId) {
  const from = steps.findIndex(id => !byId(id).hidden);
  const to = steps.indexOf(step);
  for (const id of steps) byId(id).hidden = id !== step;
  byId('snap-demo').hidden = step === 'today-demo';
  restart.hidden = to === 0;
  stepNames.forEach((item, i) => {
    item.classList.toggle('done', i < to);
    if (i === to) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  if (!focusId) return;
  if (!reducedMotion.matches) {
    const parts = step === 'today-demo' ? [byId(step)] : [...byId(step).children];
    gsap.fromTo(parts, {opacity:0, x:to < from ? -46 : 46},
      {opacity:1, x:0, duration:.55, stagger:.055, ease:'back.out(1.2)', overwrite:true, clearProps:'opacity,transform'});
  }
  byId(focusId).focus({preventScroll:true});
}

function estimate() {
  const servings = Number(portions.querySelector('input:checked').value);
  const values = Object.fromEntries(Object.entries(sample).map(([key, value]) => [key, value * servings]));
  byId('snap-kcal').textContent = values.kcal;
  for (const key of ['rice', 'dal', ...nutrients]) byId('snap-' + key).textContent = values[key] + ' g';
  return values;
}

/* Writes the Today screen. `part` runs from 0 (before the meal) to 1 (meal counted). */
function showToday(meal, part = 1) {
  const total = key => dayBefore[key] + (meal ? meal[key] * part : 0);
  byId('today-kcal').textContent = number(total('kcal'));
  byId('today-left').textContent = number(DAY_GOAL - total('kcal'));
  byId('today-meals').textContent = meal ? 5 : 4;
  byId('today-ring').setAttribute('stroke-dasharray', total('kcal') / DAY_GOAL + ' 1');
  const energy = nutrients.map((key, i) => total(key) * ENERGY[i]);
  const sum = energy[0] + energy[1] + energy[2];
  const shares = wholeShares(energy.map(value => value / sum * 100));
  let start = 0;
  nutrients.forEach((key, i) => {
    byId('today-' + key).textContent = Math.round(total(key));
    byId('today-' + key + '-bar').setAttribute('width', 222 * total(key) / GOALS[key]);
    byId('today-' + key + '-share').textContent = shares[i] + '%';
    const part = byId('today-' + key + '-part');
    part.setAttribute('stroke-dasharray', energy[i] / sum - .009 + ' 1');
    part.setAttribute('transform', `rotate(${start / sum * 360 - 90} 162.5 1492.5)`);
    start += energy[i];
  });
}

// Whole percentages that always add up to 100, rounded the way the app does it.
function wholeShares(exact) {
  const shares = exact.map(Math.floor);
  const left = 100 - shares.reduce((a, b) => a + b, 0);
  [0, 1, 2].sort((a, b) => exact[b] % 1 - exact[a] % 1).slice(0, left).forEach(i => shares[i]++);
  return shares;
}

function openToday(meal) {
  const kcal = dayBefore.kcal + meal.kcal;
  showStep('today-demo', 'today-demo');
  announce('Today now shows ' + number(kcal) + ' kcal, with ' + number(DAY_GOAL - kcal) + ' left.');
  if (reducedMotion.matches) {
    showToday(meal);
    return;
  }
  showToday(meal, 0);
  const count = {part:0};
  counting = gsap.to(count, {part:1, duration:1, delay:.45, ease, onUpdate:() => showToday(meal, count.part)});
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
byId('snap-confirm').addEventListener('click', () => {
  const meal = estimate();
  const kcal = dayBefore.kcal + meal.kcal;
  byId('snap-saved').textContent = 'Rice & dal · ' + meal.kcal + ' kcal';
  byId('snap-day-kcal').textContent = number(kcal);
  byId('snap-day-left').textContent = number(DAY_GOAL - kcal);
  byId('snap-day-before').style.width = share(dayBefore.kcal);
  byId('snap-day-added').style.width = share(meal.kcal);
  showStep('snap-logged', 'snap-open-today');
  if (!reducedMotion.matches) {
    gsap.fromTo('.snap-tick path', {strokeDashoffset:40}, {strokeDashoffset:0, duration:.45, delay:.2, ease:'power1.out'});
    gsap.fromTo('#snap-day-added', {width:'0%'}, {width:share(meal.kcal), duration:.7, delay:.45, ease});
  }
  announce('Meal logged. ' + meal.kcal + ' kcal added to Today.');
});
byId('snap-open-today').addEventListener('click', () => openToday(estimate()));
restart.addEventListener('click', () => {
  counting?.kill();
  portions.querySelector('[value="1"]').checked = true;
  estimate();
  showToday(null);
  showStep('snap-capture', 'snap-scan');
  announce('Demo restarted.');
});

/* Links to the demo open like a camera shutter instead of racing down the page: the dark circle
   grows from the button, the page changes behind it, and the lunch photo lands in the phone. */
const demo = byId('demo');
const nextFrame = () => new Promise(requestAnimationFrame);
const hold = event => event.preventDefault();
let opening = false;

async function openDemo(link) {
  opening = true;
  const button = link.getBoundingClientRect();
  const x = button.left + button.width / 2;
  const y = button.top + button.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const shutter = document.createElement('div');
  shutter.className = 'shutter';
  const photo = viewfinder.querySelector('img').cloneNode();
  photo.className = 'shutter-photo';
  photo.alt = '';
  if (byId('snap-capture').hidden) restart.click();
  photo.style.width = viewfinder.offsetWidth + 'px';
  photo.style.height = viewfinder.offsetHeight + 'px';
  const at = (left, top, scale) => `translate(${left}px, ${top}px) translate(-50%, -50%) scale(${scale})`;
  const middle = at(innerWidth / 2, innerHeight / 2, 1.15);
  const plate = 'inset(7% 0% 7% 0% round 50%)';
  addEventListener('wheel', hold, {passive:false});
  addEventListener('touchmove', hold, {passive:false});
  document.body.append(shutter, photo);
  try {
    photo.animate({transform:[at(x, y, .08), middle], clipPath:[plate, plate]},
      {duration:620, easing:'cubic-bezier(.3,.9,.3,1)', fill:'forwards'});
    await shutter.animate({clipPath:[`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`]},
      {duration:620, easing:'cubic-bezier(.65,0,.25,1)', fill:'forwards'}).finished;

    history.pushState(null, '', '#demo');
    demo.scrollIntoView({behavior:'instant'});
    viewfinder.style.visibility = 'hidden';
    await nextFrame();
    await nextFrame();
    const frame = viewfinder.getBoundingClientRect();
    const settle = {duration:760, easing:'cubic-bezier(.3,1,.35,1)', fill:'forwards'};
    shutter.animate({opacity:[1, 0]}, {duration:420, easing:'ease-out', fill:'forwards'});
    demo.querySelector('.phone-stage').animate({transform:['translateY(90px)', 'translateY(0px)']}, {...settle, fill:'none'});
    await photo.animate({
      transform:[middle, at(frame.left + frame.width / 2, frame.top + frame.height / 2, frame.width / viewfinder.offsetWidth)],
      clipPath:[plate, 'inset(0% 0% 0% 0% round 14px)'],
    }, settle).finished;
    viewfinder.style.visibility = '';
    await photo.animate({opacity:[1, 0]}, {duration:140, fill:'forwards'}).finished;
    scan.focus({preventScroll:true});
  } finally {
    viewfinder.style.visibility = '';
    shutter.remove();
    photo.remove();
    removeEventListener('wheel', hold);
    removeEventListener('touchmove', hold);
    opening = false;
  }
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[href="#demo"]');
  if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (opening) return event.preventDefault();
  const box = demo.getBoundingClientRect();
  const here = box.top < innerHeight / 2 && box.bottom > innerHeight / 2;
  if (here || reducedMotion.matches) return; // a plain link is enough
  event.preventDefault();
  openDemo(link);
});

// Without JavaScript the phone keeps showing Today. With it, the demo starts at the scan.
// Browsers can restore an old serving choice on reload, so the numbers are read again.
estimate();
showStep('snap-capture');

// The preview plays only the examples in the page. It never contacts an AI service.
const coach = document.querySelector('.conversation');
const prompts = [...coach.querySelectorAll('.prompts button')];
const send = coach.querySelector('.coach-send');
const back = coach.querySelector('.coach-name button');
const home = coach.querySelector('.coach-home');
const answer = coach.querySelector('.coach-answer');
let selected = prompts[0];
function selectPrompt(button) {
  selected = button;
  for (const prompt of prompts) prompt.setAttribute('aria-pressed', String(prompt === button));
  send.firstElementChild.textContent = button.dataset.question;
  send.setAttribute('aria-label', 'Show sample reply to “' + button.dataset.question + '”');
}
for (const prompt of prompts) {
  prompt.disabled = false;
  prompt.addEventListener('click', () => selectPrompt(prompt));
}
selectPrompt(selected);
send.disabled = false;
send.addEventListener('click', () => {
  const [question, reply] = answer.querySelectorAll('p');
  question.textContent = selected.dataset.question;
  reply.textContent = selected.dataset.answer;
  home.hidden = send.hidden = true;
  answer.hidden = back.hidden = false;
  answer.querySelector('h3').focus();
});
function resetCoach() {
  answer.hidden = back.hidden = true;
  home.hidden = send.hidden = false;
  selected.focus();
}
back.addEventListener('click', resetCoach);
answer.querySelector('button').addEventListener('click', resetCoach);
coach.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !answer.hidden) resetCoach();
});
