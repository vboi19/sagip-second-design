import React from 'react';
import { useSagip } from '../context/SagipContext';
import { PublicPage } from '../types/sagip';

interface TopBarProps {
  onRequestQuickExit: () => void;
}

export function TopBar({ onRequestQuickExit }: TopBarProps) {
  const { language, setLanguage, page, setPage } = useSagip();

  const handleNav = (id: PublicPage) => {
    setPage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="flex items-end justify-between gap-4 relative z-20">
      {/* Left: Manila Folder Tab */}
      <button
        type="button"
        onClick={() => handleNav('home')}
        className="bg-[#DFCCA3] hover:bg-[#E7D7B4] border border-b-0 border-[#AE9A70] px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-mono text-[#181614] tracking-tight whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        SAGIP · Barangay VAWC Desk
      </button>

      {/* Center subtle page shortcuts on wider desktop (clean unboxed text) */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex items-center gap-5 pb-2 text-xs font-mono text-[#38332C]"
      >
        {[
          { id: 'home' as PublicPage, label: language === 'en' ? 'Form S-1' : 'Form S-1' },
          { id: 'rights' as PublicPage, label: language === 'en' ? 'Rights' : 'Karapatan' },
          { id: 'contacts' as PublicPage, label: language === 'en' ? 'Directory' : 'Tanggapan' },
          { id: 'notebook' as PublicPage, label: language === 'en' ? 'Notebook' : 'Talaarawan' },
          { id: 'status' as PublicPage, label: language === 'en' ? 'Status' : 'Estado' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleNav(item.id)}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              page === item.id
                ? 'text-[#181614] font-bold underline underline-offset-4'
                : 'hover:text-[#181614] hover:underline underline-offset-4'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Right: EN / FIL + Crimson QUICK EXIT · ESC */}
      <div className="flex items-center gap-4 sm:gap-5 pb-1 shrink-0">
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#181614]" role="group" aria-label="Language">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`cursor-pointer whitespace-nowrap ${
              language === 'en' ? 'font-bold underline underline-offset-4' : 'opacity-70 hover:opacity-100'
            }`}
          >
            EN
          </button>
          <span aria-hidden="true" className="opacity-50">/</span>
          <button
            type="button"
            onClick={() => setLanguage('fil')}
            className={`cursor-pointer whitespace-nowrap ${
              language === 'fil' ? 'font-bold underline underline-offset-4' : 'opacity-70 hover:opacity-100'
            }`}
          >
            FIL
          </button>
        </div>

        <button
          type="button"
          onClick={onRequestQuickExit}
          className="hidden md:inline-flex items-center px-4 py-2 bg-[#C4251C] hover:bg-[#A11C15] text-white font-mono text-xs font-bold tracking-wider uppercase shadow-[2px_2px_0_#181614] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          QUICK EXIT · ESC
        </button>
      </div>
    </header>
  );
}
