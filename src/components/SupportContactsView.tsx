import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';

type DirectoryCategory = 'All' | 'Barangay' | 'Police' | 'Social welfare' | 'Health' | 'Legal';

export function SupportContactsView({ embedded = false }: { embedded?: boolean }) {
  const { language, supportContacts, settings } = useSagip();
  const [category, setCategory] = useState<DirectoryCategory>('All');
  const [query, setQuery] = useState('');

  const publishedContacts = [...supportContacts]
    .filter((c) => c.isActive && c.publicationStatus !== 'Draft')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  // Build index cards including Emergency 911 + published offices
  const cards = [
    {
      id: 'emergency-911',
      tag: 'EMERGENCY',
      filterGroup: 'Police' as DirectoryCategory,
      title: language === 'en' ? 'Police · Fire · Ambulance' : 'Pulis · Bumbero · Ambulansya',
      phone: '911',
      hours: '24 hours',
      address: '',
      guidance:
        language === 'en'
          ? 'Call immediately if you or someone else is in danger right now.'
          : 'Tumawag agad kung ikaw o ang ibang tao ay nasa panganib.',
    },
    ...publishedContacts.map((sc) => {
      const lower = `${sc.categoryEn} ${sc.officeNameEn}`.toLowerCase();
      let filterGroup: DirectoryCategory = 'Barangay';
      let tag = 'BARANGAY';
      if (lower.includes('pnp') || lower.includes('police')) {
        filterGroup = 'Police';
        tag = 'POLICE';
      } else if (lower.includes('social') || lower.includes('mswdo') || lower.includes('welfare')) {
        filterGroup = 'Social welfare';
        tag = 'SOCIAL WELFARE';
      } else if (lower.includes('health') || lower.includes('rhu') || lower.includes('hospital')) {
        filterGroup = 'Health';
        tag = 'HEALTH';
      } else if (lower.includes('legal') || lower.includes('attorney') || lower.includes('pao')) {
        filterGroup = 'Legal';
        tag = 'LEGAL';
      }

      return {
        id: sc.contactId,
        tag,
        filterGroup,
        title: language === 'en' ? sc.officeNameEn : sc.officeNameFil,
        phone: sc.phone,
        hours: language === 'en' ? sc.hoursEn : sc.hoursFil,
        address: language === 'en' ? sc.addressEn || '' : sc.addressFil || sc.addressEn || '',
        guidance: language === 'en' ? sc.guidanceEn || '' : sc.guidanceFil || sc.guidanceEn || '',
      };
    }),
  ];

  const visibleCards = cards.filter((card) => {
    if (category !== 'All' && card.filterGroup !== category) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return (
        card.title.toLowerCase().includes(q) ||
        card.tag.toLowerCase().includes(q) ||
        card.phone.toLowerCase().includes(q) ||
        card.guidance.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filters: DirectoryCategory[] = [
    'All',
    'Barangay',
    'Police',
    'Social welfare',
    'Health',
    'Legal',
  ];

  return (
    <article
      className={
        embedded
          ? 'space-y-6'
          : 'paper-sheet px-6 sm:px-12 py-8 sm:py-10 space-y-6'
      }
    >
      <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            {settings.barangayName.toUpperCase()} · VAWC DESK
          </p>
          <h1 className="font-typewriter text-2xl sm:text-[28px] text-[#181614]">
            DIRECTORY D-1 · SUPPORT CONTACTS
          </h1>
        </div>
        <span className="font-mono text-xs text-[#5C554B]">Tap a number to call</span>
      </header>

      {/* Filter Buttons + Underlined Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setCategory(f)}
              className={`px-3 py-1.5 border font-mono text-xs whitespace-nowrap cursor-pointer transition-colors ${
                category === f
                  ? 'bg-[#181614] border-[#181614] text-[#FBF9F2] font-bold'
                  : 'bg-[#FBF9F2] border-[#181614] text-[#181614] hover:bg-[#F4EFE1]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a name or service..."
          className="border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1 font-mono text-xs text-[#181614] placeholder:text-[#8E867B] w-full sm:w-56 focus:outline-none"
        />
      </div>

      {/* Ruled Index Cards Grid (3 cols desktop matching Page 11) */}
      {visibleCards.length === 0 ? (
        <div className="border border-dashed border-[#7D756A] p-8 text-center font-mono text-xs text-[#5C554B]">
          No offices match your filter. Try selecting &ldquo;All&rdquo; or clearing the search box.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleCards.map((card) => (
            <div
              key={card.id}
              className="index-card-ruled p-4 min-h-[196px] flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C554B] pb-2">
                  {card.tag}
                </p>
                <h2 className="font-typewriter text-lg text-[#181614] leading-snug pt-1">
                  {card.title}
                </h2>
              </div>

              <div className="space-y-1 pt-3 font-mono">
                <a
                  href={`tel:${card.phone.replace(/[^\d+]/g, '')}`}
                  className="block text-sm font-bold text-[#181614] hover:text-[#C4251C] hover:underline tabular-nums"
                >
                  {card.phone}
                </a>
                <p className="text-[11px] text-[#4D473F]">{card.hours}</p>
                {card.address && (
                  <p className="text-[10px] text-[#6B645A] leading-snug pt-0.5">{card.address}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="font-mono text-[11px] text-[#5C554B] pt-2">
        Numbers and hours are verified and published by your {settings.barangayName} administrator.
      </p>
    </article>
  );
}

export function AccessibilityView() {
  const { setPage, settings } = useSagip();

  return (
    <article className="paper-sheet px-6 sm:px-12 py-8 sm:py-10 space-y-6">
      <header className="border-b-[1.5px] border-[#181614] pb-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
          {settings.barangayName.toUpperCase()} · ACCESSIBILITY STATEMENT
        </p>
        <h1 className="font-typewriter text-2xl sm:text-3xl text-[#181614] mt-0.5">
          INFO SHEET A-1 · ACCESSIBILITY &amp; USABILITY
        </h1>
      </header>

      <ul className="border-t border-b border-[#7D756A] divide-y divide-[#BDB4A3] font-mono text-xs sm:text-sm text-[#181614]">
        {[
          'All reporter flows support full keyboard navigation and visible focus rings.',
          'Press Escape (ESC) on any public page to trigger Quick Exit immediately.',
          'High-contrast carbon ink on off-white paper meets WCAG AA readability standards.',
          'Urgency and status labels never rely on color alone — every stamp includes text.',
          'Responsive layouts work down to 360px mobile viewports with a thumb-reachable Quick Exit bar.',
        ].map((line, i) => (
          <li key={line} className="py-3.5 flex items-start gap-3">
            <span className="font-bold text-[#5C554B]">0{i + 1}.</span>
            <span>{line}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => setPage('home')}
        className="font-mono text-xs underline underline-offset-4 text-[#181614] cursor-pointer"
      >
        ← Back to Form S-1
      </button>
    </article>
  );
}
