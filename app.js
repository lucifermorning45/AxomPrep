'use strict';
const BANK_FILES = ['./adre-model-100-en.json', './adre-advanced-120-en.json'];
let bank = [], session = [], index = 0, answers = {}, flagged = new Set();
let timer = null, seconds = 0, mode = 'practice', setSize = 30, completed = false;
let heroPreviewTimer = null, heroPreviewIdx = 0;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle = (array) => {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const difficultyLabel = (d) => ({ easy: 'Easy', medium: 'Medium', hard: 'Hard', 'very hard': 'Very Hard' }[d] || 'Easy');

function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), 3200);
}

function normalizeQuestion(q, source, i) {
  if (!q || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length !== 4) return null;
  const answer = Number(q.answer);
  if (!Number.isInteger(answer) || answer < 0 || answer > 3) return null;

  const difficulty = String(q.difficulty || 'easy').toLowerCase().trim();
  const topic = String(q.topic || q.subject || 'General Studies').trim();
  let subject = String(q.subject || 'General Studies').trim();

  // Fix subject classification consistency across model and advanced files
  if (topic.toLowerCase() === 'assam geography') {
    subject = 'Assam Geography';
  }

  return {
    ...q,
    id: `${source}-${q.id || i}`,
    subject,
    topic,
    difficulty: ['easy', 'medium', 'hard', 'very hard'].includes(difficulty) ? difficulty : 'easy',
    questionType: String(q.questionType || 'single'),
    answer,
    options: q.options.map(String),
    explanation: String(q.explanation || 'Review the related topic and verify the key concept.'),
    exam: String(q.exam || 'ADRE')
  };
}

async function loadBank() {
  const results = await Promise.allSettled(
    BANK_FILES.map(async (url, i) => {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.questions)) throw new Error(`${url} has no questions array`);
      return data.questions.map((q, n) => normalizeQuestion(q, i === 0 ? 'starter' : 'advanced', n)).filter(Boolean);
    })
  );

  const loaded = results.filter(x => x.status === 'fulfilled').flatMap(x => x.value);
  const seenIds = new Set();
  const seenPrompts = new Set();

  bank = loaded.filter(q => {
    const normPrompt = q.question.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (seenIds.has(q.id) || seenPrompts.has(normPrompt)) return false;
    seenIds.add(q.id);
    seenPrompts.add(normPrompt);
    return true;
  });

  if (!bank.length) throw new Error('No valid questions were found in either question file.');

  const failures = results.filter(x => x.status === 'rejected');
  if (failures.length) console.warn('Some question files could not be loaded:', failures.map(x => x.reason));
}

function startHeroPreview() {
  const samples = bank.filter(q => q.subject.startsWith('Assam') && q.difficulty === 'easy').slice(0, 4);
  if (!samples.length) return;

  const renderSample = (idx) => {
    const item = samples[idx];
    const indexEl = $('#heroSampleIndex');
    const promptEl = $('#heroSamplePrompt');
    const optsEl = $('#heroSampleOptions');
    if (!indexEl || !promptEl || !optsEl) return;

    indexEl.textContent = `0${idx + 1} / 0${samples.length}`;
    promptEl.textContent = item.question;
    const wrongIdx = item.options.findIndex((_, i) => i !== item.answer);
    optsEl.innerHTML = `
      <div class="sample-answer"><span class="answer-check">✓</span> ${safe(item.options[item.answer])}</div>
      <div class="sample-option">${safe(item.options[wrongIdx >= 0 ? wrongIdx : 0])}</div>
    `;
  };

  renderSample(0);
  clearInterval(heroPreviewTimer);
  heroPreviewTimer = setInterval(() => {
    heroPreviewIdx = (heroPreviewIdx + 1) % samples.length;
    renderSample(heroPreviewIdx);
  }, 5500);
}

