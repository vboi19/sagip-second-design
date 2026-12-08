/**
 * SAGIP Client-Side AES-GCM Encrypted Private Notebook (Notebook N-1)
 * 1-to-1 port of src/utils/crypto.ts + PrivateLogView + Form S-2 attachment drawer.
 * Plaintext entries NEVER leave this browser unless explicitly attached to an identified report.
 */
(function () {
  const NOTEBOOK_STORAGE_KEY = 'sagip_encrypted_notebook_v1';
  const NOTEBOOK_SALT_BYTES = 16;
  const PBKDF2_ITERATIONS = 100000;

  const SAMPLE_DEMO_LOG_ENTRIES = [
    {
      entryId: 'log-demo-1',
      entryDate: '2026-10-12',
      place: 'Home, evening',
      description: 'Argument escalated after asking about utility bills. I left the room and stayed with a neighbor overnight.',
      createdAt: '2026-10-12T20:15:00Z',
    },
    {
      entryId: 'log-demo-2',
      entryDate: '2026-10-19',
      place: 'By phone',
      description: 'Received repeated threatening messages while at work. Kept screenshots and noted the call times.',
      createdAt: '2026-10-19T14:30:00Z',
    },
    {
      entryId: 'log-demo-3',
      entryDate: '2026-10-26',
      place: 'Home, kitchen',
      description: 'Household money withheld again and keys to the gate were taken without explanation.',
      createdAt: '2026-10-26T09:10:00Z',
    },
  ];

  function toBase64(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function fromBase64(b64) {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function deriveAesKey(passphrase, salt) {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(passphrase),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  function generateUuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function hasEncryptedNotebook() {
    try {
      return Boolean(localStorage.getItem(NOTEBOOK_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  function wipeEncryptedNotebook() {
    try {
      localStorage.removeItem(NOTEBOOK_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  async function saveEncryptedNotebook(entries, passphrase) {
    const salt = crypto.getRandomValues(new Uint8Array(NOTEBOOK_SALT_BYTES));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt);
    const encoded = new TextEncoder().encode(JSON.stringify(entries));
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, encoded);

    const vault = {
      version: 1,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ciphertext: toBase64(encrypted),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(NOTEBOOK_STORAGE_KEY, JSON.stringify(vault));
  }

  async function unlockEncryptedNotebook(passphrase) {
    const raw = localStorage.getItem(NOTEBOOK_STORAGE_KEY);
    if (!raw) return [];
    const vault = JSON.parse(raw);
    const salt = fromBase64(vault.salt);
    const iv = fromBase64(vault.iv);
    const ciphertext = fromBase64(vault.ciphertext);
    const key = await deriveAesKey(passphrase, salt);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ciphertext);
    const json = new TextDecoder().decode(decrypted);
    return JSON.parse(json);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Expose API globally for sagip.js (Quick Exit) and Form S-2 attachment drawer
  window.SagipCrypto = {
    hasEncryptedNotebook,
    wipeEncryptedNotebook,
    saveEncryptedNotebook,
    unlockEncryptedNotebook,
    SAMPLE_DEMO_LOG_ENTRIES,
  };

  // =========================================================================
  // Notebook N-1 Page Controller
  // =========================================================================
  function initNotebookPage() {
    const root = document.getElementById('sagip-notebook-app');
    if (!root) return;

    let vaultExists = hasEncryptedNotebook();
    let unlocked = false;
    let passphrase = '';
    let entries = [];
    let editingId = null;

    const lockSection = document.getElementById('nb-lock-section');
    const unlockedSection = document.getElementById('nb-unlocked-section');
    const lockTitle = document.getElementById('nb-lock-title');
    const lockSubmitBtn = document.getElementById('nb-lock-submit');
    const sampleWrap = document.getElementById('nb-sample-wrap');
    const sampleBtn = document.getElementById('nb-load-sample');
    const passInput = document.getElementById('nb-pass');
    const lockErrorBox = document.getElementById('nb-lock-error');
    const lockErrorText = document.getElementById('nb-lock-error-text');
    const wipeBtn = document.getElementById('nb-wipe-vault');

    const lockForm = document.getElementById('nb-lock-form');
    const entryForm = document.getElementById('nb-entry-form');
    const entryHeading = document.getElementById('nb-entry-heading');
    const entrySubmitBtn = document.getElementById('nb-entry-submit');
    const entryCancelBtn = document.getElementById('nb-entry-cancel');
    const entryError = document.getElementById('nb-entry-error');
    const dateInput = document.getElementById('log-date');
    const placeInput = document.getElementById('log-place');
    const descInput = document.getElementById('log-desc');
    const entriesCount = document.getElementById('nb-entries-count');
    const entriesList = document.getElementById('nb-entries-list');
    const lockBtn = document.getElementById('nb-lock-btn');
    const exportBtn = document.getElementById('nb-export-btn');

    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }

    function renderState() {
      vaultExists = hasEncryptedNotebook();
      lockSection.classList.toggle('hidden', unlocked);
      unlockedSection.classList.toggle('hidden', !unlocked);

      if (!unlocked) {
        lockTitle.textContent = vaultExists
          ? 'Unlock your private notebook.'
          : 'Choose a passphrase for this device.';
        lockSubmitBtn.textContent = vaultExists ? 'UNLOCK NOTEBOOK →' : 'CREATE NOTEBOOK →';
        passInput.placeholder = vaultExists ? 'Enter your passphrase' : 'Create a passphrase';
        sampleWrap.classList.toggle('hidden', vaultExists);
        wipeBtn.classList.toggle('hidden', !vaultExists);
      } else {
        entryHeading.textContent = editingId ? 'Edit entry' : 'New entry';
        entrySubmitBtn.textContent = editingId ? 'UPDATE ENTRY' : 'SAVE ON THIS DEVICE';
        entryCancelBtn.classList.toggle('hidden', !editingId);
        entriesCount.textContent = `(${entries.length})`;

        if (entries.length === 0) {
          entriesList.innerHTML =
            '<p style="padding:1.25rem 0;font-size:0.75rem;color:#6B645A;">No entries saved yet. Your notes will appear here in blue ink.</p>';
        } else {
          entriesList.innerHTML = entries
            .map(
              (item) => `
              <div class="sm-col-row" style="padding:0.9rem 0;border-bottom:1px solid #7D756A;">
                <div class="sm-col-4 font-mono" style="font-size:11px;line-height:1.4;margin-bottom:0.35rem;">
                  <p class="tabular-nums" style="font-weight:700;color:#181614;">${escapeHtml(item.entryDate)}</p>
                  <p class="break-words" style="color:#5C554B;">${escapeHtml(item.place || '—')}</p>
                  <div style="display:flex;gap:0.65rem;padding-top:0.4rem;font-size:10px;">
                    <button type="button" data-nb-edit="${escapeHtml(item.entryId)}" class="link-underline" style="font-size:10px;">edit</button>
                    <button type="button" data-nb-delete="${escapeHtml(item.entryId)}" class="link-underline link-underline--danger" style="font-size:10px;">delete</button>
                  </div>
                </div>
                <p class="sm-col-8 font-hand break-words" style="font-size:1.35rem;color:#1E4D9B;line-height:1.3;">${escapeHtml(item.description)}</p>
              </div>`
            )
            .join('');
        }
      }
    }

    function showLockError(msg) {
      if (!msg) {
        lockErrorBox.classList.add('hidden');
        lockErrorText.textContent = '';
      } else {
        lockErrorText.textContent = msg;
        lockErrorBox.classList.remove('hidden');
      }
    }

    lockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showLockError('');
      const val = passInput.value;
      if (val.trim().length < 4) {
        showLockError('Please choose a passphrase of at least 4 characters.');
        return;
      }
      if (!hasEncryptedNotebook()) {
        await saveEncryptedNotebook([], val);
        passphrase = val;
        entries = [];
        unlocked = true;
        renderState();
        return;
      }
      try {
        const decrypted = await unlockEncryptedNotebook(val);
        passphrase = val;
        entries = decrypted;
        unlocked = true;
        renderState();
      } catch {
        showLockError('Incorrect passphrase. The log cannot be recovered without it.');
      }
    });

    sampleBtn?.addEventListener('click', async () => {
      showLockError('');
      const demoPass = 'sagip-demo';
      await saveEncryptedNotebook(SAMPLE_DEMO_LOG_ENTRIES, demoPass);
      passphrase = demoPass;
      passInput.value = demoPass;
      entries = SAMPLE_DEMO_LOG_ENTRIES.slice();
      unlocked = true;
      renderState();
    });

    wipeBtn?.addEventListener('click', () => {
      wipeEncryptedNotebook();
      unlocked = false;
      entries = [];
      passphrase = '';
      passInput.value = '';
      editingId = null;
      showLockError('');
      renderState();
    });

    entryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      entryError.classList.add('hidden');
      const d = dateInput.value.trim();
      const p = placeInput.value.trim();
      const desc = descInput.value.trim();
      if (!d || !desc) {
        entryError.textContent = 'Please enter a date and what happened.';
        entryError.classList.remove('hidden');
        return;
      }

      if (editingId) {
        entries = entries.map((item) =>
          item.entryId === editingId
            ? { ...item, entryDate: d, place: p || undefined, description: desc }
            : item
        );
        editingId = null;
      } else {
        entries = [
          {
            entryId: generateUuid(),
            entryDate: d,
            place: p || undefined,
            description: desc,
            createdAt: new Date().toISOString(),
          },
          ...entries,
        ];
      }

      await saveEncryptedNotebook(entries, passphrase);
      placeInput.value = '';
      descInput.value = '';
      renderState();
    });

    entriesList.addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-nb-edit]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-nb-edit');
        const found = entries.find((item) => item.entryId === id);
        if (found) {
          editingId = found.entryId;
          dateInput.value = found.entryDate;
          placeInput.value = found.place || '';
          descInput.value = found.description;
          renderState();
          descInput.focus();
        }
        return;
      }

      const delBtn = e.target.closest('[data-nb-delete]');
      if (delBtn) {
        const id = delBtn.getAttribute('data-nb-delete');
        entries = entries.filter((item) => item.entryId !== id);
        // Bug fix: clear editingId if currently editing the deleted entry
        if (editingId === id) {
          editingId = null;
          placeInput.value = '';
          descInput.value = '';
        }
        await saveEncryptedNotebook(entries, passphrase);
        renderState();
      }
    });

    entryCancelBtn?.addEventListener('click', () => {
      editingId = null;
      placeInput.value = '';
      descInput.value = '';
      renderState();
    });

    lockBtn?.addEventListener('click', () => {
      unlocked = false;
      passphrase = '';
      passInput.value = '';
      entries = [];
      editingId = null;
      renderState();
    });

    exportBtn?.addEventListener('click', () => {
      const text = entries
        .map((e) => `${e.entryDate}${e.place ? ` (${e.place})` : ''}\n${e.description}\n---`)
        .join('\n\n');
      const blob = new Blob([text || 'No entries recorded yet.\n'], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'private-notes.txt';
      a.click();
      URL.revokeObjectURL(url);
    });

    renderState();
  }

  // =========================================================================
  // Form S-2 Step 3 Notebook Attachment Drawer
  // =========================================================================
  function initReportAttachDrawer() {
    const toggleBtn = document.getElementById('rw-toggle-attach');
    const drawer = document.getElementById('rw-attach-drawer');
    if (!toggleBtn || !drawer) return;

    const closeBtn = document.getElementById('rw-close-attach');
    const reportType = drawer.getAttribute('data-report-type');
    const contentEl = document.getElementById('rw-attach-content');
    const hiddenJson = document.getElementById('rw-attached-json');
    const hiddenConsent = document.getElementById('rw-log-consent-input');
    const countSpan = document.getElementById('rw-attach-count');

    let unlockedEntries = null;
    let selectedIds = [];
    let consentChecked = false;
    let unlockError = '';

    // Restore previously attached entries from draft JSON
    try {
      const initial = JSON.parse(hiddenJson.value || '[]');
      if (Array.isArray(initial) && initial.length > 0) {
        unlockedEntries = initial;
        selectedIds = initial.map((e) => e.entryId);
        consentChecked = hiddenConsent.value === 'true';
      }
    } catch {
      // ignore
    }

    function syncHidden() {
      if (unlockedEntries && selectedIds.length > 0) {
        const picked = unlockedEntries
          .filter((e) => selectedIds.includes(e.entryId))
          .map(({ entryId, entryDate, description, place }) => ({
            entryId,
            entryDate,
            description,
            place,
          }));
        hiddenJson.value = JSON.stringify(picked);
        countSpan.textContent = ` (${picked.length})`;
      } else {
        hiddenJson.value = '[]';
        countSpan.textContent = '';
      }
      hiddenConsent.value = consentChecked ? 'true' : 'false';
    }

    function renderDrawer() {
      if (reportType === 'Anonymous') {
        contentEl.innerHTML =
          '<p style="color:#5C554B;">Incident log entries can only be attached to an identified report (Step 2).</p>';
        return;
      }
      if (!hasEncryptedNotebook()) {
        contentEl.innerHTML =
          '<p style="color:#5C554B;">No encrypted Private Incident Log found on this device. You can create one in Incident Log.</p>';
        return;
      }
      if (!unlockedEntries) {
        contentEl.innerHTML = `
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">
            <input id="rw-nb-pass" type="password" placeholder="Notebook passphrase" class="input-line" style="flex:1;min-width:160px;font-size:0.75rem;" />
            <button type="button" id="rw-nb-unlock" class="btn-ink" style="padding:0.45rem 0.85rem;">Unlock</button>
            ${unlockError ? `<p style="width:100%;color:#C4251C;font-weight:700;">${escapeHtml(unlockError)}</p>` : ''}
          </div>`;
        document.getElementById('rw-nb-unlock')?.addEventListener('click', async () => {
          const pass = document.getElementById('rw-nb-pass')?.value || '';
          try {
            unlockedEntries = await unlockEncryptedNotebook(pass);
            unlockError = '';
            renderDrawer();
          } catch {
            unlockError = 'Incorrect passphrase. Private notebook could not be unlocked.';
            renderDrawer();
          }
        });
        return;
      }

      if (unlockedEntries.length === 0) {
        contentEl.innerHTML = '<p style="color:#5C554B;">Your notebook currently has no saved entries.</p>';
        return;
      }

      const itemsHtml = unlockedEntries
        .map((entry) => {
          const checked = selectedIds.includes(entry.entryId);
          return `
            <button type="button" data-rw-entry="${escapeHtml(entry.entryId)}" style="width:100%;display:flex;align-items:flex-start;gap:0.75rem;padding:0.55rem;background:#FBF9F2;border:1px solid #BDB4A3;text-align:left;cursor:pointer;">
              <span class="paper-checkbox" aria-hidden="true">${checked ? '<svg viewBox="0 0 28 28" fill="none"><path d="M4 15.5 L11.5 22.5 L25 4.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</span>
              <div class="min-w-0">
                <p style="font-weight:700;">${escapeHtml(entry.entryDate)}${entry.place ? ` · ${escapeHtml(entry.place)}` : ''}</p>
                <p class="font-hand break-words" style="font-size:1.05rem;color:#1E4D9B;">${escapeHtml(entry.description)}</p>
              </div>
            </button>`;
        })
        .join('');

      const consentHtml =
        selectedIds.length > 0
          ? `<button type="button" id="rw-log-consent-btn" style="display:flex;align-items:center;gap:0.75rem;padding-top:0.5rem;background:none;border:0;text-align:left;font-weight:700;cursor:pointer;">
               <span class="paper-checkbox" aria-hidden="true">${consentChecked ? '<svg viewBox="0 0 28 28" fill="none"><path d="M4 15.5 L11.5 22.5 L25 4.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</span>
               <span>I consent to attach ${selectedIds.length} selected notebook entries.</span>
             </button>`
          : '';

      contentEl.innerHTML = `<div class="stack-2">${itemsHtml}${consentHtml}</div>`;

      contentEl.querySelectorAll('[data-rw-entry]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-rw-entry');
          if (selectedIds.includes(id)) {
            selectedIds = selectedIds.filter((x) => x !== id);
          } else {
            selectedIds = [...selectedIds, id];
          }
          syncHidden();
          renderDrawer();
        });
      });

      document.getElementById('rw-log-consent-btn')?.addEventListener('click', () => {
        consentChecked = !consentChecked;
        syncHidden();
        renderDrawer();
      });
    }

    toggleBtn.addEventListener('click', () => {
      drawer.classList.toggle('hidden');
      if (!drawer.classList.contains('hidden')) {
        renderDrawer();
      }
    });

    closeBtn?.addEventListener('click', () => {
      drawer.classList.add('hidden');
    });

    syncHidden();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initNotebookPage();
    initReportAttachDrawer();
  });
})();
