'use strict';
const BANK_FILES = [
  { url: './adre-model-100-en.json', prefix: 'starter' },
  { url: './adre-advanced-120-en.json', prefix: 'advanced' },
  { url: './assam-pyq-pack-en.json', prefix: 'pyq' },
  { url: './assam-history-pack-en.json', prefix: 'history' },
  { url: './assam-geography-env-pack-en.json', prefix: 'geo' },
  { url: './assam-culture-lit-econ-pack-en.json', prefix: 'culture' },
  { url: './indian-history-polity-pack-en.json', prefix: 'ihp' },
  { url: './indian-geography-science-pack-en.json', prefix: 'igsc' },
  { url: './assam-history-deep-dive-pack-en.json', prefix: 'ahd' },
  { url: './modern-assam-polity-pack-en.json', prefix: 'map' },
  { url: './indian-history-deep-dive-pack-en.json', prefix: 'ihd' },
  { url: './assam-mega-pack-en.json', prefix: 'mb9' },
  { url: './reasoning-english-quant-pack-en.json', prefix: 'b10' },
  { url: './assam-polity-history-high-yield-pack-en.json', prefix: 'b11' },
  { url: './assam-ne-gs-high-yield-pack-en.json', prefix: 'b12' },
  { url: './assam-adre-final-mix-pack-en.json', prefix: 'b13' },
  { url: './national-gs-english-power-pack-en.json', prefix: 'b14' },
  { url: './adre-assam-culture-200-en.json', prefix: 'culture200' },
  { url: './adre-assam-culture-combined.json', prefix: 'culturecomb1' }
];
const STORAGE_PROGRESS = 'axomprep_progress_v2';
const STORAGE_SAVED = 'axomprep_saved_ids_v1';
const STORAGE_SUBJECT_STATS = 'axomprep_subject_stats_v1';
const STORAGE_ATTEMPTED = 'axomprep_attempted_ids_v1';
const STORAGE_MISTAKES = 'axomprep_mistake_ids_v1';
const STORAGE_THEME = 'axomprep_theme_v1';
const STORAGE_STREAK = 'axomprep_streak_v1';
const STORAGE_HISTORY = 'axomprep_history_v1';
const STORAGE_DAILY = 'axomprep_daily_v1';
let isDailySession = false;

let bank = [], session = [], index = 0, answers = {}, flagged = new Set();
let timer = null, seconds = 0, mode = 'practice', setSize = 20, completed = false;
let heroSamples = [], heroSampleIdx = 0, heroAnswered = null;
let activeSubjectCat = 'all';
let focusMode = false;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (array) => {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const difficultyLabel = (d) => ({ easy: 'Easy', medium: 'Medium', hard: 'Hard', 'very hard': 'Very Hard' }[d] || 'Easy');

function applyTheme(isDark) {
  document.body.classList.toggle('dark-mode', isDark);
  const btn = $('#themeToggle');
  if (btn) btn.textContent = isDark ? '☀️' : '🌙';
}

function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => el.classList.remove('show'), 3200);
}

/* Saved / Bookmarked Questions */
function getSavedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_SAVED)) || []);
  } catch {
    return new Set();
  }
}
function toggleSavedId(id) {
  const saved = getSavedIds();
  if (saved.has(id)) {
    saved.delete(id);
    toast('Removed from saved revision deck.');
  } else {
    saved.add(id);
    toast('★ Saved to your revision deck.');
  }
  try {
    localStorage.setItem(STORAGE_SAVED, JSON.stringify([...saved]));
  } catch {}
  updateSavedUI();
}
function updateSavedUI() {
  const count = bank.length ? bank.filter(q => getSavedIds().has(q.id)).length : getSavedIds().size;
  const statEl = $('#savedStatCount');
  const btnEl = $('#startSavedBtn');
  const btnCountEl = $('#savedBtnCount');
  if (statEl) statEl.textContent = `${count} saved`;
  if (btnCountEl) btnCountEl.textContent = count;
  if (btnEl) btnEl.hidden = count === 0;
}

