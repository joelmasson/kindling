import { createOverlayVisibility } from './visibility.js';

const image = document.querySelector('.art img');
const status = document.querySelector('#status');
const form = document.querySelector('#chat-form');
const prompt = document.querySelector('#prompt');
const send = form.querySelector('button[type="submit"]');
const conversation = document.querySelector('#conversation');
const usageButton = document.querySelector('.art');
const usageBubble = document.querySelector('#usage-bubble');
const usageClose = document.querySelector('.usage-close');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let scene = null;
let ready = false;

function syncPlayback() {
  if (!scene || document.hidden || reducedMotion.matches) {
    image.removeAttribute('src');
    return;
  }
  const path = `assets/${scene}.gif`;
  if (image.getAttribute('src') !== path) image.setAttribute('src', path);
}

const visibility = createOverlayVisibility(false, next => {
  scene = next;
  syncPlayback();
});

function showUsage(show) {
  usageBubble.hidden = !show;
  usageButton.setAttribute('aria-expanded', String(show));
}

usageButton.addEventListener('click', () => showUsage(usageBubble.hidden));
usageClose.addEventListener('click', () => {
  showUsage(false);
  usageButton.focus();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !usageBubble.hidden) {
    showUsage(false);
    usageButton.focus();
  }
});

function setReady(next, message) {
  ready = next;
  send.disabled = !next;
  status.textContent = message;
}

function addMessage(author, text) {
  const message = document.createElement('div');
  message.className = `message ${author === 'You' ? 'user-message' : 'agent-message'}`;
  const label = document.createElement('strong');
  label.textContent = author;
  const content = document.createElement('p');
  content.textContent = text;
  message.append(label, content);
  conversation.append(message);
  conversation.scrollTop = conversation.scrollHeight;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const text = prompt.value.trim();
  if (!ready || !text) return;

  conversation.querySelector('.welcome')?.remove();
  addMessage('You', text);
  prompt.value = '';
  setReady(false, 'Agent is working…');
  visibility.setActivity('working');

  setTimeout(() => {
    addMessage('Agent', 'All done! This is a prewritten demo response. While the agent was working, Kindling kept you company by the fire.');
    visibility.setActivity('idle');
    setReady(false, 'Response ready');
    setTimeout(() => setReady(true, 'Ready for another message'), 1800);
  }, 5000);
});

prompt.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.addEventListener('visibilitychange', syncPlayback);
reducedMotion.addEventListener('change', syncPlayback);
visibility.start();
visibility.setActivity('idle');
setTimeout(() => setReady(true, 'Ready when you are'), 1500);
