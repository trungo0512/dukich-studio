import { t } from '../lib/i18n.js';
import {
  APOLLO_PROVIDERS,
  APOLLO_QUICK_PRESETS,
  clearApolloKey,
  detectLocalAiModels,
  loadApolloConfig,
  refreshApolloVaultConfig,
  saveApolloConfig,
  testApolloConnection
} from '../lib/apolloAi.js';

const SETTINGS_SVG = {
  spark:
    '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M9 2.2 10.6 6.8 15.2 8.4l-4.6 1.6L9 14.6l-1.6-4.6L2.8 8.4l4.6-1.6L9 2.2Z"/><circle cx="14.2" cy="14" r="1.2" fill="currentColor" stroke="none"/></svg>',
  chevron:
    '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m3 4.5 3 3 3-3"/></svg>',
  check:
    '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m2.8 7.2 2.8 2.8 5.6-6"/></svg>'
};

export function createApolloSettingsDialog({ onConfigSaved } = {}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'apollo-settings-dialog';
  dialog.className = 'apollo-settings-dialog';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'apollo-settings-title');

  const announcer = document.createElement('div');
  announcer.className = 'visually-hidden';
  announcer.setAttribute('aria-live', 'polite');

  const providersList = Object.values(APOLLO_PROVIDERS);

  dialog.innerHTML = `
    <div class="apollo-set-card">
      <div class="apollo-set-head">
        <div class="apollo-set-head-id">
          <span class="apollo-set-badge" aria-hidden="true">${SETTINGS_SVG.spark}</span>
          <div>
            <h1 id="apollo-settings-title" class="apollo-set-title">${t('apolloSetTitle')}</h1>
            <p class="apollo-set-sub">${t('apolloSetSub')}</p>
          </div>
        </div>
        <button type="button" class="apollo-icon-btn" id="apollo-set-close-x" aria-label="${t('close')}">×</button>
      </div>

      <form id="apollo-set-form" class="apollo-set-form">
        <div class="apollo-preset-strip">
          <span class="apollo-preset-lbl">${t('apolloQuickPresets')}</span>
          <div class="apollo-preset-grid" id="apollo-preset-grid">
            ${APOLLO_QUICK_PRESETS.map(
              (preset) => `
                <button type="button" class="apollo-preset-card" data-preset-id="${preset.id}">
                  <span class="apollo-preset-name">${preset.label}</span>
                  <span class="apollo-preset-badge">${preset.badge}</span>
                </button>`
            ).join('')}
          </div>
        </div>

        <div class="apollo-field">
          <label id="apollo-provider-lbl" for="apollo-provider-btn">${t('apolloProvider')}</label>
          <div class="apollo-dd-wrap" id="apollo-provider-dd">
            <input type="hidden" id="apollo-provider" name="provider" value="gemini">
            <button
              type="button"
              id="apollo-provider-btn"
              class="apollo-dd-btn"
              aria-haspopup="listbox"
              aria-expanded="false"
              aria-labelledby="apollo-provider-lbl apollo-provider-val"
            >
              <span id="apollo-provider-val" class="apollo-dd-val">Google Gemini / Gemma</span>
              <span class="apollo-dd-chev" aria-hidden="true">${SETTINGS_SVG.chevron}</span>
            </button>
            <div class="apollo-dd-menu" id="apollo-provider-menu" role="listbox" aria-labelledby="apollo-provider-lbl" hidden>
              ${providersList
                .map(
                  (p) => `
                  <button type="button" class="apollo-dd-opt" role="option" data-provider-opt="${p.id}" aria-selected="false">
                    <span class="apollo-dd-opt-lbl">${p.label}</span>
                    <span class="apollo-dd-opt-chk" aria-hidden="true">${SETTINGS_SVG.check}</span>
                  </button>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="apollo-local-bar" id="apollo-local-bar" hidden>
          <div class="apollo-local-status-row">
            <span class="apollo-local-dot" id="apollo-local-dot" aria-hidden="true"></span>
            <span id="apollo-local-msg">${t('apolloLocalReadyHint')}</span>
          </div>
          <div class="apollo-local-actions">
            <button type="button" class="apollo-scan-btn" id="apollo-scan-models-btn">${t('apolloScanModels')}</button>
            <button type="button" class="apollo-link-btn" id="apollo-adv-url-btn">${t('apolloAdvUrlToggle')}</button>
          </div>
        </div>

        <div class="apollo-field" id="apollo-baseurl-field" hidden>
          <label for="apollo-baseurl">${t('apolloBaseUrl')}</label>
          <span id="apollo-baseurl-hint" class="apollo-hint">${t('apolloBaseUrlHint')}</span>
          <input
            type="url"
            id="apollo-baseurl"
            name="baseUrl"
            placeholder="https://api.groq.com/openai/v1"
            aria-describedby="apollo-baseurl-hint"
            aria-invalid="false"
            data-error="apollo-baseurl-error"
            autocomplete="off"
          >
          <div id="apollo-baseurl-error" class="apollo-error-msg">
            <span role="img" aria-label="Error">!</span> ${t('apolloErrBaseUrl')}
          </div>
        </div>

        <div class="apollo-field">
          <label for="apollo-model">${t('apolloModel')}</label>
          <div class="apollo-dd-wrap apollo-model-combo" id="apollo-model-combo">
            <input
              type="text"
              id="apollo-model"
              name="model"
              required
              aria-invalid="false"
              data-error="apollo-model-error"
              autocomplete="off"
              spellcheck="false"
            >
            <button
              type="button"
              id="apollo-model-dd-btn"
              class="apollo-combo-btn"
              aria-haspopup="listbox"
              aria-expanded="false"
              aria-label="Choose suggested model"
              title="Choose suggested model"
            >
              <span class="apollo-dd-chev" aria-hidden="true">${SETTINGS_SVG.chevron}</span>
            </button>
            <div class="apollo-dd-menu apollo-model-menu" id="apollo-model-menu" role="listbox" aria-label="Suggested models" hidden></div>
          </div>
          <div id="apollo-model-error" class="apollo-error-msg">
            <span role="img" aria-label="Error">!</span> ${t('apolloErrModel')}
          </div>
        </div>

        <div class="apollo-field" id="apollo-apikey-field">
          <label for="apollo-apikey">${t('apolloApiKey')}</label>
          <span id="apollo-apikey-hint" class="apollo-hint">${t('apolloApiKeyHint')}</span>
          <div class="apollo-key-row">
            <input
              type="password"
              id="apollo-apikey"
              name="apiKey"
              minlength="8"
              placeholder="AIza..."
              autofocus
              aria-describedby="apollo-apikey-hint"
              aria-invalid="false"
              data-error="apollo-apikey-error"
              autocomplete="off"
              spellcheck="false"
            >
            <button type="button" class="apollo-mini-btn" id="apollo-key-vis-btn">${t('apolloShow')}</button>
          </div>
          <div id="apollo-apikey-error" class="apollo-error-msg">
            <span role="img" aria-label="Error">!</span> ${t('apolloErrApiKey')}
          </div>
          <div class="apollo-key-meta" id="apollo-key-mask"></div>
        </div>

        <label class="apollo-check-row" id="apollo-session-row">
          <input type="checkbox" id="apollo-session-only" name="sessionOnly">
          <span>${t('apolloSessionOnly')}</span>
        </label>

        <div class="apollo-test-status" id="apollo-test-status" aria-live="polite"></div>

        <div class="apollo-set-actions">
          <button type="button" class="ctrl-btn" id="apollo-test-btn">${t('apolloTestConn')}</button>
          <button type="button" class="ctrl-btn" id="apollo-clear-key-btn">${t('apolloClearKey')}</button>
          <span class="apollo-spacer"></span>
          <button type="button" class="ctrl-btn" id="apollo-cancel-btn">${t('cancel')}</button>
          <button type="submit" class="ctrl-btn is-active" id="apollo-save-btn">${t('save')}</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(dialog);
  document.body.appendChild(announcer);

  const form = dialog.querySelector('#apollo-set-form');
  const presetBtns = Array.from(dialog.querySelectorAll('[data-preset-id]'));
  const providerInputEl = dialog.querySelector('#apollo-provider');
  const providerDdWrap = dialog.querySelector('#apollo-provider-dd');
  const providerBtn = dialog.querySelector('#apollo-provider-btn');
  const providerValEl = dialog.querySelector('#apollo-provider-val');
  const providerMenu = dialog.querySelector('#apollo-provider-menu');
  const providerOpts = Array.from(dialog.querySelectorAll('[data-provider-opt]'));
  const localBarEl = dialog.querySelector('#apollo-local-bar');
  const localDotEl = dialog.querySelector('#apollo-local-dot');
  const localMsgEl = dialog.querySelector('#apollo-local-msg');
  const scanModelsBtn = dialog.querySelector('#apollo-scan-models-btn');
  const advUrlBtn = dialog.querySelector('#apollo-adv-url-btn');
  const baseUrlField = dialog.querySelector('#apollo-baseurl-field');
  const baseUrlEl = dialog.querySelector('#apollo-baseurl');
  const modelEl = dialog.querySelector('#apollo-model');
  const modelComboWrap = dialog.querySelector('#apollo-model-combo');
  const modelDdBtn = dialog.querySelector('#apollo-model-dd-btn');
  const modelMenuEl = dialog.querySelector('#apollo-model-menu');
  const apiKeyFieldEl = dialog.querySelector('#apollo-apikey-field');
  const apiKeyEl = dialog.querySelector('#apollo-apikey');
  const keyMaskEl = dialog.querySelector('#apollo-key-mask');
  const keyVisBtn = dialog.querySelector('#apollo-key-vis-btn');
  const sessionRowEl = dialog.querySelector('#apollo-session-row');
  const sessionOnlyEl = dialog.querySelector('#apollo-session-only');
  const testStatusEl = dialog.querySelector('#apollo-test-status');
  const testBtn = dialog.querySelector('#apollo-test-btn');
  const clearKeyBtn = dialog.querySelector('#apollo-clear-key-btn');
  const cancelBtn = dialog.querySelector('#apollo-cancel-btn');
  const closeXBtn = dialog.querySelector('#apollo-set-close-x');

  let providerMenuOpen = false;
  let modelMenuOpen = false;
  let advancedUrlOpen = false;
  let scanSeq = 0;
  const detectedLocalModelsMap = Object.create(null);

  function closeProviderMenu() {
    if (!providerMenuOpen) return;
    providerMenuOpen = false;
    providerMenu.hidden = true;
    providerBtn.classList.remove('is-open');
    providerBtn.setAttribute('aria-expanded', 'false');
  }

  function openProviderMenu() {
    closeModelMenu();
    providerMenuOpen = true;
    providerMenu.hidden = false;
    providerBtn.classList.add('is-open');
    providerBtn.setAttribute('aria-expanded', 'true');
  }

  function closeModelMenu() {
    if (!modelMenuOpen) return;
    modelMenuOpen = false;
    modelMenuEl.hidden = true;
    modelDdBtn.classList.remove('is-open');
    modelDdBtn.setAttribute('aria-expanded', 'false');
  }

  function openModelMenu() {
    closeProviderMenu();
    syncModelMenuActive();
    modelMenuOpen = true;
    modelMenuEl.hidden = false;
    modelDdBtn.classList.add('is-open');
    modelDdBtn.setAttribute('aria-expanded', 'true');
  }

  function syncModelMenuActive() {
    const cur = String(modelEl.value || '').trim();
    modelMenuEl.querySelectorAll('.apollo-dd-opt').forEach((opt) => {
      const active = opt.dataset.modelOpt === cur;
      opt.classList.toggle('is-selected', active);
      opt.setAttribute('aria-selected', String(active));
    });
  }

  function getEffectiveModelOptions(spec) {
    const detected = detectedLocalModelsMap[spec.id];
    if (Array.isArray(detected) && detected.length > 0) {
      const seen = new Set(detected.map((m) => m.id));
      const starter = (spec.modelOptions || []).filter((m) => !seen.has(m.id));
      return [...detected, ...starter];
    }
    return Array.isArray(spec.modelOptions) && spec.modelOptions.length > 0
      ? spec.modelOptions
      : (spec.models || []).map((id) => ({ id, hint: '' }));
  }

  function renderModelMenu(spec) {
    const list = getEffectiveModelOptions(spec);
    modelMenuEl.innerHTML = '';
    for (const item of list) {
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = 'apollo-dd-opt';
      opt.setAttribute('role', 'option');
      opt.dataset.modelOpt = item.id;
      opt.setAttribute('aria-selected', 'false');

      const stack = document.createElement('span');
      stack.className = 'apollo-dd-opt-stack';
      const idSpan = document.createElement('span');
      idSpan.className = 'apollo-dd-opt-id';
      idSpan.textContent = item.id;
      stack.appendChild(idSpan);
      if (item.hint) {
        const hintSpan = document.createElement('span');
        hintSpan.className = 'apollo-dd-opt-hint';
        hintSpan.textContent = item.hint;
        stack.appendChild(hintSpan);
      }

      const chk = document.createElement('span');
      chk.className = 'apollo-dd-opt-chk';
      chk.setAttribute('aria-hidden', 'true');
      chk.innerHTML = SETTINGS_SVG.check;

      opt.append(stack, chk);
      opt.addEventListener('click', () => {
        modelEl.value = item.id;
        syncModelMenuActive();
        syncAria(modelEl);
        closeModelMenu();
        modelEl.focus();
      });
      modelMenuEl.appendChild(opt);
    }
    syncModelMenuActive();
  }

  function selectProvider(providerId, { resetModel = false } = {}) {
    const spec = APOLLO_PROVIDERS[providerId] || APOLLO_PROVIDERS.gemini;
    providerInputEl.value = spec.id;
    providerValEl.textContent = spec.label;
    providerOpts.forEach((btn) => {
      const active = btn.dataset.providerOpt === spec.id;
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-selected', String(active));
    });
    syncProviderFields({ resetModel });
  }

  // Consistent ARIA sync + :user-invalid fallback per modern-web-guidance
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();
  const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports('selector(:user-invalid)');
  let announceTimer;

  const linkError = (el, shown) => {
    const errorId = el?.dataset?.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announceFieldError = (el) => {
    const err = dialog.querySelector(`#${el.dataset.error}`);
    if (!err) return;
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announceTimer = setTimeout(() => {
      announcer.textContent = err.textContent.replace(/\s+/g, ' ').trim();
    }, 350);
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.('input, select, textarea')) return;
    const isInvalid = supportsUserInvalid
      ? el.matches(':user-invalid')
      : el.classList.contains('user-invalid-fallback');
    if (isInvalid) {
      if (announce && !announced.has(el)) {
        announceFieldError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
    }
  };

  const applyFallbackValidity = (input) => {
    if (supportsUserInvalid || !input.checkValidity) return;
    const valid = input.validity.valid;
    input.classList.toggle('user-invalid-fallback', !valid);
    input.classList.toggle('user-valid-fallback', valid);
  };

  form.addEventListener(
    'blur',
    (e) => {
      const input = e.target;
      if (!input.matches?.('input, select')) return;
      if (!supportsUserInvalid) {
        const st = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
        st.hasBlurred = true;
        dirtyState.set(input, st);
        if (st.hasInteracted) applyFallbackValidity(input);
      }
      syncAria(input, true);
    },
    true
  );

  form.addEventListener('input', (e) => {
    const input = e.target;
    if (!input.matches?.('input')) return;
    if (input === modelEl) syncModelMenuActive();
    if (!supportsUserInvalid) {
      const st = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
      st.hasInteracted = true;
      dirtyState.set(input, st);
      if (st.hasBlurred) applyFallbackValidity(input);
    }
    syncAria(input);
  });

  form.addEventListener(
    'invalid',
    (e) => {
      const input = e.target;
      if (!supportsUserInvalid) {
        dirtyState.set(input, { hasInteracted: true, hasBlurred: true });
        applyFallbackValidity(input);
      }
      announced.add(input);
      syncAria(input);
    },
    true
  );

  // Light-dismiss fallback when closedby="any" is unsupported (e.g. Safari)
  let pressedOutside = false;
  const isOutsideDialog = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutsideDialog(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutsideDialog(e)) dialog.close('');
      pressedOutside = false;
    });
  }

  // Close custom dropdowns before dialog handles Escape
  dialog.addEventListener('cancel', (e) => {
    if (providerMenuOpen) {
      e.preventDefault();
      closeProviderMenu();
      providerBtn.focus();
    } else if (modelMenuOpen) {
      e.preventDefault();
      closeModelMenu();
      modelDdBtn.focus();
    }
  });

  dialog.addEventListener('pointerdown', (e) => {
    if (providerMenuOpen && !providerDdWrap.contains(e.target)) {
      closeProviderMenu();
    }
    if (modelMenuOpen && !modelComboWrap.contains(e.target)) {
      closeModelMenu();
    }
  });

  providerBtn.addEventListener('click', () => {
    if (providerMenuOpen) closeProviderMenu();
    else openProviderMenu();
  });

  modelDdBtn.addEventListener('click', () => {
    if (modelMenuOpen) closeModelMenu();
    else openModelMenu();
  });

  function syncPresetPills(providerId) {
    presetBtns.forEach((btn) => {
      const active = btn.dataset.presetId === providerId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  async function runLocalModelScan(spec, { autoPick = true } = {}) {
    if (!spec?.isLocal) return;
    const seq = ++scanSeq;
    localDotEl.className = 'apollo-local-dot';
    localMsgEl.textContent = t('apolloScanningModels');
    scanModelsBtn.disabled = true;

    try {
      const baseUrl = String(baseUrlEl.value || spec.defaultBaseUrl || '').trim();
      const res = await detectLocalAiModels({ provider: spec.id, baseUrl });
      if (seq !== scanSeq || providerInputEl.value !== spec.id) return;

      if (res.reachable) {
        detectedLocalModelsMap[spec.id] = res.models;
        renderModelMenu(spec);
        if (res.models.length > 0) {
          localDotEl.className = 'apollo-local-dot is-online';
          localMsgEl.textContent = t('apolloScanFound', { count: res.models.length });
          const currentModel = String(modelEl.value || '').trim();
          const hasCurrentInstalled = res.models.some((m) => m.id === currentModel);
          if (autoPick && (!currentModel || !hasCurrentInstalled)) {
            modelEl.value = res.models[0].id;
            syncModelMenuActive();
            syncAria(modelEl);
          }
        } else {
          localDotEl.className = 'apollo-local-dot is-offline';
          localMsgEl.textContent = t('apolloScanEmpty');
        }
      } else {
        localDotEl.className = 'apollo-local-dot is-offline';
        localMsgEl.textContent = res.error || t('apolloScanOffline');
      }
    } finally {
      if (seq === scanSeq) {
        scanModelsBtn.disabled = false;
      }
    }
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextId = btn.dataset.presetId;
      const spec = APOLLO_PROVIDERS[nextId];
      if (!spec) return;
      const changed = nextId !== providerInputEl.value;
      advancedUrlOpen = false;
      selectProvider(nextId, { resetModel: changed });
      closeProviderMenu();
      closeModelMenu();
      if (changed) testStatusEl.textContent = '';
      if (spec.isLocal) {
        runLocalModelScan(spec, { autoPick: true });
      }
    });
  });

  scanModelsBtn.addEventListener('click', () => {
    const spec = APOLLO_PROVIDERS[providerInputEl.value];
    if (spec?.isLocal) {
      runLocalModelScan(spec, { autoPick: true });
    }
  });

  advUrlBtn.addEventListener('click', () => {
    advancedUrlOpen = !advancedUrlOpen;
    syncProviderFields({ resetModel: false });
    if (advancedUrlOpen) baseUrlEl.focus();
  });

  providerOpts.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextId = btn.dataset.providerOpt;
      const changed = nextId !== providerInputEl.value;
      if (changed) advancedUrlOpen = false;
      selectProvider(nextId, { resetModel: changed });
      closeProviderMenu();
      if (changed) testStatusEl.textContent = '';
      if (APOLLO_PROVIDERS[nextId]?.isLocal) {
        runLocalModelScan(APOLLO_PROVIDERS[nextId], { autoPick: true });
      }
      providerBtn.focus();
    });
  });

  function syncProviderFields({ resetModel = false } = {}) {
    const spec = APOLLO_PROVIDERS[providerInputEl.value] || APOLLO_PROVIDERS.gemini;
    const cfg = loadApolloConfig();
    const hasVaultKeyForProvider = Boolean(cfg.hasKey && cfg.provider === spec.id);
    const isLocal = Boolean(spec.isLocal);
    const hideKey = Boolean(spec.hideApiKey);

    syncPresetPills(spec.id);
    localBarEl.hidden = !isLocal;
    if (isLocal) {
      if (resetModel || !String(baseUrlEl.value || '').trim()) {
        baseUrlEl.value = spec.defaultBaseUrl || '';
      }
      baseUrlField.hidden = !advancedUrlOpen;
    } else {
      baseUrlField.hidden = !spec.supportsBaseUrl;
    }
    baseUrlEl.required = Boolean(spec.supportsBaseUrl);

    apiKeyFieldEl.hidden = hideKey;
    sessionRowEl.hidden = hideKey;
    clearKeyBtn.hidden = hideKey;

    if (hideKey) {
      apiKeyEl.required = false;
      apiKeyEl.minLength = 0;
      apiKeyEl.value = '';
    } else {
      apiKeyEl.required = Boolean(spec.requiresKey && !hasVaultKeyForProvider);
      apiKeyEl.minLength = spec.requiresKey && (!hasVaultKeyForProvider || apiKeyEl.value.trim().length > 0) ? 8 : 0;
      apiKeyEl.placeholder = hasVaultKeyForProvider
        ? `${cfg.maskedKey || '****'} (saved in vault - leave blank to keep)`
        : spec.keyPlaceholder;
    }
    if (spec.baseUrlPlaceholder) baseUrlEl.placeholder = spec.baseUrlPlaceholder;

    if (resetModel) {
      modelEl.value = spec.defaultModel;
    }
    renderModelMenu(spec);
  }

  function hydrateForm() {
    const cfg = loadApolloConfig();
    form.reset();
    closeProviderMenu();
    closeModelMenu();
    advancedUrlOpen = false;
    dialog.querySelector('#apollo-settings-title').textContent = t('apolloSetTitle');
    modelEl.value = cfg.model;
    baseUrlEl.value = cfg.baseUrl;
    selectProvider(cfg.provider, { resetModel: false });
    apiKeyEl.value = '';
    apiKeyEl.type = 'password';
    keyVisBtn.textContent = t('apolloShow');
    sessionOnlyEl.checked = cfg.storageScope === 'session';
    keyMaskEl.textContent = cfg.hasKey ? `${t('apolloSavedKey')}: ${cfg.maskedKey}` : t('apolloNoKey');
    localDotEl.className = 'apollo-local-dot';
    localMsgEl.textContent = t('apolloLocalReadyHint');
    testStatusEl.textContent = '';
    testStatusEl.className = 'apollo-test-status';
    form.querySelectorAll('input').forEach((el) => {
      dirtyState.delete(el);
      el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
      syncAria(el);
    });
    if (APOLLO_PROVIDERS[cfg.provider]?.isLocal) {
      runLocalModelScan(APOLLO_PROVIDERS[cfg.provider], { autoPick: true });
    }
  }

  keyVisBtn.addEventListener('click', () => {
    const show = apiKeyEl.type === 'password';
    apiKeyEl.type = show ? 'text' : 'password';
    keyVisBtn.textContent = show ? t('apolloHide') : t('apolloShow');
  });

  clearKeyBtn.addEventListener('click', async () => {
    clearKeyBtn.disabled = true;
    try {
      const updated = await clearApolloKey();
      apiKeyEl.value = '';
      syncProviderFields({ resetModel: false });
      keyMaskEl.textContent = updated.hasKey ? `${t('apolloSavedKey')}: ${updated.maskedKey}` : t('apolloNoKey');
      testStatusEl.textContent = t('apolloKeyCleared');
      testStatusEl.className = 'apollo-test-status is-info';
      onConfigSaved?.(updated);
    } catch (err) {
      testStatusEl.textContent = err?.message || t('serverError');
      testStatusEl.className = 'apollo-test-status is-err';
    } finally {
      clearKeyBtn.disabled = false;
    }
  });

  testBtn.addEventListener('click', async () => {
    syncProviderFields({ resetModel: false });
    if (!form.reportValidity()) return;
    testBtn.disabled = true;
    testStatusEl.textContent = t('apolloTesting');
    testStatusEl.className = 'apollo-test-status is-info';
    try {
      const payload = {
        provider: providerInputEl.value,
        model: modelEl.value,
        apiKey: apiKeyEl.value,
        baseUrl: baseUrlEl.value,
        storageScope: sessionOnlyEl.checked ? 'session' : 'local'
      };
      const res = await testApolloConnection(payload);
      if (res.ok) {
        testStatusEl.textContent = `${t('apolloTestOk')} (${res.message})`;
        testStatusEl.className = 'apollo-test-status is-ok';
      } else {
        testStatusEl.textContent = res.message;
        testStatusEl.className = 'apollo-test-status is-err';
      }
    } catch {
      testStatusEl.textContent = t('serverError');
      testStatusEl.className = 'apollo-test-status is-err';
    } finally {
      testBtn.disabled = false;
    }
  });

  cancelBtn.addEventListener('click', () => dialog.close('cancel'));
  closeXBtn.addEventListener('click', () => dialog.close('cancel'));

  const saveBtn = dialog.querySelector('#apollo-save-btn');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    syncProviderFields({ resetModel: false });
    if (!form.reportValidity()) return;
    saveBtn.disabled = true;
    try {
      const saved = await saveApolloConfig({
        provider: providerInputEl.value,
        model: modelEl.value,
        apiKey: apiKeyEl.value,
        baseUrl: baseUrlEl.value,
        storageScope: sessionOnlyEl.checked ? 'session' : 'local'
      });
      apiKeyEl.value = '';
      onConfigSaved?.(saved);
      dialog.close('save');
    } catch (err) {
      testStatusEl.textContent = err?.message || t('serverError');
      testStatusEl.className = 'apollo-test-status is-err';
    } finally {
      saveBtn.disabled = false;
    }
  });

  dialog.addEventListener('close', () => {
    clearTimeout(announceTimer);
    announcer.textContent = '';
    apiKeyEl.value = '';
    apiKeyEl.type = 'password';
    keyVisBtn.textContent = t('apolloShow');
    closeProviderMenu();
    closeModelMenu();
    dialog.returnValue = '';
  });

  return {
    async open() {
      await refreshApolloVaultConfig().catch(() => {});
      hydrateForm();
      if (!dialog.open) {
        dialog.showModal();
      }
    },
    close() {
      if (dialog.open) dialog.close('cancel');
    },
    destroy() {
      clearTimeout(announceTimer);
      dialog.remove();
      announcer.remove();
    }
  };
}