/* Mistake Notebook */
function getMistakeIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_MISTAKES)) || []);
  } catch {
    return new Set();
  }
}
function recordMistakes(sessionQuestions, sessionAnswers) {
  const mistakes = getMistakeIds();
  sessionQuestions.forEach((q, i) => {
    if (sessionAnswers[i] === undefined) return;
    if (sessionAnswers[i] !== q.answer) {
      mistakes.add(q.id);
    } else if (mistakes.has(q.id)) {
      mistakes.delete(q.id);
    }
  });
  try {
    localStorage.setItem(STORAGE_MISTAKES, JSON.stringify([...mistakes]));
  } catch {}
  updateMistakesUI();
}
function updateMistakesUI() {
  const count = bank.length ? bank.filter(q => getMistakeIds().has(q.id)).length : getMistakeIds().size;
  const btnEl = $('#startMistakesBtn');
  const countEl = $('#mistakesBtnCount');
  if (countEl) countEl.textContent = count;
  if (btnEl) btnEl.hidden = count === 0;
}

/* Subject Mastery Tracking */
function getSubjectStats() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_SUBJECT_STATS)) || {};
  } catch {
    return {};
  }
}
function recordSubjectStats(sessionQuestions, sessionAnswers) {
  const stats = getSubjectStats();
  sessionQuestions.forEach((q, i) => {
    if (sessionAnswers[i] === undefined) return;
    if (!stats[q.subject]) stats[q.subject] = { attempted: 0, correct: 0 };
    stats[q.subject].attempted += 1;
    if (sessionAnswers[i] === q.answer) stats[q.subject].correct += 1;
  });
  try {
    localStorage.setItem(STORAGE_SUBJECT_STATS, JSON.stringify(stats));
  } catch {}
}

/* Track Attempted Questions (No-Repeat Sessions) */
function getAttemptedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_ATTEMPTED)) || []);
  } catch {
    return new Set();
  }
}

function recordAttemptedIds(sessionQuestions, sessionAnswers) {
  const attempted = getAttemptedIds();
  sessionQuestions.forEach((q, i) => {
    if (sessionAnswers[i] !== undefined) attempted.add(q.id);
  });
  try {
    localStorage.setItem(STORAGE_ATTEMPTED, JSON.stringify([...attempted]));
  } catch {}
}

function pickFreshQuestions(pool, count, label = 'this selection') {
  const attempted = getAttemptedIds();
  const unseen = pool.filter(q => !attempted.has(q.id));

  if (unseen.length >= count) {
    return shuffle(unseen).slice(0, count);
  }

  if (unseen.length > 0 && unseen.length < count) {
    const seen = pool.filter(q => attempted.has(q.id));
    toast(`Showing the last ${unseen.length} new question(s) + ${count - unseen.length} revision question(s).`);
    return [...shuffle(unseen), ...shuffle(seen).slice(0, Math.min(count - unseen.length, seen.length))];
  }

  pool.forEach(q => attempted.delete(q.id));
  try {
    localStorage.setItem(STORAGE_ATTEMPTED, JSON.stringify([...attempted]));
  } catch {}
  toast(`🎉 You've completed all questions in ${label}! Starting a fresh revision cycle.`);
  return shuffle(pool).slice(0, Math.min(count, pool.length));
}

function normalizeQuestion(q, source, i) {
  if (!q || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length !== 4) return null;
  const answer = Number(q.answer);
  if (!Number.isInteger(answer) || answer < 0 || answer > 3) return null;

  const difficulty = String(q.difficulty || 'easy').toLowerCase().trim();
  const topic = String(q.topic || q.subject || 'General Studies').trim();
  let subject = String(q.subject || 'General Studies').trim();
  if (topic.toLowerCase() === 'assam geography') subject = 'Assam Geography';

  return {
    ...q,
    id: `${source}-${q.id || i}`,
    subject,
    topic,
    difficulty: ['easy', 'medium', 'hard', 'very hard'].includes(difficulty) ? difficulty : 'easy',
    questionType: String(q.questionType || 'single'),
    priority: q.priority || 'standard',
    examTag: q.examTag || '',
    answer,
    options: q.options.map(String),
    explanation: String(q.explanation || 'Review the related topic and verify the key concept.'),
    exam: String(q.exam || 'ADRE')
  };
}

