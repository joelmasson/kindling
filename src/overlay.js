const llama = document.querySelector('.llama');

function syncPlayback() {
  llama.classList.toggle('playing', document.visibilityState === 'visible');
}

document.addEventListener('visibilitychange', syncPlayback);
syncPlayback();
