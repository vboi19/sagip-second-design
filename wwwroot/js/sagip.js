/**
 * SAGIP Global UI Interactions (Quick Exit ESC, Reference Code Inputs, Copy/Save, Staff Timeout, Modals)
 */
(function () {
  // =========================================================================
  // 1. Quick Exit + Global ESC Key Handler (Public Pages)
  // =========================================================================
  function performQuickExit(alsoDeleteLog) {
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
    if (alsoDeleteLog && window.SagipCrypto) {
      window.SagipCrypto.wipeEncryptedNotebook();
    }
    const form = document.getElementById('sagip-quick-exit-form');
    if (form) {
      form.submit();
    } else {
      window.location.replace('/Home/Bulletin');
    }
  }

  function requestQuickExit() {
    const hasLog = window.SagipCrypto ? window.SagipCrypto.hasEncryptedNotebook() : false;
    const modal = document.getElementById('sagip-quick-exit-modal');
    if (hasLog && modal) {
      modal.classList.remove('hidden');
    } else {
      performQuickExit(false);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-quick-exit-trigger]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        requestQuickExit();
      });
    });

    const modal = document.getElementById('sagip-quick-exit-modal');
    document.getElementById('qe-keep-exit')?.addEventListener('click', () => performQuickExit(false));
    document.getElementById('qe-wipe-exit')?.addEventListener('click', () => performQuickExit(true));
    document.getElementById('qe-cancel')?.addEventListener('click', () => modal?.classList.add('hidden'));

    // =========================================================================
    // 1b. First-Visit Safety Tip Pop-Up Modal (AD-003 / AC-023 — browser-only flag)
    // =========================================================================
    const safetyTip = document.getElementById('sagip-safety-tip');
    if (safetyTip) {
      let seen = false;
      try {
        seen = localStorage.getItem('sagip_safety_tip_seen') === '1';
      } catch {
        seen = false;
      }
      if (!seen) {
        safetyTip.classList.remove('hidden');
      }
      const dismissSafetyTip = () => {
        safetyTip.classList.add('hidden');
        try {
          localStorage.setItem('sagip_safety_tip_seen', '1');
        } catch {
          // ignore
        }
      };
      safetyTip.querySelectorAll('[data-dismiss-safety-tip]').forEach((btn) => {
        btn.addEventListener('click', dismissSafetyTip);
      });
      safetyTip.addEventListener('click', (e) => {
        if (e.target === safetyTip) dismissSafetyTip();
      });
    }

    // Dismissible Emergency Notice Strip (session-only so it returns on fresh visits)
    const emergencyStrip = document.getElementById('sagip-emergency-strip');
    if (emergencyStrip) {
      try {
        if (sessionStorage.getItem('sagip_emergency_strip_closed') === '1') {
          emergencyStrip.classList.add('hidden');
        }
      } catch {
        // ignore
      }
      document.getElementById('sagip-close-emergency-strip')?.addEventListener('click', () => {
        emergencyStrip.classList.add('hidden');
        try {
          sessionStorage.setItem('sagip_emergency_strip_closed', '1');
        } catch {
          // ignore
        }
      });
    }

    // =========================================================================
    // 1c. Smooth Scroll-Reveal Pop-Up Observer ([data-reveal])
    // =========================================================================
    const revealEls = document.querySelectorAll('[data-reveal]');
    if (revealEls.length > 0) {
      const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced || typeof IntersectionObserver === 'undefined') {
        revealEls.forEach((el) => el.classList.add('is-revealed'));
      } else {
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('is-revealed');
                observer.unobserve(entry.target);
              }
            });
          },
          {
            threshold: 0.12,
            rootMargin: '0px 0px -36px 0px',
          }
        );

        revealEls.forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 0.92) {
            requestAnimationFrame(() => el.classList.add('is-revealed'));
          } else {
            observer.observe(el);
          }
        });
      }
    }

    // Global ESC shortcut on public pages only
    if (document.body.getAttribute('data-public-page') === 'true') {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          if (modal && !modal.classList.contains('hidden')) {
            modal.classList.add('hidden');
            return;
          }
          e.preventDefault();
          requestQuickExit();
        }
      });
    }

    // =========================================================================
    // 2. Reference Code 3-Segment Auto-Advance & Paste (Form S-3)
    // =========================================================================
    const seg1 = document.getElementById('status-seg1');
    const seg2 = document.getElementById('status-seg2');
    const seg3 = document.getElementById('status-seg3');
    if (seg1 && seg2 && seg3) {
      const segs = [seg1, seg2, seg3];
      segs.forEach((input, idx) => {
        input.addEventListener('input', () => {
          const clean = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
          input.value = clean;
          if (clean.length === 4 && segs[idx + 1]) {
            segs[idx + 1].focus();
          }
        });
        input.addEventListener('paste', (e) => {
          const text = (e.clipboardData?.getData('text') || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
          if (text.length >= 8) {
            e.preventDefault();
            seg1.value = text.slice(0, 4);
            seg2.value = text.slice(4, 8);
            seg3.value = text.slice(8, 12);
          }
        });
      });
    }

    // =========================================================================
    // 3. Copy Reference Code & Download .TXT Stub (Form S-2 Received)
    // =========================================================================
    document.querySelectorAll('[data-copy-text]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-copy-text') || '';
        const copiedLabel = btn.getAttribute('data-copied-label') || 'COPIED ✓';
        const original = btn.textContent;
        try {
          navigator.clipboard?.writeText(text);
        } catch {
          // ignore
        }
        btn.textContent = copiedLabel;
        setTimeout(() => {
          btn.textContent = original;
        }, 2000);
      });
    });

    const saveTxtBtn = document.getElementById('btn-save-code-txt');
    saveTxtBtn?.addEventListener('click', () => {
      const code = saveTxtBtn.getAttribute('data-code') || '';
      const office = saveTxtBtn.getAttribute('data-office') || 'Barangay VAWC Desk';
      const blob = new Blob(
        [
          `Reference Code: ${code}\nReceiving Office: ${office}\nNote: Keep this code somewhere private. Lost codes cannot be recovered.\n`,
        ],
        { type: 'text/plain;charset=utf-8' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reference-${code}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    });

    // =========================================================================
    // 4. Form S-2 Word Counter & Live Conditional Toggles
    // =========================================================================
    const narrativeInput = document.getElementById('rw-incident-desc');
    const wordCountEl = document.getElementById('rw-word-count');
    if (narrativeInput && wordCountEl) {
      const updateCount = () => {
        const txt = narrativeInput.value.trim();
        const count = txt ? txt.split(/\s+/).length : 0;
        wordCountEl.textContent = `${count} words`;
      };
      narrativeInput.addEventListener('input', updateCount);
      updateCount();
    }

    // =========================================================================
    // 5. Paper Checkbox Visual Sync for Form Controls
    // =========================================================================
    document.querySelectorAll('[data-paper-check-toggle]').forEach((label) => {
      const inputId = label.getAttribute('data-paper-check-toggle');
      const input = inputId ? document.getElementById(inputId) : label.querySelector('input');
      if (!input) return;
      const sync = () => {
        const box = label.querySelector('.paper-checkbox');
        if (!box) return;
        box.innerHTML = input.checked
          ? '<svg viewBox="0 0 28 28" fill="none"><path d="M4 15.5 L11.5 22.5 L25 4.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
          : '';
      };
      input.addEventListener('change', sync);
      sync();
    });

    // =========================================================================
    // 6. Staff Inactivity Auto-Timeout (SA-010, AC-030)
    // =========================================================================
    const timeoutAttr = document.body.getAttribute('data-staff-timeout-minutes');
    if (timeoutAttr) {
      const mins = Math.max(5, parseInt(timeoutAttr, 10) || 15);
      let timerId = null;
      const resetTimer = () => {
        clearTimeout(timerId);
        timerId = setTimeout(() => {
          const timeoutForm = document.getElementById('sagip-timeout-form');
          if (timeoutForm) timeoutForm.submit();
        }, mins * 60 * 1000);
      };
      ['mousedown', 'keydown', 'scroll', 'touchstart'].forEach((ev) =>
        window.addEventListener(ev, resetTimer, { passive: true })
      );
      resetTimer();
    }

    // =========================================================================
    // 7. Admin Deactivate Staff Confirmation / Last-Admin Safeguard Modal
    // =========================================================================
    const deactModal = document.getElementById('admin-deactivate-modal');
    if (deactModal) {
      const titleEl = document.getElementById('deact-title');
      const kickerEl = document.getElementById('deact-kicker');
      const bodyBlocked = document.getElementById('deact-body-blocked');
      const bodyConfirm = document.getElementById('deact-body-confirm');
      const blockedName = document.getElementById('deact-blocked-name');
      const confirmText = document.getElementById('deact-confirm-text');
      const userIdInput = document.getElementById('deact-user-id');
      const confirmBtn = document.getElementById('deact-confirm-btn');
      const cancelBtn = document.getElementById('deact-cancel-btn');

      document.querySelectorAll('[data-open-deactivate]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const uid = btn.getAttribute('data-user-id') || '';
          const fullName = btn.getAttribute('data-user-name') || '';
          const role = btn.getAttribute('data-user-role') || '';
          const isLastAdmin = btn.getAttribute('data-last-admin') === 'true';

          userIdInput.value = uid;
          if (isLastAdmin) {
            kickerEl.textContent = 'SAFEGUARD TRIGGERED';
            titleEl.textContent = 'This action is blocked.';
            blockedName.textContent = fullName;
            bodyBlocked.classList.remove('hidden');
            bodyConfirm.classList.add('hidden');
            confirmBtn.classList.add('hidden');
            cancelBtn.textContent = 'CLOSE';
          } else {
            kickerEl.textContent = 'ACCOUNT STATUS CHANGE';
            titleEl.textContent = `Deactivate ${fullName}?`;
            confirmText.textContent =
              `${fullName} will be signed out immediately.` +
              (role === 'DeskOfficer'
                ? ' Any open cases assigned to this officer will automatically become unassigned.'
                : '');
            bodyBlocked.classList.add('hidden');
            bodyConfirm.classList.remove('hidden');
            confirmBtn.classList.remove('hidden');
            cancelBtn.textContent = 'CANCEL';
          }
          deactModal.classList.remove('hidden');
        });
      });

      document.querySelectorAll('[data-close-deactivate]').forEach((btn) => {
        btn.addEventListener('click', () => deactModal.classList.add('hidden'));
      });
    }
  });
})();
