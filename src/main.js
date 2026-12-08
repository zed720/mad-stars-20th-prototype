import { QUICK_SEARCH_SAMPLES } from './data/participants.js';
import {
  searchParticipants,
  getDistinctPersonIds,
  encodeSharePayload,
  decodeSharePayload,
  formatGroupedRecords,
} from './utils/records.js';
import { ParticleTrophy } from './components/ParticleTrophy.js';
import { renderAnniversaryCard, downloadCardJpg } from './utils/cardRenderer.js';
import { buildAiJourneySignature } from './utils/aiSignature.js';

// ── Application State ────────────────────────────────────────────────────────
const state = {
  screen: 'landing', // 'landing' | 'select' | 'loading' | 'result'
  query: '',
  results: [],
  selectedIds: new Set(),
  lockedPersonId: null,
  activeCardDataUrl: null,
  activeParticipantName: '',
  activeRecords: [],
  activeEdition: 'classic', // 'classic' | 'ai-prism' | 'ai-story'
  trophyTheme: 'aurora', // 'aurora' | 'gold' | 'platinum' | 'grandprix'
  isSharedMode: false,
  simulateNextError: false,
};

// ── DOM References ───────────────────────────────────────────────────────────
const screens = {
  landing: document.getElementById('screen-landing'),
  select: document.getElementById('screen-select'),
  loading: document.getElementById('screen-loading'),
  result: document.getElementById('screen-result'),
};

const el = {
  heroTrophyCanvas: document.getElementById('hero-trophy-canvas'),
  loadingTrophyCanvas: document.getElementById('loading-trophy-canvas'),
  resultCardCanvas: document.getElementById('result-card-canvas'),

  landingForm: document.getElementById('landing-search-form'),
  landingInput: document.getElementById('landing-search-input'),
  landingSampleList: document.getElementById('landing-sample-list'),

  selectForm: document.getElementById('select-search-form'),
  selectInput: document.getElementById('select-search-input'),
  recordsToolbar: document.getElementById('records-toolbar'),
  selectionStatus: document.getElementById('selection-status'),
  createCardBtn: document.getElementById('create-card-btn'),
  homonymNotice: document.getElementById('homonym-notice'),
  homonymNoticeText: document.getElementById('homonym-notice-text'),
  tableRegion: document.getElementById('records-table-region'),
  recordsTbody: document.getElementById('records-tbody'),
  recordsEmpty: document.getElementById('records-empty'),
  emptySampleList: document.getElementById('empty-sample-list'),

  loadingProgressView: document.getElementById('loading-progress-view'),
  loadingErrorView: document.getElementById('loading-error-view'),
  retryGenerateBtn: document.getElementById('retry-generate-btn'),
  errorBackBtn: document.getElementById('error-back-btn'),

  resultSubtitle: document.getElementById('result-subtitle'),
  resultCardFrame: document.getElementById('result-card-frame'),
  aiInsightBar: document.getElementById('ai-insight-bar'),
  aiSpectrumDots: document.getElementById('ai-spectrum-dots'),
  aiInsightText: document.getElementById('ai-insight-text'),
  downloadCardBtn: document.getElementById('download-card-btn'),
  editSelectionBtn: document.getElementById('edit-selection-btn'),
  createOwnBtn: document.getElementById('create-own-btn'),
  shareCardBtn: document.getElementById('share-card-btn'),

  shareDialog: document.getElementById('share-dialog'),
  igCaptionPreview: document.getElementById('ig-caption-preview'),
  copyCaptionBtn: document.getElementById('copy-caption-btn'),
  dialogDownloadBtn: document.getElementById('dialog-download-btn'),
  linkedinShareLink: document.getElementById('linkedin-share-link'),
  shareUrlInput: document.getElementById('share-url-input'),
  copyUrlBtn: document.getElementById('copy-url-btn'),
  previewSharedModeBtn: document.getElementById('preview-shared-mode-btn'),

  toast: document.getElementById('toast'),
  protoToggleBtn: document.getElementById('proto-toggle-btn'),
  protoPanel: document.getElementById('proto-panel'),
};