async function loadBank() {
  const results = await Promise.allSettled(
    BANK_FILES.map(async (entry) => {
      const response = await fetch(entry.url);
      if (!response.ok) throw new Error(`${entry.url} returned ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.questions)) throw new Error(`${entry.url} has no questions array`);
      return data.questions.map((q, n) => normalizeQuestion(q, entry.prefix, n)).filter(Boolean);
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

  if (!bank.length) throw new Error('No valid questions were found in the question files.');

  const failures = results.filter(x => x.status === 'rejected');
  if (failures.length) console.warn('Some question files could not be loaded:', failures.map(x => x.reason));
}

/* Interactive Hero Mini-Quiz */
function initHeroMiniQuiz() {
  heroSamples = shuffle(bank.filter(q => q.subject.startsWith('Assam') && q.difficulty === 'easy')).slice(0, 4);
  if (!heroSamples.length) heroSamples = bank.slice(0, 4);
  heroSampleIdx = 0;
  heroAnswered = null;
  renderHeroSample();
}

function renderHeroSample() {
  if (!heroSamples.length) return;
  const item = heroSamples[heroSampleIdx];
  $('#heroSampleSubject').textContent = item.subject.toUpperCase();
  $('#heroSampleIndex').textContent = `0${heroSampleIdx + 1} / 0${heroSamples.length}`;
  $('#heroSamplePrompt').textContent = item.question;

  const optsEl = $('#heroSampleOptions');
  optsEl.innerHTML = item.options.map((opt, idx) => {
    let cls = 'hero-opt-btn';
    if (heroAnswered !== null) {
      if (idx === item.answer) cls += ' is-correct';
      else if (idx === heroAnswered) cls += ' is-wrong';
    }
    return `<button type="button" class="${cls}" data-hero-opt="${idx}">${String.fromCharCode(65 + idx)}. ${safe(opt)}</button>`;
  }).join('');

  const fbEl = $('#heroSampleFeedback');
  if (heroAnswered !== null) {
    fbEl.hidden = false;
    const right = heroAnswered === item.answer;
    fbEl.innerHTML = `<strong>${right ? '✓ Correct!' : '✗ Not quite.'}</strong> ${safe(item.explanation)}`;
  } else {
    fbEl.hidden = true;
    fbEl.textContent = '';
  }

  $$('[data-hero-opt]').forEach(btn => {
    btn.addEventListener('click', () => {
      heroAnswered = Number(btn.dataset.heroOpt);
      renderHeroSample();
    });
  });
}

/* Progress & Cloud Sync */
function progress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_PROGRESS)) || { sessions: 0, answered: 0, best: 0 };
  } catch {
    return { sessions: 0, answered: 0, best: 0 };
  }
}

async function syncAttemptToCloud(score, total) {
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
    localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(p));
  } catch {}
  recordSubjectStats(session, answers);
  recordAttemptedIds(session, answers);
  recordMistakes(session, answers);
  renderSubjects();
  renderProgress();
  updateAvailability();
  syncAttemptToCloud(score, total);
}

function todayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function seededShuffle(array, seedStr) {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getStreak() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_STREAK)) || { count: 0, lastDate: '' };
  } catch {
    return { count: 0, lastDate: '' };
  }
}

function updateStreakOnSession() {
  const today = todayKey();
  const cur = getStreak();
  if (cur.lastDate === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

  const nextCount = cur.lastDate === yKey ? cur.count + 1 : 1;
  const next = { count: nextCount, lastDate: today };
  try { localStorage.setItem(STORAGE_STREAK, JSON.stringify(next)); } catch {}
  renderStreakAndDaily();
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_HISTORY)) || [];
  } catch {
    return [];
  }
}

function recordSessionHistory(title, score, total, pct) {
  const list = getHistory();
  list.unshift({
    title: title || 'ADRE Practice',
    score,
    total,
    pct,
    date: todayKey()
  });
  try { localStorage.setItem(STORAGE_HISTORY, JSON.stringify(list.slice(0, 5))); } catch {}
  renderHistory();
}

function isDailyCompleted() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_DAILY) || '{}');
    return saved.date === todayKey() && Boolean(saved.done);
  } catch {
    return false;
  }
}

function markDailyCompleted() {
  try {
    localStorage.setItem(STORAGE_DAILY, JSON.stringify({ date: todayKey(), done: true }));
  } catch {}
  renderStreakAndDaily();
}

function renderStreakAndDaily() {
  const streak = getStreak();
  const badge = $('#streakBadge');
  if (badge) badge.textContent = `${streak.count}d streak`;

  const done = isDailyCompleted();
  const status = $('#dailyChallengeStatus');
  const btn = $('#dailyChallengeBtn');
  if (status) status.textContent = done ? 'Completed for today' : '10 mixed questions · same set today';
  if (btn) btn.textContent = done ? 'Replay' : 'Start Daily';
}

function renderHistory() {
  const box = $('#recentHistoryList');
  if (!box) return;
  const list = getHistory();
  if (!list.length) {
    box.innerHTML = '<span style="color:#9eb2c4">No sessions recorded yet.</span>';
    return;
  }
  box.innerHTML = list.map(item => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:rgba(255,255,255,0.07)">
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${safe(item.title)}</span>
      <strong style="color:#f4cb6b;flex-shrink:0">${item.score}/${item.total} (${item.pct}%)</strong>
    </div>
  `).join('');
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

window.addEventListener('axomprep:authchange', () => renderProgress());

function selectedPool() {
  const subject = $('#subjectSelect').value;
  const difficulty = $('#difficultySelect').value;
  const exam = $('#examSelect').value;
  const pyqOnly = Boolean($('#pyqOnlyToggle')?.checked);
  const term = ($('#bankSearchInput')?.value || '').trim().toLowerCase();

  return bank.filter(q => {
    if (exam !== 'ALL' && q.exam.toLowerCase() !== 'adre') return false;
    if (subject !== 'All' && q.subject !== subject) return false;
    if (difficulty !== 'all' && q.difficulty !== difficulty) return false;
    if (pyqOnly && q.priority !== 'pyq') return false;
    if (term) {
      const hay = `${q.question} ${q.topic} ${q.subject} ${q.examTag}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });
}

function updateAvailability() {
  if (!bank.length) return;
  const pool = selectedPool();
  const count = pool.length;
  const freshCount = pool.filter(q => !getAttemptedIds().has(q.id)).length;
  const actualSize = Math.min(setSize, count);
  $('#availableCount').textContent = `${count} questions match your filters · ${freshCount} new`;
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
    : `Start ${mode === 'mock' ? 'Mock Test' : 'Practice'} (${actualSize} Qs) <span>→</span>`;
}

function renderSubjects() {
  const subjects = [...new Set(bank.map(q => q.subject))].sort();
  const stats = getSubjectStats();
  const icons = {
    'Assam History': '🏛️',
    'Assam Geography': '🗺️',
    'Assam Culture': '🎭',
    'Assam Current Affairs': '📰',
    'India Current Affairs': '🗞️',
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

  const CAT_MAP = {
    assam: ['Assam History', 'Assam Geography', 'Assam Culture', 'Assam Current Affairs'],
    gs: ['Indian History', 'Indian Polity', 'Indian Geography', 'Indian Economy', 'Environment', 'General Science', 'India Current Affairs'],
    aptitude: ['Computer', 'Mathematics', 'Reasoning', 'English']
  };
  const visibleSubjects = activeSubjectCat === 'all'
    ? subjects
    : subjects.filter(s => (CAT_MAP[activeSubjectCat] || []).includes(s));

  const currentSelect = $('#subjectSelect').value || 'All';
  $('#subjectSelect').innerHTML = '<option value="All">All subjects (mixed)</option>' +
    subjects.map(s => `<option value="${safe(s)}">${safe(s)}</option>`).join('');
  $('#subjectSelect').value = currentSelect;

  $('#subjectGrid').innerHTML = visibleSubjects.map(s => {
    const subjQuestions = bank.filter(q => q.subject === s);
    const totalQ = subjQuestions.length;
    const attemptedIds = getAttemptedIds();
    const doneQ = subjQuestions.filter(q => attemptedIds.has(q.id)).length;
    const leftQ = totalQ - doneQ;
    const st = stats[s];
    const acc = st && st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : null;
    const isComplete = totalQ > 0 && doneQ >= totalQ;
    const pillText = isComplete
      ? `✓ Completed${acc !== null ? ` · ${acc}%` : ''}`
      : doneQ > 0
        ? `${doneQ}/${totalQ} done · ${acc}%`
        : `${totalQ} Qs`;
    const ctaText = isComplete
      ? 'Revise completed subject →'
      : `Start ${Math.min(15, leftQ)}-question drill →`;

    return `
      <button class="subject-card" type="button" data-subject="${safe(s)}">
        <div class="subject-card-top">
          <span class="subject-icon">${icons[s] || '📘'}</span>
          <span class="subject-pill">${pillText}</span>
        </div>
        <b>${safe(s)}</b>
        <div class="subject-meter"><i style="width:${totalQ > 0 ? Math.round((doneQ / totalQ) * 100) : 0}%"></i></div>
        <span class="subject-cta-text">${ctaText}</span>
      </button>
    `;
  }).join('');

  $$('.subject-card').forEach(b => b.addEventListener('click', () => {
    const subj = b.dataset.subject;
    $('#subjectSelect').value = subj;
    setSize = 20;
    mode = 'practice';
    syncModePills();
    updateAvailability();
    const pool = bank.filter(q => q.subject === subj);
    launchSession(pickFreshQuestions(pool, Math.min(15, pool.length), subj), `${subj} · Quick Drill`, 'practice');
  }));

  $('#bankCount').textContent = bank.length;
  const heroInline = $('#heroInlineCount');
  if (heroInline) heroInline.textContent = bank.length;
}

function fmt(s) {
  return `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, '0')}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
}

function launchSession(questionList, titleText, sessionMode) {
  if (!questionList.length) {
    toast('No questions available for this selection.');
    return;
  }
  session = questionList;
  session._customTitle = titleText;
  index = 0;
  answers = {};
  flagged = new Set();
  completed = false;
  isDailySession = false;
  mode = sessionMode;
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

function start() {
  const pool = selectedPool();
  if (!pool.length) {
    toast('No questions match these filters. Choose another subject or difficulty.');
    return;
  }
  const chosen = pickFreshQuestions(pool, Math.min(setSize, pool.length), 'these filters');
  launchSession(chosen, 'ADRE Practice', mode);
}

function navGrid() {
  return `
    <div class="quiz-side">
      <h4>QUESTION NAVIGATOR</h4>
      <div class="nav-grid">
        ${session.map((q, i) => `
          <button type="button" class="nav-dot ${answers[i] !== undefined ? 'answered' : ''} ${flagged.has(i) ? 'flagged' : ''} ${i === index ? 'current' : ''}" data-jump="${i}" aria-label="Question ${i + 1}">${i + 1}</button>
        `).join('')}
      </div>
      <div class="legend"><span>Answered</span><span>Review</span></div>
      <div class="quiz-tools">
        <button type="button" class="small-btn" id="flagBtn">${flagged.has(index) ? '⚑ Unflag' : '⚐ Flag'}</button>
        <button type="button" class="small-btn" id="clearBtn">Clear</button>
      </div>
    </div>
  `;
}

function renderQuestion() {
  if (!session.length) return;
  const q = session[index];
  const answered = answers[index] !== undefined;
  const showFeedback = mode === 'practice' && answered;
  const isSaved = getSavedIds().has(q.id);

  const priorityBadge = q.priority === 'pyq'
    ? `<span class="q-tag pyq-tag">🏆 PYQ · ${safe(q.examTag || 'Previous Year')}</span>`
    : q.priority === 'high'
      ? `<span class="q-tag high-tag">🔥 High-Yield</span>`
      : '';

  const optionHtml = q.options.map((o, i) => {
    let cls = 'quiz-option';
    if (answered && answers[index] === i) cls += ' selected';
    if (showFeedback && i === q.answer) cls += ' correct';
    if (showFeedback && answers[index] === i && i !== q.answer) cls += ' wrong';
    return `<button type="button" class="${cls}" data-answer="${i}"><span class="opt-key">${String.fromCharCode(65 + i)}</span><span>${safe(o)}</span></button>`;
  }).join('');

  $('#quizContent').innerHTML = `
    <div class="quiz-head">
      <div>
        <h2 id="quizTitle">${safe(session._customTitle || 'ADRE Practice')}</h2>
        <p>${mode === 'mock' ? 'Answers & explanations unlock after submission' : 'Instant answer feedback enabled'} · ${session.length} questions</p>
      </div>
      <button type="button" class="quiz-close" id="closeQuiz">Close ×</button>
    </div>
    <div class="quiz-progress"><i style="width:${(index + 1) / session.length * 100}%"></i></div>
    <div class="quiz-meta">
      <span>Question <b>${index + 1}</b> of ${session.length} · ${safe(q.subject)}</span>
      <span>${mode === 'mock' ? `<b class="quiz-timer" id="timer">${fmt(seconds)}</b>` : 'Untimed'}</span>
    </div>
    <div class="quiz-main ${focusMode ? 'focus-mode' : ''}">
      <div class="quiz-q-card">
        <div class="q-card-header">
          <div class="q-tags">
            <span class="q-tag">${safe(q.topic)}</span>
            <span class="q-tag difficulty">${difficultyLabel(q.difficulty)}</span>
            ${priorityBadge}
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="focus-btn ${focusMode ? 'active' : ''}" id="focusBtn">${focusMode ? 'Show Nav' : 'Focus'}</button>
            <button type="button" class="bookmark-btn ${isSaved ? 'is-saved' : ''}" id="bookmarkBtn">
              ${isSaved ? '★ Saved' : '☆ Save'}
            </button>
          </div>
        </div>
        <div class="quiz-q">${index + 1}. ${safe(q.question)}</div>
        <div class="quiz-options">${optionHtml}</div>
        ${showFeedback ? `<div class="explanation"><b>${answers[index] === q.answer ? '✓ Correct!' : '✗ Incorrect.'}</b> Answer: <b>${String.fromCharCode(65 + q.answer)}. ${safe(q.options[q.answer])}</b><br>${safe(q.explanation)}</div>` : ''}
        <div class="quiz-nav">
          <button type="button" class="btn" id="prevBtn" ${index === 0 ? 'disabled' : ''} style="background:transparent;color:#344a60;border:1.5px solid #cfd9e3">← Prev</button>
          <span style="font-size:12px;color:#657687;font-weight:700">${Object.keys(answers).length} / ${session.length} answered</span>
          ${index === session.length - 1
            ? '<button type="button" class="btn btn-gold" id="submitBtn">Submit session ✓</button>'
            : '<button type="button" class="btn btn-gold" id="nextBtn">Next →</button>'}
        </div>
      </div>
      ${navGrid()}
    </div>
  `;

  $('#closeQuiz').onclick = () => closeQuiz(true);
  $('#focusBtn').onclick = () => { focusMode = !focusMode; renderQuestion(); };
  $('#bookmarkBtn').onclick = () => { toggleSavedId(q.id); renderQuestion(); };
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
  if (confirmExit && !completed && session.length && !confirm('Exit this session? Your unfinished answers will not be saved.')) return;
  clearInterval(timer);
  $('#quizModal').classList.add('hidden');
  document.body.style.overflow = '';
}

function finish(auto = false) {
  if (completed) return;
  const unanswered = session.length - Object.keys(answers).length;
  if (!auto && unanswered > 0 && !confirm(`You have ${unanswered} unanswered question(s). Submit anyway?`)) return;

  const wasDaily = isDailySession;
  completed = true;
  clearInterval(timer);
  const correctCount = session.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  const attempted = Object.keys(answers).length;
  const wrongCount = Math.max(0, attempted - correctCount);
  const penaltyRate = mode === 'mock' ? Number($('#negSelect')?.value || 0) : 0;
  const penalty = +(wrongCount * penaltyRate).toFixed(2);
  const netScore = Math.max(0, +(correctCount - penalty).toFixed(2));
  const pct = Math.round((correctCount / session.length) * 100);
  const wrongQuestions = session.filter((q, i) => answers[i] !== q.answer);

  saveProgress(correctCount, session.length, attempted);
  updateStreakOnSession();
  recordSessionHistory(session._customTitle, correctCount, session.length, pct);
  if (wasDaily) {
    markDailyCompleted();
    isDailySession = false;
  }

  const subjMap = {};
  session.forEach((q, i) => {
    if (!subjMap[q.subject]) subjMap[q.subject] = { total: 0, right: 0 };
    subjMap[q.subject].total += 1;
    if (answers[i] === q.answer) subjMap[q.subject].right += 1;
  });
  const subjBreakdownHtml = Object.entries(subjMap).map(([subj, st]) => {
    const sPct = Math.round((st.right / st.total) * 100);
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 12px;border-radius:9px;border:1px solid var(--line);background:var(--white);font-size:13px"><b>${safe(subj)}</b><span>${st.right}/${st.total} (${sPct}%)</span></div>`;
  }).join('');

  const radius = 34;
  const circ = +(2 * Math.PI * radius).toFixed(2);
  const offset = +(circ * (1 - pct / 100)).toFixed(2);

  const review = session.map((q, i) => {
    const correct = answers[i] === q.answer;
    const saved = getSavedIds().has(q.id);
    return `
      <article class="result-item">
        <div class="result-item-top">
          <b>${i + 1}. ${safe(q.question)}</b>
          <button type="button" class="bookmark-btn ${saved ? 'is-saved' : ''}" data-review-save="${safe(q.id)}">${saved ? '★ Saved' : '☆ Save'}</button>
        </div>
        <div class="${correct ? 'review-good' : 'review-bad'}">${correct ? '✓ Correct' : '✗ Incorrect / not attempted'}</div>
        <div>Your answer: ${answers[i] === undefined ? 'Not attempted' : safe(q.options[answers[i]])}</div>
        <div><strong>Correct answer: ${safe(q.options[q.answer])}</strong></div>
        <div style="color:#5c6d7f;margin-top:6px">${safe(q.explanation)}</div>
      </article>
    `;
  }).join('');

  $('#quizContent').innerHTML = `
    <div class="quiz-head">
      <div><h2>Session complete</h2><p>${mode === 'mock' ? 'Mock test submitted.' : 'Practice session completed.'} Review each answer below.</p></div>
      <button type="button" class="quiz-close" id="closeResults">Close ×</button>
    </div>
    <div class="result-score">
      <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true" style="flex-shrink:0">
        <circle cx="42" cy="42" r="${radius}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="7"></circle>
        <circle cx="42" cy="42" r="${radius}" fill="none" stroke="#f4c451" stroke-width="7" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" transform="rotate(-90 42 42)"></circle>
        <text x="42" y="47" text-anchor="middle" fill="#ffffff" font-size="16" font-weight="800">${pct}%</text>
      </svg>
      <div>
        <strong>${mode === 'mock' && penaltyRate > 0 ? `${netScore} / ${session.length}` : `${correctCount} / ${session.length}`}</strong>
        <span>${pct}% accuracy · ${correctCount} right · ${wrongCount} wrong · ${unanswered} blank${mode === 'mock' && penaltyRate > 0 ? ` · -${penalty} penalty` : ''}</span>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:16px">${subjBreakdownHtml}</div>
    <div class="result-list">${review}</div>
    <div class="quiz-tools" style="margin-top:18px">
      ${wrongQuestions.length ? `<button type="button" class="btn btn-mistakes" id="retryWrongBtn">↺ Retry wrong (${wrongQuestions.length})</button>` : ''}
      <button type="button" class="btn btn-gold" id="againBtn">New session →</button>
      <button type="button" class="btn btn-share" id="shareScoreBtn">↗ Share Score</button>
      <button type="button" class="btn" id="doneBtn" style="background:transparent;color:#344a60;border:1.5px solid #cfd9e3">Done</button>
    </div>
  `;

  $$('[data-review-save]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.reviewSave;
      toggleSavedId(id);
      const nowSaved = getSavedIds().has(id);
      btn.classList.toggle('is-saved', nowSaved);
      btn.textContent = nowSaved ? '★ Saved' : '☆ Save';
    };
  });

  $('#retryWrongBtn')?.addEventListener('click', () => {
    launchSession(shuffle(wrongQuestions), 'Retry Wrong Answers', 'practice');
  });
  $('#closeResults').onclick = () => closeQuiz();
  $('#doneBtn').onclick = () => closeQuiz();
  $('#againBtn').onclick = () => { closeQuiz(); start(); };
  $('#shareScoreBtn').onclick = () => {
    const title = session._customTitle || 'AxomPrep Quiz';
    const scoreLine = mode === 'mock' && penaltyRate > 0
      ? `Net ${netScore}/${session.length} (${correctCount} right, -${penalty} penalty)`
      : `${correctCount}/${session.length} (${pct}%)`;
    const text = `I scored ${scoreLine} on ${title} on AxomPrep!\nhttps://lucifermorning45.github.io/AxomPrep/`;
    if (navigator.share) {
      navigator.share({ title: 'AxomPrep Score', text }).catch(() => {});
    } else if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('Score copied! Paste it in WhatsApp or Telegram.'));
    } else {
      toast('Copy failed — take a screenshot to share!');
    }
  };
}

function syncModePills() {
  $$('#modePills .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

async function init() {
  try {
    await loadBank();
    renderSubjects();
    initHeroMiniQuiz();
    updateSavedUI();
    updateMistakesUI();
    renderStreakAndDaily();
    renderHistory();
    await renderProgress();
    updateAvailability();
  } catch (e) {
    console.error(e);
    $('#availableCount').textContent = 'Question bank could not be loaded';
    $('#startBtn').disabled = true;
    $('#startBtn').textContent = 'Question bank unavailable';
    toast('Question bank failed to load. Please refresh and try again.');
  }
}

/* Controls & Listeners */
$$('#modePills .seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    mode = btn.dataset.mode;
    syncModePills();
    updateAvailability();
  });
});

$$('.size-btn').forEach(b => b.addEventListener('click', () => {
  if (b.disabled) return;
  setSize = Number(b.dataset.size);
  updateAvailability();
}));

$$('#subjectTabs .tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activeSubjectCat = btn.dataset.cat;
    $$('#subjectTabs .tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    renderSubjects();
  });
});

