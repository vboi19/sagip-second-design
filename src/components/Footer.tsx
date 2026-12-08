import React from 'react';
import { useSagip } from '../context/SagipContext';

export function Footer() {
  const { setPage } = useSagip();

  const navigate = (target: 'privacy' | 'accessibility' | 'staff-login') => {
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="pt-4 pb-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] font-mono text-[#3F3931]">
      <p>
        SAGIP · Safe, Anonymous Guide for Incident Protection · RA 9262 · RA 10173
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('privacy')}
          className="underline underline-offset-2 hover:text-[#181614] cursor-pointer"
        >
          Privacy
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('accessibility')}
          className="underline underline-offset-2 hover:text-[#181614] cursor-pointer"
        >
          Accessibility
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => navigate('staff-login')}
          className="underline underline-offset-2 hover:text-[#181614] font-bold cursor-pointer"
        >
          Staff sign-in
        </button>
      </div>
    </footer>
  );
}