// ── 3D Trophy Instances ──────────────────────────────────────────────────────
let heroTrophy = null;
let loadingTrophy = null;
let toastTimer = null;

function showToast(message) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, 2600);
}

// ── Screen Router ────────────────────────────────────────────────────────────
function switchScreen(target) {
  state.screen = target;

  Object.entries(screens).forEach(([key, node]) => {
    node.hidden = key !== target;
  });

  // Pause inactive 3D canvas RAF loops to save battery & GPU
  if (target === 'landing') {
    if (!heroTrophy) {
      heroTrophy = new ParticleTrophy(el.heroTrophyCanvas, {
        mode: 'interactive',
        theme: state.trophyTheme,
      });
    } else {
      heroTrophy.setTheme(state.trophyTheme);
      heroTrophy.start();
    }
    loadingTrophy?.stop();
  } else if (target === 'loading') {
    heroTrophy?.stop();
    if (!loadingTrophy) {
      loadingTrophy = new ParticleTrophy(el.loadingTrophyCanvas, {
        mode: 'loading',
        theme: state.trophyTheme,
      });
    } else {
      loadingTrophy.setTheme(state.trophyTheme);
      loadingTrophy.replayIntro();
      loadingTrophy.start();
    }
  } else {
    heroTrophy?.stop();
    loadingTrophy?.stop();
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ── Sample Chips Renderer ────────────────────────────────────────────────────
function renderSampleChips(container) {
  container.innerHTML = '';
  QUICK_SEARCH_SAMPLES.forEach((sample) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sample-chip';
    btn.innerHTML = `<span>${sample.label}</span><span class="sample-chip-note">${sample.note}</span>`;
    btn.addEventListener('click', () => {
      runSearch(sample.label);
    });
    container.appendChild(btn);
  });
}

// ── IME-Safe Enter-to-Submit Helper (Modern Web Guidance) ────────────────────
function attachImeSafeSearch(form, input) {
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.isComposing || event.keyCode === 229) {
        return;
      }
      form.requestSubmit();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) {
      input.focus();
      showToast('Please enter a name to search.');
      return;
    }
    runSearch(query);
  });
}

// ── Screen 2: Search & Selection Table Logic ─────────────────────────────────
function runSearch(rawQuery, preserveSelection = false) {
  const query = rawQuery.trim();
  state.query = query;
  state.isSharedMode = false;

  // Clear ?card query param when starting a new search
  clearUrlCardParam();

  el.landingInput.value = query;
  el.selectInput.value = query;

  state.results = searchParticipants(query);

  if (!preserveSelection) {
    state.selectedIds.clear();
    state.lockedPersonId = null;
  } else {
    // Keep only selections that still exist in results
    const validIds = new Set(state.results.map((r) => r.id));
    for (const id of [...state.selectedIds]) {
      if (!validIds.has(id)) state.selectedIds.delete(id);
    }
    syncLockedPerson();
  }

  renderSearchResults();
  switchScreen('select');
}

function syncLockedPerson() {
  if (state.selectedIds.size === 0) {
    state.lockedPersonId = null;
    return;
  }
  const firstSelected = state.results.find((r) => state.selectedIds.has(r.id));
  state.lockedPersonId = firstSelected ? firstSelected.personId : null;
}

function toggleRecordSelection(record) {
  if (state.lockedPersonId && state.lockedPersonId !== record.personId) {
    showToast('Records from different individuals cannot be combined on one card.');
    return;
  }

  if (state.selectedIds.has(record.id)) {
    state.selectedIds.delete(record.id);
  } else {
    state.selectedIds.add(record.id);
  }

  syncLockedPerson();
  renderSearchResults();
}