$('#examSelect').addEventListener('change', updateAvailability);
$('#difficultySelect').addEventListener('change', updateAvailability);
$('#subjectSelect').addEventListener('change', updateAvailability);
$('#bankSearchInput')?.addEventListener('input', updateAvailability);
$('#pyqOnlyToggle')?.addEventListener('change', updateAvailability);
$('#negSelect')?.addEventListener('change', () => {
  if (mode === 'mock') updateAvailability();
});
$('#startBtn').addEventListener('click', start);

$('#dailyChallengeBtn')?.addEventListener('click', () => {
  if (!bank.length) return;
  const pool = seededShuffle(bank, `axomprep-daily-${todayKey()}`).slice(0, Math.min(10, bank.length));
  launchSession(pool, `Daily Challenge · ${todayKey()}`, 'practice');
  isDailySession = true;
});

$('#quickSprintBtn')?.addEventListener('click', () => {
  if (!bank.length) return;
  launchSession(pickFreshQuestions(bank, Math.min(10, bank.length), 'the question bank'), 'Quick 10-Question Sprint', 'practice');
});

$('#footerSprintBtn')?.addEventListener('click', () => {
  if (!bank.length) return;
  launchSession(pickFreshQuestions(bank, Math.min(10, bank.length), 'the question bank'), 'Quick 10-Question Sprint', 'practice');
});

