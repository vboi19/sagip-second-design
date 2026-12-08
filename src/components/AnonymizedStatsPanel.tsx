import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { AbuseTypeName, CaseStatus } from '../types/sagip';

interface StatRow {
  label: string;
  count: number;
}

// Hide counts under 3 AND apply complementary suppression so hidden counts cannot be deduced by subtraction
function suppressSmallCells(
  rows: StatRow[]
): { label: string; display: string; suppressed: boolean }[] {
  const underThree = rows.filter((r) => r.count > 0 && r.count < 3);
  const nonZero = rows.filter((r) => r.count > 0);

  let complementaryLabel: string | null = null;
  if (underThree.length === 1 && nonZero.length > 1) {
    const candidates = nonZero
      .filter((r) => r.count >= 3)
      .sort((a, b) => a.count - b.count);
    if (candidates.length > 0) {
      complementaryLabel = candidates[0].label;
    }
  }

  return rows.map((r) => {
    if (r.count > 0 && r.count < 3) {
      return { label: r.label, display: '< 3 (hidden)', suppressed: true };
    }
    if (complementaryLabel && r.label === complementaryLabel) {
      return { label: r.label, display: 'Suppressed', suppressed: true };
    }
    return { label: r.label, display: String(r.count), suppressed: false };
  });
}