function progress() {
  try {
    return JSON.parse(localStorage.getItem('axomprep_progress_v2')) || { sessions: 0, answered: 0, best: 0 };
  } catch {
    return { sessions: 0, answered: 0, best: 0 };
  }
}

async function syncAttemptToCloud(score, total, attempted) {
  try {
    const client = window.axomAuth?.getClient?.();
    const user = await window.axomAuth?.getUser?.();
    if (!client || !user) return;

    await client.from('attempts').insert({
      user_id: user.id,
      answers,
      score,
      total,
      target_exam: $('#examSelect')?.value || 'ADRE',
      subject: $('#subjectSelect')?.value || 'All',
      mode,
      completed_at: new Date().toISOString()
    });
    await renderProgress();
  } catch (err) {
    console.warn('Cloud attempt sync skipped:', err);
  }
}

function saveProgress(score, total, attempted) {
  const p = progress();
  p.sessions++;
  p.answered += attempted;
  p.best = Math.max(p.best, Math.round((score / total) * 100));
  try {
    localStorage.setItem('axomprep_progress_v2', JSON.stringify(p));
  } catch (e) {
    console.warn('Progress could not be saved', e);
  }
  renderProgress();
  syncAttemptToCloud(score, total, attempted);
}

async function renderProgress() {
  const local = progress();
  let display = { ...local };
  const scopeLabel = $('#progressScopeLabel');

  try {
    const client = window.axomAuth?.getClient?.();
    const user = await window.axomAuth?.getUser?.();
    if (client && user) {
      const { data, error } = await client
        .from('attempts')
        .select('score,total,answers')
        .eq('user_id', user.id);

      if (!error && Array.isArray(data) && data.length > 0) {
        const cloudSessions = data.length;
        const cloudAnswered = data.reduce((sum, row) => sum + Object.keys(row.answers || {}).length, 0);
        const cloudBest = data.reduce((max, row) => {
          const pct = row.total > 0 ? Math.round((Number(row.score || 0) / row.total) * 100) : 0;
          return Math.max(max, pct);
        }, 0);

        display = {
          sessions: Math.max(local.sessions, cloudSessions),
          answered: Math.max(local.answered, cloudAnswered),
          best: Math.max(local.best, cloudBest)
        };
        if (scopeLabel) scopeLabel.textContent = 'ACCOUNT SYNCED';
      } else if (scopeLabel) {
        scopeLabel.textContent = 'ACCOUNT READY';
      }
    } else if (scopeLabel) {
      scopeLabel.textContent = 'THIS DEVICE';
    }
  } catch {
    if (scopeLabel) scopeLabel.textContent = 'THIS DEVICE';
  }

  $('#attemptCount').textContent = display.sessions;
  $('#answeredCount').textContent = display.answered;
  $('#bestScore').textContent = display.sessions ? `${display.best}%` : '—';
}

window.addEventListener('axomprep:authchange', () => {
  renderProgress();
});

function selectedPool() {
  const subject = $('#subjectSelect').value;
  const difficulty = $('#difficultySelect').value;
  const exam = $('#examSelect').value;
  return bank.filter(q =>
    (exam === 'ALL' || q.exam.toLowerCase() === 'adre') &&
    (subject === 'All' || q.subject === subject) &&
    (difficulty === 'all' || q.difficulty === difficulty)
  );
}

function updateAvailability() {
  if (!bank.length) return;
  const count = selectedPool().length;
  const actualSize = Math.min(setSize, count);
  $('#availableCount').textContent = `${count} questions match your filters`;
  $('#sizeHint').textContent = count === 0
    ? 'No questions available'
    : actualSize < setSize
      ? `${setSize} selected · using all ${actualSize} available`
      : `${setSize}-question set selected`;

  $$('.size-btn').forEach(b => {
    const n = Number(b.dataset.size);
    b.disabled = n > count;
    b.classList.toggle('active', n === setSize);
  });

  $('#startBtn').disabled = count === 0;
  $('#startBtn').innerHTML = count === 0
    ? 'No questions match these filters <span>—</span>'
    : `Start practice session (${actualSize} questions) <span>→</span>`;
}