$('#heroNextSampleBtn')?.addEventListener('click', () => {
  if (!heroSamples.length) return;
  heroSampleIdx = (heroSampleIdx + 1) % heroSamples.length;
  heroAnswered = null;
  renderHeroSample();
});

$('#startSavedBtn')?.addEventListener('click', () => {
  const saved = getSavedIds();
  const pool = bank.filter(q => saved.has(q.id));
  if (!pool.length) {
    toast('No saved questions yet. Tap "☆ Save" during any quiz!');
    return;
  }
  launchSession(shuffle(pool), 'Saved Revision Deck', 'practice');
});

$('#startMistakesBtn')?.addEventListener('click', () => {
  const mistakes = getMistakeIds();
  const pool = bank.filter(q => mistakes.has(q.id));
  if (!pool.length) {
    toast('No mistakes to review right now. Great job!');
    return;
  }
  launchSession(shuffle(pool), 'Mistake Notebook · Review', 'practice');
});

$('#resetProgress').addEventListener('click', () => {
  if (confirm('Reset practice statistics saved on this device?')) {
    localStorage.removeItem(STORAGE_PROGRESS);
    localStorage.removeItem(STORAGE_SUBJECT_STATS);
    localStorage.removeItem(STORAGE_ATTEMPTED);
    localStorage.removeItem(STORAGE_MISTAKES);
    localStorage.removeItem(STORAGE_STREAK);
    localStorage.removeItem(STORAGE_HISTORY);
    localStorage.removeItem(STORAGE_DAILY);
    renderSubjects();
    updateMistakesUI();
    renderStreakAndDaily();
    renderHistory();
    renderProgress();
    updateAvailability();
    toast('Practice statistics reset.');
  }
});

