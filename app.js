'use strict';
/* Receipts — claim → protocol → timed run → scorecard.
   Static front end; data in localStorage, exportable as JSON. */

const STORE_KEY = 'receipts.cards.v1';

const SEEDS = [
  {
    id: 'seed-last30days', seed: true,
    tool: 'last30days research engine',
    claim: 'Research any topic from the last 30 days across Reddit, X, YouTube, TikTok and more.',
    source: 'https://geegman.substack.com/p/i-ran-a-last-30-days-research-engine',
    category: 'Research / search',
    elapsedSec: 177,
    counts: { attempted: 5, correct: 4, missed: 1, corrupted: 0 }, // 5 claims spot-checked
    headline: '75 items in 177s — but only 29/75 (39%) from the last 7 days',
    misses: [
      'Missed the Dec 2 reversal of its own biggest story (the Nov 12 OpenAI–Cursor cutoff)',
      '4 of 5 spot-checked claims correct; the 5th was the story that mattered most',
    ],
    evidence: ['https://geegman.substack.com/p/i-ran-a-last-30-days-research-engine'],
    notes: 'Radar, not wire service: great for breadth, verify the headline story yourself.',
    verdict: 'Partly',
    createdAt: '2026-12-04',
  },
  {
    id: 'seed-csv-cleaner', seed: true,
    tool: 'AI CSV cleaner',
    claim: 'Clean a messy 1,000-row CSV automatically.',
    source: '',
    category: 'Data cleaning',
    elapsedSec: null,
    counts: { attempted: 665, correct: 653, missed: 12, corrupted: 23 },
    headline: '653/665 defective cells fixed (98.2%), 25/25 duplicates removed',
    misses: [
      '12 dates silently day/month-swapped — no warning, wrong data out',
      '11 correct names corrupted by title-casing',
    ],
    evidence: [],
    notes: '98.2% sounds done. The 1.8% is silent, which is the dangerous kind.',
    verdict: 'Partly',
    createdAt: '2026-12-07',
  },
  {
    id: 'seed-skills-search', seed: true,
    tool: 'skills.sh search',
    claim: 'Find the right agent skill from the catalog.',
    source: '',
    category: 'Research / search',
    elapsedSec: 31.7,
    counts: { attempted: 12, correct: 8, missed: 4, corrupted: 0 }, // 12 queries; #1 was most-installed in 8
    headline: '12 queries in 31.7s, 1,166 hits — 54/120 top-10 slots (45%) were duplicates',
    misses: [
      'In 4 of 12 queries the #1 result was not the most-installed skill',
      'Duplicate same-name skills crowd out distinct options in the top 10',
    ],
    evidence: [],
    notes: 'Fast and broad; ranking needs a dedupe pass before you trust #1.',
    verdict: 'Partly',
    createdAt: '2026-12-08',
  },
];

/* ---------- storage ---------- */
function loadCards() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* fall through to seeds */ }
  return SEEDS.slice();
}
function saveCards(cards) {
  localStorage.setItem(STORE_KEY, JSON.stringify(cards));
}
let cards = loadCards();

/* ---------- verdict logic ---------- */
function autoVerdict(counts) {
  const { attempted, correct, corrupted } = counts;
  if (!attempted) return 'Partly';
  const rate = correct / attempted;
  if (rate >= 0.9 && corrupted === 0) return 'Holds up';
  if (rate >= 0.6) return 'Partly';
  return "Doesn't hold up";
}
function badgeClass(v) {
  return v === 'Holds up' ? 'ok' : v === 'Partly' ? 'partly' : 'bad';
}

/* ---------- protocol generator ---------- */
const CATEGORY_CHECKS = {
  'Research / search': [
    'Spot-check 5 claims against primary sources; count wrong or stale ones',
    'Check recency: what share of results is actually from the claimed window?',
    'Look for the reversal: did the biggest story change after the tool\'s cutoff?',
  ],
  'Data cleaning': [
    'Plant known defects (count them first) so fixes are measurable, not vibes',
    'Include ambiguous dates (03/04) and already-correct values as corruption bait',
    'Diff input vs output cell-by-cell; every silent change to a correct value counts as corrupted',
  ],
  'Coding': [
    'Use a task with a test suite; pass/fail is the test result, not "looks right"',
    'Count attempts to green, including your own fix-up prompts',
    'Check for silently weakened tests or deleted assertions',
  ],
  'Writing': [
    'Give it source material with checkable facts; count invented ones',
    'Time to a publishable draft, including your edits',
    'Watch for confident filler where the source said nothing',
  ],
  'Image / media': [
    'Fix the prompt set in advance; count usable outputs per generation',
    'Check text rendering, hands/faces, and brand details at 100% zoom',
    'Count silent substitutions (wrong product, wrong logo) as corrupted',
  ],
  'Automation / agents': [
    'Run on a real workload, not the demo path; log every human rescue',
    'Count completed vs attempted steps, and side effects you did not ask for',
    'Re-run once: does it do the same thing twice?',
  ],
  'Other': [
    'Define the unit of work (item, row, query) so counts are possible',
    'Decide in advance what counts as correct, missed, and silently corrupted',
  ],
};
function generateProtocol(tool, claim, category) {
  const base = [
    `Write the claim down verbatim before testing: "${claim}"`,
    'Build a fixture with known ground truth (planted defects / checkable facts) before you run anything',
    'Decide pass/fail criteria now, not after seeing results',
    'Time the full run wall-clock, including setup and your fix-ups',
    'Count attempted / correct / missed / silently corrupted — silent corruption is the headline metric',
    'Save evidence: screenshots, diffs, or links a skeptic can re-check',
  ];
  const extra = CATEGORY_CHECKS[category] || CATEGORY_CHECKS.Other;
  return base.concat(extra);
}

