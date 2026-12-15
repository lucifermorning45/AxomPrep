/* AxomPrep practice engine — corrected for the repository's current root-level question bank. */
'use strict';
const BANK_URL = './adre-model-100-en.json';
let bank = [], session = [], index = 0, answers = {}, timer = null;
let seconds = 0, mode = 'untimed', setSize = 100, completed = false;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function toast(message) {
  const node = $('#toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  window.clearTimeout(toast.timeout);
  toast.timeout = window.setTimeout(() => node.classList.remove('show'), 3200);
}
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function safe(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}
function progress() {
  try {
    const value = JSON.parse(localStorage.getItem('axomprep_progress'));
    return value && typeof value === 'object'
      ? { sessions: Number(value.sessions) || 0, answered: Number(value.answered) || 0, best: Number(value.best) || 0 }
      : { sessions: 0, answered: 0, best: 0 };
  } catch { return { sessions: 0, answered: 0, best: 0 }; }
}
function renderProgress() {
  const p = progress();
  if ($('#attemptCount')) $('#attemptCount').textContent = p.sessions;
  if ($('#answeredCount')) $('#answeredCount').textContent = p.answered;
  if ($('#bestScore')) $('#bestScore').textContent = p.sessions ? `${p.best}%` : '—';
}
function saveProgress(score, total) {
  const p = progress();
  p.sessions += 1;
  p.answered += total;
  p.best = Math.max(p.best, Math.round(score / total * 100));
  try { localStorage.setItem('axomprep_progress', JSON.stringify(p)); } catch (err) { console.warn('Progress could not be saved:', err); }
  renderProgress();
}
function renderSubjects() {
  const subjects = [...new Set(bank.map(q => q.subject))].sort();
  const select = $('#subjectSelect');
  select.innerHTML = '<option value="All">All subjects (mixed)</option>' +
    subjects.map(s => `<option value="${safe(s)}">${safe(s)}</option>`).join('');
  const icons = {
    'Assam History': '🏛️', 'Assam Geography': '🗺️', 'Assam Culture': '🎭',
    'Indian Polity': '⚖️', 'Indian History': '📜', 'Indian Geography': '🌏',
    'General Science': '🔬', Mathematics: '➗', Reasoning: '🧠', English: '✍️'
  };
  $('#subjectGrid').innerHTML = subjects.map(subject => {
    const count = bank.filter(q => q.subject === subject).length;
    return `<button type="button" class="subject-card" data-subject="${safe(subject)}">
      <span class="subject-icon">${icons[subject] || '📘'}</span>
      <b>${safe(subject)}</b><span>${count} practice questions →</span></button>`;
  }).join('');
  $$('.subject-card').forEach(button => button.addEventListener('click', () => {
    select.value = button.dataset.subject;
    $('#practice').scrollIntoView({ behavior: 'smooth' });
    toast(`${button.dataset.subject} selected. Choose a set size and start.`);
  }));
}
function start() {
  const subject = $('#subjectSelect').value;
  const pool = bank.filter(q => subject === 'All' || q.subject === subject);
  if (!pool.length) return toast('No questions are available for this subject yet.');
  session = shuffle(pool).slice(0, Math.min(setSize, pool.length));
  index = 0; answers = {}; completed = false;
  mode = $('#modeSelect').value;
  seconds = mode === 'timed' ? 3600 : 0;
  $('#quizModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  window.clearInterval(timer);
  if (mode === 'timed') {
    timer = window.setInterval(() => {
      seconds = Math.max(0, seconds - 1);
      const clock = $('#timer');
      if (clock) clock.textContent = fmt(seconds);
      if (seconds === 0) { window.clearInterval(timer); finish(); toast('Time is up. Your answers have been submitted.'); }
    }, 1000);
  }
  renderQuestion();
}
function fmt(value) {
  return `${String(Math.floor(Math.max(0, value) / 60)).padStart(2, '0')}:${String(Math.max(0, value) % 60).padStart(2, '0')}`;
}
function renderQuestion() {
  const q = session[index];
  const answered = Object.prototype.hasOwnProperty.call(answers, index);
  const examName = $('#examSelect').selectedOptions[0]?.textContent || 'ADRE';
  $('#quizContent').innerHTML = `
    <div class="quiz-head"><div><h2 id="quizTitle">${safe(examName)} · Practice</h2>
      <p>${mode === 'untimed' ? 'Untimed practice' : 'Timed mock practice'} · ${session.length} questions</p></div>
      <button type="button" class="quiz-close" id="closeQuiz" aria-label="Close practice">Close ×</button></div>
    <div class="quiz-progress"><i style="width:${(index + 1) / session.length * 100}%"></i></div>
    <div class="quiz-meta"><span>Question ${index + 1} of ${session.length} · ${safe(q.subject)}</span>
      <span>${mode === 'timed' ? `<b class="quiz-timer" id="timer">${fmt(seconds)}</b>` : 'No timer'}</span></div>
    <div class="quiz-q">${index + 1}. ${safe(q.question)}</div>
    <div class="quiz-options">${q.options.map((option, i) => `<button type="button" class="quiz-option ${answers[index] === i ? 'selected' : ''}" data-answer="${i}" aria-pressed="${answers[index] === i}">${String.fromCharCode(65 + i)}. ${safe(option)}</button>`).join('')}</div>
    ${answered ? `<div class="explanation"><b>${answers[index] === q.answer ? 'Correct.' : 'Not quite.'}</b> Correct answer: ${String.fromCharCode(65 + q.answer)}. ${safe(q.options[q.answer])}<br>${safe(q.explanation)}</div>` : ''}
    <div class="quiz-nav"><button type="button" class="btn" id="prevBtn" ${index === 0 ? 'disabled' : ''} style="background:#edf2f5;color:#344a60">← Previous</button>
      <span style="font-size:10px;color:#8290a0;align-self:center">${Object.keys(answers).length} answered</span>
      ${index === session.length - 1 ? '<button type="button" class="btn btn-primary" id="submitBtn">Finish session</button>' : '<button type="button" class="btn btn-primary" id="nextBtn">Next question →</button>'}</div>`;
  $('#closeQuiz').addEventListener('click', closeQuiz);
  $$('[data-answer]').forEach(button => button.addEventListener('click', () => {
    answers[index] = Number(button.dataset.answer);
    renderQuestion();
  }));
  $('#prevBtn').addEventListener('click', () => { if (index > 0) { index--; renderQuestion(); } });
  const next = $('#nextBtn');
  if (next) next.addEventListener('click', () => { if (index < session.length - 1) { index++; renderQuestion(); } });
  const submit = $('#submitBtn');
  if (submit) submit.addEventListener('click', finish);
}
function closeQuiz() {
  window.clearInterval(timer);
  $('#quizModal').classList.add('hidden');
  document.body.style.overflow = '';
}
function finish() {
  if (completed || !session.length) return;
  completed = true;
  window.clearInterval(timer);
  const score = session.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
  saveProgress(score, session.length);
  const review = session.map((q, i) => `<div class="result-item"><b>${i + 1}. ${safe(q.question)}</b>
    <div>Your answer: ${answers[i] === undefined ? 'Not attempted' : safe(q.options[answers[i]])}</div>
    <div>Correct answer: <strong>${safe(q.options[q.answer])}</strong></div>
    <div style="color:#718195">${safe(q.explanation)}</div></div>`).join('');
  $('#quizContent').innerHTML = `<div class="quiz-head"><div><h2>Session complete</h2><p>Review every answer and explanation below.</p></div><button type="button" class="quiz-close" id="closeQuiz">Close ×</button></div>
    <div class="result-score"><strong>${score} / ${session.length}</strong><span>${Math.round(score / session.length * 100)}% accuracy · ${Object.keys(answers).length} attempted</span></div>
    <div class="result-list">${review}</div><div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap"><button type="button" class="btn btn-primary" id="againBtn">New session</button><button type="button" class="btn" id="doneBtn" style="background:#edf2f5;color:#344a60">Done</button></div>`;
  $('#closeQuiz').addEventListener('click', closeQuiz);
  $('#doneBtn').addEventListener('click', closeQuiz);
  $('#againBtn').addEventListener('click', () => { closeQuiz(); start(); });
}
function showLoadError(message) {
  const area = $('#subjectGrid');
  if (area) area.innerHTML = `<div role="alert" style="grid-column:1/-1;padding:18px;border:1px solid #f0c7c7;border-radius:12px;background:#fff7f7;color:#8c3030;line-height:1.6"><b>Practice questions could not be loaded.</b><br>${safe(message)}<br><small>Check that <code>adre-model-100-en.json</code> is in the same repository folder as <code>index.html</code>.</small></div>`;
  const startButton = $('#startBtn');
  if (startButton) startButton.disabled = true;
}
async function init() {
  try {
    const response = await fetch(BANK_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Question bank request returned ${response.status}.`);
    const data = await response.json();
    if (!data || !Array.isArray(data.questions) || data.questions.length !== 100) throw new Error('The question file is incomplete or has an unexpected format.');
    const valid = data.questions.every(q => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4 && typeof q.explanation === 'string' && q.subject);
    if (!valid) throw new Error('One or more questions have invalid options, answers or explanations.');
    bank = data.questions;
    renderSubjects(); renderProgress();
  } catch (error) {
    console.error('AxomPrep initialisation failed:', error);
    showLoadError(error.message || 'Please refresh and try again.');
  }
}

$$('.size-btn').forEach(button => button.addEventListener('click', () => {
  $$('.size-btn').forEach(item => item.classList.remove('active'));
  button.classList.add('active');
  setSize = Number(button.dataset.size);
}));
$('#startBtn')?.addEventListener('click', start);
$('#resetProgress')?.addEventListener('click', () => {
  if (window.confirm('Reset practice statistics saved on this device?')) {
    localStorage.removeItem('axomprep_progress'); renderProgress(); toast('Local practice statistics reset.');
  }
});
$('#menuToggle')?.addEventListener('click', () => {
  const nav = document.querySelector('.topbar nav');
  if (!nav) return;
  const isOpen = nav.dataset.open === 'true';
  nav.dataset.open = String(!isOpen);
  nav.style.display = isOpen ? '' : 'flex';
  nav.style.position = isOpen ? '' : 'absolute';
  nav.style.top = isOpen ? '' : '68px';
  nav.style.right = isOpen ? '' : '12px';
  nav.style.background = isOpen ? '' : '#fff';
  nav.style.padding = isOpen ? '' : '18px';
  nav.style.border = isOpen ? '' : '1px solid #e4eaf0';
  nav.style.borderRadius = isOpen ? '' : '10px';
  nav.style.flexDirection = isOpen ? '' : 'column';
});
if ($('#year')) $('#year').textContent = new Date().getFullYear();
init();