/* Mobile Menu & Keyboard Shortcuts */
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
  const quizModal = $('#quizModal');
  const isQuizOpen = quizModal && !quizModal.classList.contains('hidden');

  if (e.key === 'Escape') {
    closeMenu();
    if (isQuizOpen) closeQuiz(true);
    return;
  }

  if (!isQuizOpen || completed || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

  const key = e.key.toUpperCase();
  const map = { '1': 0, 'A': 0, '2': 1, 'B': 1, '3': 2, 'C': 2, '4': 3, 'D': 3 };
  if (key in map) {
    answers[index] = map[key];
    renderQuestion();
  } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
    if (index < session.length - 1) {
      index++;
      renderQuestion();
    }
  } else if (e.key === 'ArrowLeft') {
    if (index > 0) {
      index--;
      renderQuestion();
    }
  } else if (key === 'F') {
    if (flagged.has(index)) flagged.delete(index);
    else flagged.add(index);
    renderQuestion();
  }
});

$('#year').textContent = new Date().getFullYear();

applyTheme(localStorage.getItem(STORAGE_THEME) === 'dark');
$('#themeToggle')?.addEventListener('click', () => {
  const nextDark = !document.body.classList.contains('dark-mode');
  applyTheme(nextDark);
  try { localStorage.setItem(STORAGE_THEME, nextDark ? 'dark' : 'light'); } catch {}
});

init();