/* ---------- rendering ---------- */
const $ = (s) => document.querySelector(s);
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function shareText(c) {
  const lines = [
    `🧾 Receipts: ${c.tool} — ${c.verdict}`,
    `Claim: ${c.claim}`,
    c.headline || headlineFromCounts(c),
  ];
  if (c.misses && c.misses.length) lines.push(`Missed/broke: ${c.misses[0]}`);
  lines.push('Don\'t trust the demo. Bring receipts.');
  return lines.join('\n');
}
function headlineFromCounts(c) {
  const { attempted, correct, missed, corrupted } = c.counts || {};
  const pct = attempted ? ` (${(100 * correct / attempted).toFixed(1)}%)` : '';
  const time = c.elapsedSec != null ? ` in ${c.elapsedSec}s` : '';
  return `${correct}/${attempted} correct${pct}${time}; ${missed} missed, ${corrupted} silently corrupted`;
}
function renderCards() {
  const wrap = $('#cards');
  $('#galleryNote').textContent =
    `${cards.length} scorecard(s). Seed cards are real measured tests; yours are saved in this browser.`;
  wrap.innerHTML = cards.map((c) => `
    <article class="card" data-id="${esc(c.id)}">
      <h3>${esc(c.tool)}</h3>
      <p class="claim">"${esc(c.claim)}"</p>
      <span class="badge ${badgeClass(c.verdict)}">${esc(c.verdict)}</span>
      <div class="headline">${esc(c.headline || headlineFromCounts(c))}</div>
      ${c.misses && c.misses.length
        ? `<strong>What it missed / broke</strong><ul>${c.misses.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}
      ${c.notes ? `<p>${esc(c.notes)}</p>` : ''}
      ${c.protocolProgress && c.protocolProgress.total
        ? `<p class="meta">Protocol: ${c.protocolProgress.done}/${c.protocolProgress.total} steps done</p>` : ''}
      <p class="meta">${esc(c.category || '')}${c.createdAt ? ' · ' + esc(c.createdAt) : ''}${c.seed ? ' · seed test' : ''}
        ${c.source ? ` · <a href="${esc(c.source)}" target="_blank" rel="noopener">source</a>` : ''}
        ${(c.evidence || []).map((e) => ` · <a href="${esc(e)}" target="_blank" rel="noopener">evidence</a>`).join('')}
      </p>
      <div class="actions">
        <button type="button" data-act="copy">Copy share text</button>
        ${c.seed ? '' : '<button type="button" data-act="delete">Delete</button>'}
      </div>
    </article>`).join('');
  wrap.querySelectorAll('button[data-act]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.closest('.card').dataset.id;
      const card = cards.find((c) => c.id === id);
      if (btn.dataset.act === 'copy') {
        try { await navigator.clipboard.writeText(shareText(card)); btn.textContent = 'Copied ✓'; }
        catch (e) { prompt('Copy this:', shareText(card)); }
        setTimeout(() => { btn.textContent = 'Copy share text'; }, 1600);
      } else if (btn.dataset.act === 'delete') {
        cards = cards.filter((c) => c.id !== id);
        saveCards(cards); renderCards();
      }
    });
  });
}

/* ---------- claim form + workspace ---------- */
let draft = null;
let protocolSteps = [];
function protocolText() {
  const done = [...document.querySelectorAll('#protocol input[type=checkbox]')]
    .map((b) => b.checked);
  const lines = [
    `# Receipts test protocol — ${draft ? draft.tool : ''}`,
    draft ? `Claim: "${draft.claim}"` : '',
    draft && draft.category ? `Category: ${draft.category}` : '',
    '',
    ...protocolSteps.map((s, i) => `- [${done[i] ? 'x' : ' '}] ${s}`),
    '',
    'Record: attempted / correct / missed / silently corrupted, elapsed time, evidence links.',
    "Don't trust the demo. Bring receipts.",
  ];
  return lines.filter((l, i) => l !== '' || i > 2).join('\n');
}
function updateProtocolProgress() {
  const boxes = [...document.querySelectorAll('#protocol input[type=checkbox]')];
  const done = boxes.filter((b) => b.checked).length;
  $('#protocolProgress').textContent =
    boxes.length ? `${done}/${boxes.length} steps done` : '';
  return { done, total: boxes.length };
}
$('#claimForm').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  draft = {
    tool: f.get('tool').trim(),
    claim: f.get('claim').trim(),
    source: f.get('source').trim(),
    category: f.get('category'),
  };
  $('#wsTitle').textContent = `Testing: ${draft.tool}`;
  $('#wsClaim').textContent = `"${draft.claim}" (${draft.category})`;
  protocolSteps = generateProtocol(draft.tool, draft.claim, draft.category);
  $('#protocol').innerHTML = protocolSteps
    .map((step) => `<li><label><input type="checkbox"> <span>${esc(step)}</span></label></li>`)
    .join('');
  document.querySelectorAll('#protocol input[type=checkbox]')
    .forEach((b) => b.addEventListener('change', updateProtocolProgress));
  updateProtocolProgress();
  $('#workspace').hidden = false;
  updateAutoNote();
  $('#workspace').scrollIntoView({ behavior: 'smooth' });
});