function renderSubjects() {
  const subjects = [...new Set(bank.map(q => q.subject))].sort();
  const icons = {
    'Assam History': '🏛️',
    'Assam Geography': '🗺️',
    'Assam Culture': '🎭',
    'Indian Polity': '⚖️',
    'Indian History': '📜',
    'Indian Geography': '🌏',
    'Environment': '🌿',
    'General Science': '🔬',
    'Indian Economy': '📈',
    'Computer': '💻',
    'Mathematics': '➗',
    'Reasoning': '🧩',
    'English': '📖'
  };

  $('#subjectSelect').innerHTML = '<option value="All">All subjects (mixed)</option>' +
    subjects.map(s => `<option value="${safe(s)}">${safe(s)}</option>`).join('');

  $('#subjectGrid').innerHTML = subjects.map(s => `
    <button class="subject-card" type="button" data-subject="${safe(s)}">
      <span class="subject-icon">${icons[s] || '📘'}</span>
      <b>${safe(s)}</b>
      <span>${bank.filter(q => q.subject === s).length} questions · Select subject →</span>
    </button>
  `).join('');

  $$('.subject-card').forEach(b => b.addEventListener('click', () => {
    $('#subjectSelect').value = b.dataset.subject;
    updateAvailability();
    $('#practice').scrollIntoView({ behavior: 'smooth' });
    toast(`${b.dataset.subject} selected. Choose a set size and start.`);
  }));

  $('#bankCount').textContent = bank.length;
  const heroCount = $('#heroBankCount');
  if (heroCount) heroCount.textContent = bank.length;
  const heroLabel = $('#heroQuestionLabel');
  if (heroLabel) heroLabel.textContent = bank.length === 1 ? 'practice question' : 'practice questions';
}