function renderSearchResults() {
  const results = state.results;
  const hasResults = results.length > 0;

  el.recordsToolbar.hidden = !hasResults;
  el.tableRegion.hidden = !hasResults;
  el.recordsEmpty.hidden = hasResults;

  if (!hasResults) {
    el.homonymNotice.hidden = true;
    return;
  }

  const distinctPeople = getDistinctPersonIds(results);
  const hasHomonyms = distinctPeople.length > 1;
  const personIndexMap = new Map(distinctPeople.map((pid, idx) => [pid, idx + 1]));

  // Show helpful guidance when multiple individuals match the search
  el.homonymNotice.hidden = !hasHomonyms;
  if (hasHomonyms) {
    if (state.lockedPersonId) {
      const idx = personIndexMap.get(state.lockedPersonId);
      el.homonymNoticeText.textContent = `Selecting records for Profile #${idx} (${state.lockedPersonId}). Other profiles are dimmed because records from different individuals cannot be combined on one card.`;
    } else {
      el.homonymNoticeText.textContent = `Found ${distinctPeople.length} distinct individuals matching "${state.query}". Please check year and affiliation to select only your own records.`;
    }
  }

  // Update toolbar count & Create button state
  const selectedCount = state.selectedIds.size;
  el.createCardBtn.disabled = selectedCount === 0;
  el.selectionStatus.textContent =
    selectedCount > 0
      ? `${selectedCount} record${selectedCount > 1 ? 's' : ''} selected${hasHomonyms && state.lockedPersonId ? ` · Profile #${personIndexMap.get(state.lockedPersonId)}` : ''}`
      : 'Select one or more records to continue.';

  // Render semantic table rows
  el.recordsTbody.innerHTML = '';
  let prevPersonId = null;

  results.forEach((rec) => {
    const isSelected = state.selectedIds.has(rec.id);
    const isDisabled = Boolean(state.lockedPersonId && state.lockedPersonId !== rec.personId);
    const isNewPersonGroup = hasHomonyms && prevPersonId !== null && prevPersonId !== rec.personId;
    prevPersonId = rec.personId;

    const tr = document.createElement('tr');
    if (isSelected) tr.classList.add('is-selected');
    if (isDisabled) tr.classList.add('is-disabled');
    if (isNewPersonGroup) tr.classList.add('person-divider');
    if (isDisabled) {
      tr.title = 'Cannot combine records from a different individual on one card.';
    }

    // Checkbox cell
    const tdCheck = document.createElement('td');
    tdCheck.className = 'col-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'record-checkbox';
    cb.checked = isSelected;
    cb.disabled = isDisabled;
    cb.setAttribute('aria-label', `Select ${rec.name}, ${rec.year}, ${rec.role}, ${rec.affiliation}`);
    cb.addEventListener('click', (e) => e.stopPropagation());
    cb.addEventListener('change', () => toggleRecordSelection(rec));
    tdCheck.appendChild(cb);

    // Name cell (with subtle individual profile badge when homonyms appear)
    const tdName = document.createElement('td');
    const nameWrap = document.createElement('div');
    nameWrap.className = 'cell-name-wrap';
    const nameSpan = document.createElement('span');
    nameSpan.className = 'cell-name-main';
    nameSpan.textContent = rec.name;
    nameWrap.appendChild(nameSpan);

    if (hasHomonyms) {
      const tag = document.createElement('span');
      tag.className = 'person-tag';
      tag.textContent = `Profile #${personIndexMap.get(rec.personId)} · ${rec.personId}`;
      nameWrap.appendChild(tag);
    }
    tdName.appendChild(nameWrap);

    // Year cell
    const tdYear = document.createElement('td');
    tdYear.className = 'cell-year';
    tdYear.textContent = String(rec.year);

    // Role cell (plus subtle Program / Award Tier tags)
    const tdRole = document.createElement('td');
    const roleWrap = document.createElement('div');
    roleWrap.className = 'cell-role-wrap';
    const roleMain = document.createElement('span');
    roleMain.textContent = rec.role;
    roleWrap.appendChild(roleMain);

    if (rec.program) {
      const pTag = document.createElement('span');
      pTag.className = 'role-meta-tag';
      pTag.textContent = rec.program;
      roleWrap.appendChild(pTag);
    }
    if (rec.awardTier) {
      const aTag = document.createElement('span');
      aTag.className = 'role-meta-tag role-meta-tag--award';
      aTag.textContent = rec.awardTier;
      roleWrap.appendChild(aTag);
    }
    tdRole.appendChild(roleWrap);

    // Affiliation cell
    const tdAffil = document.createElement('td');
    tdAffil.textContent = rec.affiliation;

    tr.append(tdCheck, tdName, tdYear, tdRole, tdAffil);

    tr.addEventListener('click', () => {
      toggleRecordSelection(rec);
    });

    el.recordsTbody.appendChild(tr);
  });
}

