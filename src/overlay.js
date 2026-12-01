const image = document.querySelector('.llama img');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scene = null;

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
window.kindling.onScene(next => {
  scene = next;
  syncPlayback();
});