export function AnonymizedStatsPanel() {
  const { cases, reports, settings } = useSagip();
  const [period, setPeriod] = useState<'all' | '2026-11' | '2026-10'>('all');

  const filteredCases = cases.filter((c) => {
    if (period === 'all') return true;
    return c.createdAt.startsWith(period);
  });

  const filteredReports = reports.filter((r) =>
    filteredCases.some((c) => c.reportId === r.reportId)
  );

  const reportTypeRows = suppressSmallCells([
    {
      label: 'Anonymous',
      count: filteredReports.filter((r) => r.reportType === 'Anonymous').length,
    },
    {
      label: 'Identified',
      count: filteredReports.filter((r) => r.reportType === 'Identified').length,
    },
  ]);

  const victimTypeRows = suppressSmallCells([
    { label: 'Woman', count: filteredReports.filter((r) => r.victimType === 'Woman').length },
    { label: 'Child', count: filteredReports.filter((r) => r.victimType === 'Child').length },
    { label: 'Other', count: filteredReports.filter((r) => r.victimType === 'Other').length },
  ]);

  const statusRows = suppressSmallCells(
    (['Received', 'Under Assessment', 'Referred', 'BPO Issued', 'Closed'] as CaseStatus[]).map(
      (st) => ({
        label: st,
        count: filteredCases.filter((c) => c.status === st).length,
      })
    )
  );

  const urgencyRows = suppressSmallCells([
    { label: 'High', count: filteredCases.filter((c) => c.urgency === 'High').length },
    { label: 'Medium', count: filteredCases.filter((c) => c.urgency === 'Medium').length },
    { label: 'Low', count: filteredCases.filter((c) => c.urgency === 'Low').length },
    { label: 'Not yet set', count: filteredCases.filter((c) => !c.urgency).length },
  ]);

  const abuseRows = suppressSmallCells(
    (['Physical', 'Sexual', 'Psychological', 'Economic'] as AbuseTypeName[]).map((ab) => ({
      label: ab,
      count: filteredCases.filter((c) => c.abuseTypes.includes(ab)).length,
    }))
  );

  const enforceSuppression = settings.smallCountSuppression ?? true;
  const anySuppressed =
    enforceSuppression &&
    ((filteredCases.length > 0 && filteredCases.length < 3) ||
      [...reportTypeRows, ...victimTypeRows, ...statusRows, ...urgencyRows].some(
        (r) => r.suppressed
      ));

  const handleExportCsv = () => {
    if (anySuppressed) return;
    const lines = ['Category,Metric,Count'];
    const addGroup = (
      category: string,
      items: { label: string; display: string; suppressed: boolean }[]
    ) => {
      for (const row of items) {
        lines.push(`"${category}","${row.label}","${row.display}"`);
      }
    };
    addGroup('Report Type', reportTypeRows);
    addGroup('Victim Type', victimTypeRows);
    addGroup('Status', statusRows);
    addGroup('Urgency', urgencyRows);
    addGroup('Abuse Type', abuseRows);

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sagip-anonymized-stats-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderGroup = (
    title: string,
    items: { label: string; display: string; suppressed: boolean }[]
  ) => (
    <div className="bg-[#FBF9F2] border-[1.5px] border-[#181614] p-4 space-y-2.5">
      <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#181614] border-b border-[#BDB4A3] pb-1.5">
        {title}
      </h3>
      <div className="divide-y divide-[#D6CEBC]">
        {items.map((row) => (
          <div key={row.label} className="py-2 flex items-center justify-between font-mono text-xs">
            <span className="text-[#4D473F]">{row.label}</span>
            <span
              className={`tabular-nums ${
                row.suppressed && enforceSuppression
                  ? 'text-[11px] text-[#C4251C] italic'
                  : 'font-bold text-[#181614]'
              }`}
            >
              {row.display}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b-[1.5px] border-[#181614] pb-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
            PRIVACY-PRESERVING AGGREGATE COUNTS · RA 10173
          </p>
          <h2 className="font-typewriter text-2xl text-[#181614] mt-0.5">
            ANONYMIZED STATISTICS
          </h2>
          <p className="font-mono text-xs text-[#5C554B] mt-1 max-w-2xl">
            No personal data is included. Counts under 3 are hidden, and complementary suppression prevents deriving hidden values by subtraction.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'All periods' },
              { id: '2026-11', label: 'Nov 2026' },
              { id: '2026-10', label: 'Oct 2026' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id as 'all' | '2026-11' | '2026-10')}
                className={`px-3 py-1.5 border font-mono text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  period === opt.id
                    ? 'bg-[#181614] border-[#181614] text-[#FBF9F2] font-bold'
                    : 'bg-[#FBF9F2] border-[#181614] text-[#181614] hover:bg-[#F4EFE1]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={anySuppressed}
            onClick={handleExportCsv}
            className={`px-3.5 py-1.5 border-[1.5px] font-mono text-xs font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
              anySuppressed
                ? 'bg-[#EAE4D3] border-[#9E9586] text-[#6B645A] cursor-not-allowed'
                : 'bg-[#181614] border-[#181614] text-[#FBF9F2] hover:bg-[#322E29] cursor-pointer'
            }`}
          >
            {anySuppressed ? 'EXPORT BLOCKED (SUPPRESSED)' : 'EXPORT .CSV'}
          </button>
        </div>
      </div>

      {anySuppressed && (
        <div
          role="status"
          className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-4 font-mono text-xs text-[#C4251C] space-y-1"
        >
          <p className="font-bold uppercase tracking-wider">HIDDEN FOR PRIVACY · SMALL-CELL GUARD</p>
          <p className="leading-relaxed text-[#7D1A14]">
            One or more cells in this view contain fewer than 3 cases (or require complementary suppression). Hidden cells, period totals, and CSV export are suppressed so individuals cannot be re-identified.
          </p>
        </div>
      )}

      <div className="bg-[#F4EFE1] border-[1.5px] border-[#181614] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs sm:text-sm">
        <span className="font-bold uppercase tracking-wider text-[#181614]">
          Total reports in period
        </span>
        <span className="font-bold text-[#181614] tabular-nums">
          {filteredCases.length > 0 && filteredCases.length < 3 && enforceSuppression
            ? '< 3 (hidden)'
            : anySuppressed
              ? 'Suppressed to protect small cells'
              : filteredCases.length}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {renderGroup('By report type', reportTypeRows)}
        {renderGroup('By victim type', victimTypeRows)}
        {renderGroup('By status', statusRows)}
        {renderGroup('By officer-set urgency', urgencyRows)}
        {renderGroup('By abuse type (multi-label)', abuseRows)}
      </div>

      <div className="border border-dashed border-[#7D756A] bg-[#F4EFE1]/60 p-4 font-mono text-xs text-[#4D473F] space-y-1">
        <p className="font-bold uppercase tracking-wider text-[#181614]">NO INDIRECT DISCLOSURE</p>
        <p>
          Hidden cells have no charts, hover tooltips, CSV export values, or drill-through links to individual cases.
        </p>
      </div>
    </div>
  );
}