// ── Screen 3 -> 4: Card Generation Pipeline ──────────────────────────────────
async function startCardGeneration(records, { sharedMode = false, instant = false, edition } = {}) {
  if (!records || records.length === 0) return;

  state.activeRecords = records;
  state.activeParticipantName = records[0].name;
  state.isSharedMode = sharedMode;
  if (edition) {
    state.activeEdition = edition;
  }

  if (!instant) {
    el.loadingProgressView.hidden = false;
    el.loadingErrorView.hidden = true;
    switchScreen('loading');
  }

  try {
    const minWait = instant ? 0 : 1650;
    const waitPromise = new Promise((resolve) => setTimeout(resolve, minWait));

    const [dataUrl] = await Promise.all([
      renderAnniversaryCard(el.resultCardCanvas, {
        participantName: state.activeParticipantName,
        selectedRecords: state.activeRecords,
        edition: state.activeEdition,
      }),
      waitPromise,
    ]);

    if (state.simulateNextError) {
      state.simulateNextError = false;
      throw new Error('Simulated card generation error for prototype review.');
    }

    state.activeCardDataUrl = dataUrl;
    updateResultViewUI();
    switchScreen('result');
  } catch (err) {
    console.error(err);
    el.loadingProgressView.hidden = true;
    el.loadingErrorView.hidden = false;
    switchScreen('loading');
  }
}

async function switchCardEdition(edition) {
  if (!state.activeRecords.length || state.activeEdition === edition) return;
  state.activeEdition = edition;
  const dataUrl = await renderAnniversaryCard(el.resultCardCanvas, {
    participantName: state.activeParticipantName,
    selectedRecords: state.activeRecords,
    edition: state.activeEdition,
  });
  state.activeCardDataUrl = dataUrl;
  updateResultViewUI();
}

