const image = document.querySelector('.llama img');
const trigger = document.querySelector('.llama');
const usagePanel = document.querySelector('#usage-panel');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scene = null;
let mouseInteractive = false;

function setUsageOpen(open) {
  usagePanel.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
  mouseInteractive = open;
  window.kindling.setUsageOpen(open);
}

function syncPlayback() {
  if (!scene || document.hidden || reducedMotion.matches) {
    image.removeAttribute('src');
    return;
  }

  const path = `../assets/llama/${scene}.gif`;
  if (image.getAttribute('src') !== path) image.src = path;
}

document.addEventListener('visibilitychange', syncPlayback);
reducedMotion.addEventListener('change', syncPlayback);
trigger.addEventListener('mousedown', event => {
  event.preventDefault();
  trigger.blur();
});
trigger.addEventListener('click', () => setUsageOpen(usagePanel.hidden));
usagePanel.querySelector('button').addEventListener('click', () => setUsageOpen(false));
document.addEventListener('mousemove', event => {
  const contains = element => {
    const bounds = element.getBoundingClientRect();
    return event.clientX >= bounds.left && event.clientX <= bounds.right
      && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
  };
  const interactive = contains(trigger) || (!usagePanel.hidden && contains(usagePanel));
  if (interactive !== mouseInteractive) {
    mouseInteractive = interactive;
    window.kindling.setInteractive(interactive);
  }
});
document.body.addEventListener('mouseleave', () => {
  if (mouseInteractive) {
    mouseInteractive = false;
    window.kindling.setInteractive(false);
  }
});
window.kindling.onScene(next => {
  scene = next;
  if (!scene && !usagePanel.hidden) setUsageOpen(false);
  syncPlayback();
});