function fmt(s) {
  return `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
}

function start() {
  const pool = selectedPool();
  if (!pool.length) {
    toast('No questions match these filters. Choose another subject or difficulty.');
    return;
  }
  session = shuffle(pool).slice(0, Math.min(setSize, pool.length));
  index = 0;
  answers = {};
  flagged = new Set();
  completed = false;
  mode = $('#modeSelect').value;
  seconds = mode === 'mock' ? session.length * 60 : 0;

  $('#quizModal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  clearInterval(timer);

  if (mode === 'mock') {
    timer = setInterval(() => {
      seconds--;
      const el = $('#timer');
      if (el) el.textContent = fmt(seconds);
      if (seconds <= 0) {
        finish(true);
        toast('Practice timer ended. Your answers have been submitted.');
      }
    }, 1000);
  }
  renderQuestion();
}

function navGrid() {
  return `
    <div class="quiz-side">
      <h4>QUESTION NAVIGATION</h4>
      <div class="nav-grid">
        ${session.map((q, i) => `
          <button type="button" class="nav-dot ${answers[i] !== undefined ? 'answered' : ''} ${flagged.has(i) ? 'flagged' : ''} ${i === index ? 'current' : ''}" data-jump="${i}" aria-label="Question ${i + 1}">${i + 1}</button>
        `).join('')}
      </div>
      <div class="legend"><span>Answered</span><span>Review</span></div>
      <div class="quiz-tools">
        <button type="button" class="small-btn" id="flagBtn">${flagged.has(index) ? 'Remove flag' : 'Mark for review'}</button>
        <button type="button" class="small-btn" id="clearBtn">Clear answer</button>
      </div>
    </div>
  `;
}

function renderQuestion() {
  if (!session.length) return;
  const q = session[index];
  const answered = answers[index] !== undefined;
  const showFeedback = mode === 'practice' && answered;

  const optionHtml = q.options.map((o, i) => {
    let cls = 'quiz-option';
    if (answered && answers[index] === i) cls += ' selected';
    if (showFeedback && i === q.answer) cls += ' correct';
    if (showFeedback && answers[index] === i && i !== q.answer) cls += ' wrong';
    return `<button type="button" class="${cls}" data-answer="${i}">${String.fromCharCode(65 + i)}. ${safe(o)}</button>`;
  }).join('');

  $('#quizContent').innerHTML = `
    <div class="quiz-head">
      <div>
        <h2 id="quizTitle">${safe($('#examSelect').selectedOptions[0].textContent)} · ${mode === 'mock' ? 'Mock Test' : 'Practice'}</h2>
        <p>${mode === 'mock' ? 'Answers and explanations appear after submission' : 'Instant answer feedback is enabled'} · ${session.length} questions</p>
      </div>
      <button type="button" class="quiz-close" id="closeQuiz">Close ×</button>
    </div>
    <div class="quiz-progress"><i style="width:${(index + 1) / session.length * 100}%"></i></div>
    <div class="quiz-meta">
      <span>Question ${index + 1} of ${session.length} · ${safe(q.subject)}</span>
      <span>${mode === 'mock' ? `<b class="quiz-timer" id="timer">${fmt(seconds)}</b>` : 'Untimed'}</span>
    </div>
    <div class="quiz-main">
      <div class="quiz-q-card">
        <div class="q-tags">
          <span class="q-tag">${safe(q.topic)}</span>
          <span class="q-tag difficulty">${difficultyLabel(q.difficulty)}</span>
          <span class="q-tag">${safe(q.questionType.replaceAll('_', ' '))}</span>
        </div>
        <div class="quiz-q">${index + 1}. ${safe(q.question)}</div>
        <div class="quiz-options">${optionHtml}</div>
        ${showFeedback ? `<div class="explanation"><b>${answers[index] === q.answer ? 'Correct answer.' : 'Review this one.'}</b> Correct option: ${String.fromCharCode(65 + q.answer)}. ${safe(q.options[q.answer])}<br>${safe(q.explanation)}</div>` : ''}
        <div class="quiz-nav">
          <button type="button" class="btn" id="prevBtn" ${index === 0 ? 'disabled' : ''} style="background:#e9eef2;color:#344a60">← Previous</button>
          <span style="font-size:10px;color:#8290a0">${Object.keys(answers).length} / ${session.length} answered</span>
          ${index === session.length - 1
            ? '<button type="button" class="btn btn-primary" id="submitBtn">Submit session</button>'
            : '<button type="button" class="btn btn-primary" id="nextBtn">Next question →</button>'}
        </div>
      </div>
      ${navGrid()}
    </div>
  `;

  $('#closeQuiz').onclick = () => closeQuiz(true);
  $$('[data-answer]').forEach(b => b.onclick = () => { answers[index] = Number(b.dataset.answer); renderQuestion(); });
  $$('[data-jump]').forEach(b => b.onclick = () => { index = Number(b.dataset.jump); renderQuestion(); });
  $('#prevBtn').onclick = () => { if (index > 0) { index--; renderQuestion(); } };
  const next = $('#nextBtn');
  if (next) next.onclick = () => { index++; renderQuestion(); };
  const submit = $('#submitBtn');
  if (submit) submit.onclick = () => finish(false);
  $('#flagBtn').onclick = () => { if (flagged.has(index)) flagged.delete(index); else flagged.add(index); renderQuestion(); };
  $('#clearBtn').onclick = () => { delete answers[index]; renderQuestion(); };
}

function closeQuiz(confirmExit = false) {
  if (confirmExit && !completed && session.length && !confirm('Exit this session? Your unfinished answers will not be added to progress.')) return;
  clearInterval(timer);
  $('#quizModal').classList.add('hidden');
  document.body.style.overflow = '';
}

function finish(auto = false) {
  if (completed) return;
  const unanswered = session.length - Object.keys(answers).length;
  if (!auto && unanswered > 0 && !confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`)) return;

  completed = true;
  clearInterval(timer);
  const score = session.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  const attempted = Object.keys(answers).length;
  saveProgress(score, session.length, attempted);

  const review = session.map((q, i) => {
    const correct = answers[i] === q.answer;
    return `
      <article class="result-item">
        <b>${i + 1}. ${safe(q.question)}</b>
        <div class="${correct ? 'review-good' : 'review-bad'}">${correct ? 'Correct' : 'Incorrect / not attempted'}</div>
        <div>Your answer: ${answers[i] === undefined ? 'Not attempted' : safe(q.options[answers[i]])}</div>
        <div><strong>Correct answer: ${safe(q.options[q.answer])}</strong></div>
        <div style="color:#718195;margin-top:5px">${safe(q.explanation)}</div>
      </article>
    `;
  }).join('');

  $('#quizContent').innerHTML = `
    <div class="quiz-head">
      <div><h2>Session complete</h2><p>${mode === 'mock' ? 'Mock test submitted.' : 'Practice session completed.'} Review each answer and explanation.</p></div>
      <button type="button" class="quiz-close" id="closeResults">Close ×</button>
    </div>
    <div class="result-score"><strong>${score} / ${session.length}</strong><span>${Math.round(score / session.length * 100)}% accuracy · ${attempted} attempted · ${session.length - attempted} unanswered</span></div>
    <div class="result-list">${review}</div>
    <div class="quiz-tools">
      <button type="button" class="btn btn-primary" id="againBtn">New session</button>
      <button type="button" class="btn" id="doneBtn" style="background:#e9eef2;color:#344a60">Done</button>
    </div>
  `;

  $('#closeResults').onclick = () => closeQuiz();
  $('#doneBtn').onclick = () => closeQuiz();
  $('#againBtn').onclick = () => { closeQuiz(); start(); };
}