function updateResultViewUI() {
  const isShared = state.isSharedMode;
  const edition = state.activeEdition;
  const isAi = edition === 'ai-prism' || edition === 'ai-story';

  // Spec Page 3.4: On shared URL access, replace Edit Selection with Create Your Own Card
  el.editSelectionBtn.hidden = isShared;
  el.createOwnBtn.hidden = !isShared;

  el.resultSubtitle.textContent = isShared
    ? `* Discover ${state.activeParticipantName}'s MAD STARS journey — or create your own card.`
    : '* Download your card and share your MAD STARS journey.';

  // Sync Edition tabs
  document.querySelectorAll('.edition-tab').forEach((tab) => {
    const active = tab.dataset.edition === edition;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  // Sync card frame aesthetics (4:5 vs 9:16 + holographic shimmer on AI editions)
  el.resultCardFrame.classList.toggle('is-ai-dark', isAi);
  el.resultCardFrame.classList.toggle('is-story', edition === 'ai-story');

  // Show derived AI spectral signature & archetype insight strip on AI modes
  el.aiInsightBar.hidden = !isAi;
  if (isAi) {
    const sig = buildAiJourneySignature(state.activeParticipantName, state.activeRecords);
    el.aiSpectrumDots.innerHTML = sig.spectrum
      .map((s) => `<span class="spectrum-dot" style="background:${s.color};color:${s.color}" title="${s.label}"></span>`)
      .join('');
    const labels = sig.spectrum.map((s) => s.label).join(' + ');
    el.aiInsightText.textContent =
      edition === 'ai-story'
        ? `9:16 Story Edition · ${labels} · 20-year constellation (${sig.firstYear}–${sig.lastYear}) + AI tribute`
        : `AI Light-Signature · ${labels} · Archetype "${sig.archetype}" (${sig.starNumber}) · 0% text typo architecture`;
  }
}

// ── Share URL & Modal Logic ──────────────────────────────────────────────────
function buildShareUrl() {
  const token = encodeSharePayload(
    state.activeRecords.map((r) => r.id),
    state.activeEdition
  );
  const url = new URL(window.location.href);
  url.searchParams.set('card', token);
  return url.toString();
}

function clearUrlCardParam() {
  const url = new URL(window.location.href);
  if (url.searchParams.has('card')) {
    url.searchParams.delete('card');
    window.history.replaceState({}, '', url.toString());
  }
}

function buildInstagramCaption() {
  const grouped = formatGroupedRecords(state.activeRecords);
  const summary = grouped.map((g) => g.displayLine).join(' | ');
  return `Celebrating 20 years of MAD STARS ✨\nMy MAD STARS journey: ${summary}\n\nDISCOVER — Stars in their own light\n25-27 AUG 2027 | SIGNIEL BUSAN\n@madstars_official #MADSTARS #MADSTARS20th #DISCOVER`;
}

function openShareModal() {
  const shareUrl = buildShareUrl();
  el.shareUrlInput.value = shareUrl;
  el.igCaptionPreview.textContent = buildInstagramCaption();
  el.linkedinShareLink.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
  el.shareDialog.showModal();
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg);
  } catch {
    // Fallback for restricted clipboard environments
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMsg);
  }
}

/**
 * Safari fallback for <dialog closedby="any"> per Modern Web Guidance.
 */
function setupDialogLightDismissFallback() {
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) {
          dialog.close();
        }
      });
    }
  }
}

// ── Navigation & Event Bindings ──────────────────────────────────────────────
function goHome() {
  state.isSharedMode = false;
  clearUrlCardParam();
  switchScreen('landing');
}