$('#copyProtocol').addEventListener('click', async (ev) => {
  try {
    await navigator.clipboard.writeText(protocolText());
    ev.target.textContent = 'Copied ✓';
  } catch (e) { prompt('Copy this:', protocolText()); }
  setTimeout(() => { ev.target.textContent = 'Copy protocol'; }, 1600);
});
$('#downloadProtocol').addEventListener('click', () => {
  const blob = new Blob([protocolText()], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'receipts-protocol.md';
  a.click();
  URL.revokeObjectURL(a.href);
});

/* ---------- timer ---------- */
let timerStart = null, timerHandle = null, timerElapsed = 0;
function fmtTimer(sec) {
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
$('#timerStart').addEventListener('click', () => {
  timerStart = performance.now() - timerElapsed * 1000;
  timerHandle = setInterval(() => {
    timerElapsed = (performance.now() - timerStart) / 1000;
    $('#timer').textContent = fmtTimer(timerElapsed);
  }, 100);
  $('#timerStart').disabled = true; $('#timerStop').disabled = false;
});
$('#timerStop').addEventListener('click', () => {
  clearInterval(timerHandle);
  $('#elapsed').value = timerElapsed.toFixed(1);
  $('#timerStart').disabled = false; $('#timerStop').disabled = true;
});
$('#timerReset').addEventListener('click', () => {
  clearInterval(timerHandle); timerElapsed = 0;
  $('#timer').textContent = '00:00.0'; $('#elapsed').value = 0;
  $('#timerStart').disabled = false; $('#timerStop').disabled = true;
});

/* ---------- counts / verdict ---------- */
function readCounts() {
  return {
    attempted: +$('#cAttempted').value || 0,
    correct: +$('#cCorrect').value || 0,
    missed: +$('#cMissed').value || 0,
    corrupted: +$('#cCorrupted').value || 0,
  };
}
function updateAutoNote() {
  const v = autoVerdict(readCounts());
  $('#autoVerdictNote').textContent =
    `Auto verdict from counts: ${v} (≥90% correct and 0 corrupted = Holds up; ≥60% = Partly).`;
}
['cAttempted', 'cCorrect', 'cMissed', 'cCorrupted'].forEach((id) =>
  $('#' + id).addEventListener('input', updateAutoNote));

$('#saveCard').addEventListener('click', () => {
  if (!draft) return;
  const counts = readCounts();
  const chosen = $('#verdict').value;
  const card = {
    id: 'card-' + Date.now().toString(36),
    ...draft,
    elapsedSec: +$('#elapsed').value || null,
    counts,
    headline: '',
    misses: $('#misses').value.split('\n').map((s) => s.trim()).filter(Boolean),
    evidence: $('#evidence').value.split('\n').map((s) => s.trim()).filter(Boolean),
    notes: $('#notes').value.trim(),
    protocol: protocolSteps.slice(),
    protocolProgress: updateProtocolProgress(),
    verdict: chosen === 'auto' ? autoVerdict(counts) : chosen,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  cards.unshift(card);
  saveCards(cards);
  renderCards();
  $('#workspace').hidden = true;
  $('#claimForm').reset();
  draft = null;
  document.querySelector('#gallery').scrollIntoView({ behavior: 'smooth' });
});

/* ---------- export / import ---------- */
$('#exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(cards, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'receipts-scorecards.json';
  a.click();
  URL.revokeObjectURL(a.href);
});
$('#importFile').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported)) throw new Error('not an array');
    const ids = new Set(cards.map((c) => c.id));
    cards = imported.filter((c) => c && c.tool && !ids.has(c.id)).concat(cards);
    saveCards(cards); renderCards();
  } catch (e) {
    alert('Import failed: not a valid Receipts JSON export.');
  }
  ev.target.value = '';
});

renderCards();