async function init() {
  try {
    await loadBank();
    renderSubjects();
    startHeroPreview();
    await renderProgress();
    updateAvailability();
  } catch (e) {
    console.error(e);
    $('#availableCount').textContent = 'Question bank could not be loaded';
    $('#startBtn').disabled = true;
    $('#startBtn').textContent = 'Question bank unavailable';
    const status = $('#bankStatus');
    if (status) status.textContent = 'Question bank temporarily unavailable';
    toast('Question bank failed to load. Please refresh and try again.');
  }
}

$$('.size-btn').forEach(b => b.addEventListener('click', () => {
  if (b.disabled) return;
  setSize = Number(b.dataset.size);
  updateAvailability();
}));
$('#examSelect').addEventListener('change', updateAvailability);
$('#difficultySelect').addEventListener('change', updateAvailability);
$('#subjectSelect').addEventListener('change', updateAvailability);
$('#startBtn').addEventListener('click', start);

$('#resetProgress').addEventListener('click', () => {
  if (confirm('Reset practice statistics saved on this device?')) {
    localStorage.removeItem('axomprep_progress_v2');
    renderProgress();
    toast('Practice statistics reset.');
  }
});

const menuToggle = $('#menuToggle'), mainNav = $('#mainNav');
function closeMenu() {
  mainNav.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Open navigation');
}
menuToggle.addEventListener('click', () => {
  const open = mainNav.classList.toggle('is-open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
mainNav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeMenu();
    const quizModal = $('#quizModal');
    if (quizModal && !quizModal.classList.contains('hidden')) {
      closeQuiz(true);
    }
  }
});

const revealObserver = typeof IntersectionObserver !== 'undefined'
  ? new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    }), { threshold: 0.12 })
  : null;

document.querySelectorAll('[data-reveal]').forEach(el => {
  if (revealObserver) revealObserver.observe(el);
  else el.classList.add('is-visible');
});

$('#year').textContent = new Date().getFullYear();
init();