function bindEvents() {
  attachImeSafeSearch(el.landingForm, el.landingInput);
  attachImeSafeSearch(el.selectForm, el.selectInput);

  // Home buttons
  document.querySelectorAll('[data-action="go-home"]').forEach((btn) => {
    btn.addEventListener('click', goHome);
  });

  // 20th Anniversary Trophy Light Finish Switcher
  document.querySelectorAll('[data-trophy-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTheme = btn.dataset.trophyTheme;
      state.trophyTheme = nextTheme;
      document.querySelectorAll('[data-trophy-theme]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.trophyTheme === nextTheme);
      });
      heroTrophy?.setTheme(nextTheme);
      loadingTrophy?.setTheme(nextTheme);
    });
  });

  // Create My Card CTA
  el.createCardBtn.addEventListener('click', () => {
    const selected = state.results.filter((r) => state.selectedIds.has(r.id));
    startCardGeneration(selected, { sharedMode: false });
  });

  // Error screen actions
  el.retryGenerateBtn.addEventListener('click', () => {
    startCardGeneration(state.activeRecords, { sharedMode: state.isSharedMode });
  });

  el.errorBackBtn.addEventListener('click', () => {
    switchScreen('select');
  });

  // Result screen actions
  document.querySelectorAll('.edition-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      switchCardEdition(tab.dataset.edition);
    });
  });

  el.downloadCardBtn.addEventListener('click', () => {
    if (!state.activeCardDataUrl) return;
    downloadCardJpg(state.activeCardDataUrl, state.activeParticipantName, state.activeEdition);
    showToast('Card downloaded as JPG.');
  });

  el.editSelectionBtn.addEventListener('click', () => {
    // Spec Page 3.2: Return to selection screen keeping search query & selected checkboxes
    renderSearchResults();
    switchScreen('select');
  });

  el.createOwnBtn.addEventListener('click', () => {
    // Spec Page 3.4: On shared URL, Create Your Own Card goes to Campaign Landing screen
    el.landingInput.value = '';
    goHome();
  });

  el.shareCardBtn.addEventListener('click', openShareModal);

  // Share dialog actions
  el.copyUrlBtn.addEventListener('click', () => {
    copyText(el.shareUrlInput.value, 'Shareable card link copied!');
  });

  el.copyCaptionBtn.addEventListener('click', () => {
    copyText(el.igCaptionPreview.textContent, 'Instagram caption & hashtags copied!');
  });

  el.dialogDownloadBtn.addEventListener('click', () => {
    if (!state.activeCardDataUrl) return;
    downloadCardJpg(state.activeCardDataUrl, state.activeParticipantName, state.activeEdition);
    showToast('JPG saved for Instagram upload.');
  });

  el.previewSharedModeBtn.addEventListener('click', () => {
    const shareUrl = buildShareUrl();
    window.history.replaceState({}, '', shareUrl);
    el.shareDialog.close();
    state.isSharedMode = true;
    updateResultViewUI();
    showToast('Viewing shared recipient mode ("Create Your Own Card").');
  });

  // Reset dialog returnValue on close per Modern Web Guidance
  el.shareDialog.addEventListener('close', () => {
    el.shareDialog.returnValue = '';
  });

  // Prototype Reviewer Controls
  el.protoToggleBtn.addEventListener('click', () => {
    const willOpen = el.protoPanel.hidden;
    el.protoPanel.hidden = !willOpen;
    el.protoToggleBtn.setAttribute('aria-expanded', String(willOpen));
  });

  el.protoPanel.querySelectorAll('[data-proto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const scenario = btn.dataset.proto;
      el.protoPanel.hidden = true;
      el.protoToggleBtn.setAttribute('aria-expanded', 'false');

      if (scenario === 'gildong') {
        runSearch('Gildong Hong');
      } else if (scenario === 'elena') {
        runSearch('Elena Rostova');
        state.results.forEach((r) => state.selectedIds.add(r.id));
        syncLockedPerson();
        renderSearchResults();
      } else if (scenario === 'alexander') {
        runSearch('Alexander Maximilian Von Bergmann');
        state.results.forEach((r) => state.selectedIds.add(r.id));
        syncLockedPerson();
        renderSearchResults();
      } else if (scenario === 'empty') {
        runSearch('John Unknown');
      } else if (scenario === 'error') {
        const sample = searchParticipants('Gildong Hong').filter((r) => r.personId === 'MS-10042');
        state.query = 'Gildong Hong';
        state.results = searchParticipants('Gildong Hong');
        state.selectedIds = new Set(sample.map((r) => r.id));
        syncLockedPerson();
        state.simulateNextError = true;
        startCardGeneration(sample, { sharedMode: false });
      } else if (scenario === 'shared') {
        const sample = searchParticipants('Gildong Hong').filter((r) => r.personId === 'MS-10042');
        const token = encodeSharePayload(sample.map((r) => r.id));
        const url = new URL(window.location.href);
        url.searchParams.set('card', token);
        window.history.replaceState({}, '', url.toString());
        startCardGeneration(sample, { sharedMode: true, instant: true });
      }
    });
  });
}

// ── Boot ─────────────────────────────────────────────────────────────────────
function init() {
  renderSampleChips(el.landingSampleList);
  renderSampleChips(el.emptySampleList);
  setupDialogLightDismissFallback();
  bindEvents();

  // Check if opened directly via a Shared Card URL (?card=...)
  const params = new URLSearchParams(window.location.search);
  const sharedToken = params.get('card');
  if (sharedToken) {
    const decoded = decodeSharePayload(sharedToken);
    if (decoded && decoded.records.length > 0) {
      startCardGeneration(decoded.records, {
        sharedMode: true,
        instant: true,
        edition: decoded.edition,
      });
      return;
    }
  }

  switchScreen('landing');
}

init();
