import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { AbuseTypeName, CaseStatus, UrgencyLevel } from '../types/sagip';
import { AnonymizedStatsPanel } from './AnonymizedStatsPanel';
import { SupportContactsView } from './SupportContactsView';
import {
  CircularStamp,
  PaperCheckboxBox,
  PaperClipGraphic,
  UrgencyStamp,
} from './PaperUi';

type RegistryFilter =
  | 'all'
  | 'mine'
  | 'unassigned'
  | 'idle'
  | 'closed'
  | 'stats'
  | 'contacts';

type CaseFolderTab = 'triage' | 'bpo' | 'referral' | 'close';

export function DeskOfficerWorkspace() {
  const {
    currentUser,
    settings,
    staffUsers,
    cases,
    reports,
    consents,
    notes,
    statusHistory,
    alerts,
    logoutStaff,
    simulateSessionTimeout,
    recordCaseView,
    updateCaseTriage,
    saveCaseAssessment,
    recordCaseReferral,
    recordCaseBpo,
    updateCaseStatus,
    assignCase,
    addCaseNote,
    flagConflictOfInterest,
  } = useSagip();

  const [filterTab, setFilterTab] = useState<RegistryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [folderTab, setFolderTab] = useState<CaseFolderTab>('triage');

  // Inline note composer on Case File
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Folder Tab 1: Triage & Assessment
  const [triageUrgency, setTriageUrgency] = useState<UrgencyLevel | ''>('');
  const [triageAbuse, setTriageAbuse] = useState<AbuseTypeName[]>([]);
  const [assessOutcome, setAssessOutcome] = useState('For VAWC desk assistance');
  const [assessPathway, setAssessPathway] = useState('RA 9262 related concern');
  const [assessNotes, setAssessNotes] = useState('');
  const [assessConfirm, setAssessConfirm] = useState(false);

  // Folder Tab 2: Record BPO
  const [bpoRef, setBpoRef] = useState('');
  const [bpoIssuer, setBpoIssuer] = useState('Punong Barangay');
  const [bpoDate, setBpoDate] = useState(new Date().toISOString().slice(0, 10));
  const [bpoUntil, setBpoUntil] = useState('');
  const [bpoNotes, setBpoNotes] = useState('');
  const [bpoConfirm, setBpoConfirm] = useState(false);

  // Folder Tab 3: Record Referral
  const [refOffice, setRefOffice] = useState('Social Welfare Office (C/MSWDO)');
  const [refDate, setRefDate] = useState(new Date().toISOString().slice(0, 10));
  const [refPurpose, setRefPurpose] = useState('Psychosocial & shelter coordination');
  const [refNumber, setRefNumber] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [refConfirm, setRefConfirm] = useState(false);

  // Folder Tab 4: Close / Reopen
  const [closeReasonType, setCloseReasonType] = useState('Assistance completed');
  const [closeExplanation, setCloseExplanation] = useState('');
  const [closeConfirm, setCloseConfirm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenOfficerId, setReopenOfficerId] = useState('');

  if (!currentUser) return null;

  const visibleCases = cases.filter(
    (c) => !c.conflictFlaggedByIds.includes(currentUser.userId)
  );
  const activeOfficers = staffUsers.filter(
    (u) => u.role === 'DeskOfficer' && u.status === 'Active'
  );

  const alertCaseIds = new Set(alerts.map((a) => a.caseId));
  const openCases = visibleCases.filter((c) => c.status !== 'Closed');
  const underAssessmentCount = openCases.filter(
    (c) => c.status === 'Under Assessment'
  ).length;
  const bpoIssuedCount = visibleCases.filter((c) => c.status === 'BPO Issued').length;
  const unassignedCount = openCases.filter((c) => !c.assignedOfficerId).length;
  const idleOverThresholdCount = openCases.filter((c) => alertCaseIds.has(c.caseId)).length;

  const formatIdleHours = (iso: string) => {
    const hrs = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 3600000));
    if (hrs < 1) {
      const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
      return `${mins}m`;
    }
    if (hrs < 48) return `${hrs}h`;
    return `${Math.floor(hrs / 24)}d`;
  };

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', { month: 'short', day: '2-digit' });

  const openCaseFile = (caseId: string) => {
    const c = visibleCases.find((item) => item.caseId === caseId);
    if (!c) return;
    const rep = reports.find((r) => r.reportId === c.reportId);
    recordCaseView(caseId);
    setSelectedCaseId(caseId);
    setFolderTab('triage');
    setShowNoteComposer(false);
    setNoteInput('');
    setFeedback(null);

    // Hydrate folder tab fields from case record
    setTriageUrgency(c.urgency || '');
    setTriageAbuse(c.abuseTypes);
    setAssessOutcome(c.assessmentOutcome || 'For VAWC desk assistance');
    setAssessPathway(
      c.eligibilityPathway ||
        (rep?.isRA9262Pathway
          ? 'RA 9262 related concern'
          : 'Outside RA 9262 — guide & refer')
    );
    setAssessNotes(c.assessmentNotes || '');
    setAssessConfirm(false);

    setBpoRef(c.bpoReference || '');
    setBpoIssuer(c.bpoIssuedBy || 'Punong Barangay');
    setBpoDate(c.bpoDateIssued || new Date().toISOString().slice(0, 10));
    setBpoUntil(c.bpoEffectiveUntil || '');
    setBpoNotes(c.bpoNotes || '');
    setBpoConfirm(false);

    setRefOffice(c.referralOffice || 'Social Welfare Office (C/MSWDO)');
    setRefDate(c.referralDate || new Date().toISOString().slice(0, 10));
    setRefPurpose(c.referralPurpose || 'Psychosocial & shelter coordination');
    setRefNumber(c.referralReference || '');
    setRefNotes(c.referralNotes || '');
    setRefConfirm(false);

    setCloseReasonType('Assistance completed');
    setCloseExplanation('');
    setCloseConfirm(false);
    setReopenReason('');
    setReopenOfficerId(c.assignedOfficerId || currentUser.userId);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedCase = selectedCaseId
    ? visibleCases.find((c) => c.caseId === selectedCaseId) || null
    : null;
  const selectedReport = selectedCase
    ? reports.find((r) => r.reportId === selectedCase.reportId) || null
    : null;

  const filteredQueue = visibleCases.filter((c) => {
    if (filterTab === 'all' && c.status === 'Closed') return false;
    if (filterTab === 'mine' && (c.assignedOfficerId !== currentUser.userId || c.status === 'Closed'))
      return false;
    if (filterTab === 'unassigned' && (c.assignedOfficerId || c.status === 'Closed')) return false;
    if (filterTab === 'idle' && (!alertCaseIds.has(c.caseId) || c.status === 'Closed'))
      return false;
    if (filterTab === 'closed' && c.status !== 'Closed') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const rep = reports.find((r) => r.reportId === c.reportId);
      return (
        c.caseNumber.toLowerCase().includes(q) ||
        (rep?.referenceCode.toLowerCase().includes(q) ?? false) ||
        c.status.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });

  // =========================================================================
  // CASE FILE VIEW (Page 15)
  // =========================================================================
  const renderCaseFile = () => {
    if (!selectedCase || !selectedReport) return null;

    const contactConsent = consents.find(
      (cn) => cn.reportId === selectedReport.reportId && cn.consentType === 'Contact'
    );
    const victimConsent = consents.find(
      (cn) => cn.reportId === selectedReport.reportId && cn.consentType === 'VictimContact'
    );
    const isConsentWithdrawn = Boolean(contactConsent?.withdrawnAt);
    const caseNotes = notes.filter((n) => n.caseId === selectedCase.caseId);
    const history = statusHistory.filter((h) => h.caseId === selectedCase.caseId);
    const canReferOrBpo = ['Under Assessment', 'Referred', 'BPO Issued'].includes(
      selectedCase.status
    );

    // Combined chronological timeline (newest first)
    const timeline = [
      ...caseNotes.map((n) => ({
        id: n.noteId,
        date: n.createdAt,
        actor: n.authorName,
        text: n.noteText,
        kind: 'note' as const,
      })),
      ...history.map((h) => ({
        id: h.historyId,
        date: h.changedAt,
        actor: h.changedByName || 'System',
        text: `${h.fromStatus ? `${h.fromStatus} → ` : ''}${h.toStatus}${h.reason ? ` — ${h.reason}` : ''}`,
        kind: 'status' as const,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return (
      <article className="paper-sheet relative px-6 sm:px-10 py-8 space-y-6">
        {/* Top-Right Circular Confidential Stamp */}
        <CircularStamp
          topLine="RA 10173"
          mainLine="CONFIDENTIAL"
          subLines={['VAWC DESK', 'ONLY']}
          className="hidden sm:flex absolute right-8 top-5"
        />

        {/* Case File Header */}
        <header className="pb-4 border-b-[1.5px] border-[#181614] pr-0 sm:pr-32 space-y-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCaseId(null);
              setFeedback(null);
            }}
            className="font-mono text-xs text-[#4D473F] underline underline-offset-4 hover:text-[#181614] cursor-pointer"
          >
            ← Back to logbook
          </button>

          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="font-typewriter text-2xl sm:text-[30px] text-[#181614] tabular-nums">
              CASE FILE · {selectedCase.caseNumber}
            </h1>
            <p className="font-mono text-xs text-[#5C554B] tabular-nums">
              Ref. <strong className="text-[#181614]">{selectedReport.referenceCode}</strong> ·{' '}
              {selectedReport.isRA9262Pathway ? 'RA 9262 pathway' : 'Non-RA 9262'}
            </p>
          </div>
        </header>

        {/* Control Strip: STATUS | OFFICER | FLAG CONFLICT */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#BDB4A3]">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <label
                htmlFor="cf-status"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
              >
                STATUS
              </label>
              <select
                id="cf-status"
                value={selectedCase.status}
                onChange={(e) => {
                  const targetStatus = e.target.value as CaseStatus;
                  if (targetStatus === 'Closed') {
                    setFolderTab('close');
                    setFeedback({
                      type: 'err',
                      text: 'Use the Close folder tab on the right to record a required closure reason.',
                    });
                    return;
                  }
                  if (selectedCase.status === 'Closed' && targetStatus === 'Under Assessment') {
                    setFolderTab('close');
                    setFeedback({
                      type: 'err',
                      text: 'Use the Reopen folder tab on the right to provide a reopen reason.',
                    });
                    return;
                  }
                  const res = updateCaseStatus(selectedCase.caseId, targetStatus);
                  setFeedback(
                    res.ok
                      ? { type: 'ok', text: `Case status updated to ${targetStatus} and audit logged.` }
                      : { type: 'err', text: res.error || 'Could not update status.' }
                  );
                }}
                className="border-[1.5px] border-[#181614] bg-[#FBF9F2] px-3 py-1.5 font-mono text-xs font-bold text-[#181614] min-w-[180px]"
              >
                {(
                  ['Received', 'Under Assessment', 'Referred', 'BPO Issued', 'Closed'] as CaseStatus[]
                ).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="cf-officer"
                className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
              >
                OFFICER
              </label>
              <select
                id="cf-officer"
                value={selectedCase.assignedOfficerId || ''}
                onChange={(e) => {
                  const res = assignCase(selectedCase.caseId, e.target.value || undefined);
                  if (res.ok) {
                    setFeedback({ type: 'ok', text: 'Assigned officer updated and audit logged.' });
                  }
                }}
                className="border-[1.5px] border-[#181614] bg-[#FBF9F2] px-3 py-1.5 font-mono text-xs font-bold text-[#181614] min-w-[180px]"
              >
                <option value="">Unassigned</option>
                {activeOfficers.map((off) => (
                  <option key={off.userId} value={off.userId}>
                    {off.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="pb-1">
              <UrgencyStamp urgency={selectedCase.urgency} />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const res = flagConflictOfInterest(selectedCase.caseId);
              if (res.ok) setSelectedCaseId(null);
            }}
            className="px-3.5 py-2 border-[1.5px] border-[#C4251C] bg-[#FBF9F2] hover:bg-[#F9E4E1] text-[#C4251C] font-mono text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
          >
            FLAG CONFLICT
          </button>
        </div>

        {feedback && (
          <div
            role="alert"
            className={`px-4 py-3 font-mono text-xs ${
              feedback.type === 'ok'
                ? 'bg-[#F4EFE1] border-[1.5px] border-[#181614] text-[#181614]'
                : 'bg-[#F9E4E1] border border-dashed border-[#C4251C] text-[#C4251C] font-bold'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Main 2-Column Case Spread (7 / 5) matching Page 15 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT 7 COLS: Attached Form S-2 + Contact/Consent + Notes & History */}
          <div className="lg:col-span-7 space-y-6">
            {/* Paperclipped Attached Form S-2 Sheet */}
            <section className="relative bg-white border border-[#181614] p-5 sm:p-6 pt-7 shadow-[2px_3px_0_rgba(24,22,20,0.09)] space-y-4">
              <PaperClipGraphic className="absolute -top-5 left-5" />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]">
                  ATTACHED · FORM S-2 AS SUBMITTED
                </p>
                <span className="font-mono text-[11px] text-[#5C554B] tabular-nums">
                  {new Date(selectedReport.submittedAt).toLocaleString()}
                </span>
              </div>

              <p className="font-mono text-xs sm:text-[13px] text-[#181614] leading-relaxed whitespace-pre-wrap">
                {selectedReport.incidentDescription}
              </p>

              <dl className="pt-3 border-t border-dashed border-[#7D756A] grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-[11px]">
                <div>
                  <dt className="text-[9px] uppercase tracking-wider text-[#5C554B]">WHEN</dt>
                  <dd className="font-bold text-[#181614] mt-0.5 tabular-nums">
                    {selectedReport.incidentDate || 'Not stated'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-wider text-[#5C554B]">WHERE</dt>
                  <dd className="font-bold text-[#181614] mt-0.5">
                    {selectedReport.incidentLocation || 'Not stated'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-wider text-[#5C554B]">CHILDREN</dt>
                  <dd className="font-bold text-[#181614] mt-0.5">
                    {selectedReport.childrenInvolved || 'Skipped'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[9px] uppercase tracking-wider text-[#5C554B]">SUBJECT</dt>
                  <dd className="font-bold text-[#181614] mt-0.5">
                    {selectedReport.victimType}
                    {selectedReport.offenderRelationship
                      ? ` · ${selectedReport.offenderRelationship}`
                      : ''}
                  </dd>
                </div>
              </dl>

              {selectedReport.attachedLogEntries && selectedReport.attachedLogEntries.length > 0 && (
                <div className="pt-3 border-t border-dashed border-[#7D756A] space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1E4D9B]">
                    ATTACHED NOTEBOOK N-1 ENTRIES (WITH CONSENT)
                  </p>
                  {selectedReport.attachedLogEntries.map((le) => (
                    <div
                      key={le.entryId}
                      className="bg-[#FBF9F2] border border-[#BDB4A3] p-3 font-mono text-xs space-y-0.5"
                    >
                      <p className="font-bold text-[#181614] tabular-nums">
                        {le.entryDate}
                        {le.place ? ` · ${le.place}` : ''}
                      </p>
                      <p className="font-hand text-lg text-[#1E4D9B] leading-snug">
                        {le.description}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Reporter / Safe Window / Consent Strip */}
            <section className="border-[1.5px] border-[#181614] bg-[#FBF9F2] p-4">
              {selectedReport.reportType === 'Anonymous' ? (
                <div className="font-mono text-xs space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]">
                    REPORTER · ANONYMOUS REPORT
                  </p>
                  <p className="text-[#4D473F] leading-relaxed">
                    No name or contact information was collected. Direct follow-up and Barangay Protection Orders are unavailable for anonymous reports.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono text-xs">
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-[#5C554B]">REPORTER</p>
                      <p className="font-bold text-[#181614] mt-0.5">
                        {selectedReport.reporterName}
                      </p>
                      <p className="text-[11px] text-[#4D473F] break-all">
                        {selectedReport.contactType}: {selectedReport.contactValue}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-[#5C554B]">
                        SAFE WINDOW
                      </p>
                      <p className="font-bold text-[#181614] mt-0.5 leading-snug">
                        {selectedReport.safeContactTime || 'Not specified'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-[#5C554B]">CONSENT</p>
                      {isConsentWithdrawn ? (
                        <p className="font-bold text-[#C4251C] mt-0.5">
                          ✕ Withdrawn ({formatShortDate(contactConsent!.withdrawnAt!)})
                        </p>
                      ) : (
                        <p className="font-bold text-[#1F6B3A] mt-0.5">✓ Active</p>
                      )}
                      <p className="text-[10px] text-[#5C554B]">
                        {selectedReport.isThirdParty
                          ? `3rd party (${selectedReport.relationshipToVictim || 'concerned'})`
                          : 'Self-report'}
                      </p>
                    </div>
                  </div>

                  {isConsentWithdrawn && (
                    <p className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-2.5 font-mono text-[11px] font-bold text-[#C4251C]">
                      Contact consent withdrawn under RA 10173. Do not contact this reporter.
                    </p>
                  )}

                  {victimConsent?.granted && !victimConsent.withdrawnAt && (
                    <div className="pt-2.5 border-t border-dashed border-[#BDB4A3] font-mono text-[11px] text-[#181614]">
                      <span className="font-bold uppercase text-[#5C554B]">
                        VICTIM CONTACT (SEPARATE CONSENT):{' '}
                      </span>
                      {selectedReport.victimName} · {selectedReport.victimContactType}:{' '}
                      {selectedReport.victimContactValue} ({selectedReport.victimSafeContactTime})
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Recorded Outcomes Summary (Assessment / Referral / BPO) */}
            {(selectedCase.assessmentOutcome ||
              selectedCase.referralOffice ||
              selectedCase.bpoReference) && (
              <section className="border border-[#BDB4A3] bg-[#F4EFE1]/70 p-4 space-y-2.5 font-mono text-xs">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]">
                  RECORDED DESK ENTRIES
                </p>
                {selectedCase.assessmentOutcome && (
                  <p>
                    <strong>Assessment:</strong> {selectedCase.assessmentOutcome}
                    {selectedCase.eligibilityPathway ? ` (${selectedCase.eligibilityPathway})` : ''}
                  </p>
                )}
                {selectedCase.referralOffice && (
                  <p>
                    <strong>Referral:</strong> {selectedCase.referralOffice} ·{' '}
                    {selectedCase.referralDate} · {selectedCase.referralPurpose}
                    {selectedCase.referralReference ? ` [Ref: ${selectedCase.referralReference}]` : ''}
                  </p>
                )}
                {selectedCase.bpoReference && (
                  <p className="text-[#181614]">
                    <strong>BPO Recorded:</strong>{' '}
                    <span className="font-bold underline">{selectedCase.bpoReference}</span> by{' '}
                    {selectedCase.bpoIssuedBy} ({selectedCase.bpoDateIssued}
                    {selectedCase.bpoEffectiveUntil
                      ? ` – ${selectedCase.bpoEffectiveUntil}`
                      : ''}
                    )
                  </p>
                )}
              </section>
            )}

            {/* Case Notes & History Ruled List + Blue Handwritten "+ add a note..." */}
            <section className="space-y-3">
              <div className="flex items-center justify-between border-b-[1.5px] border-[#181614] pb-1.5">
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#181614]">
                  CASE NOTES &amp; HISTORY
                </h2>
                <span className="font-mono text-[10px] text-[#5C554B] tabular-nums">
                  {timeline.length} entries
                </span>
              </div>

              <div className="divide-y divide-[#D6CEBC] font-mono text-xs">
                {timeline.map((entry) => (
                  <div key={entry.id} className="py-2.5 grid grid-cols-12 gap-3 items-baseline">
                    <span className="col-span-3 text-[11px] text-[#5C554B] tabular-nums">
                      {formatShortDate(entry.date)} · {entry.actor.split(' ')[0]}
                    </span>
                    <span
                      className={`col-span-9 leading-relaxed ${
                        entry.kind === 'note' ? 'text-[#181614]' : 'text-[#4D473F] italic'
                      }`}
                    >
                      {entry.text}
                    </span>
                  </div>
                ))}
              </div>

              {!showNoteComposer ? (
                <button
                  type="button"
                  onClick={() => setShowNoteComposer(true)}
                  className="font-hand text-2xl text-[#1E4D9B] hover:underline cursor-pointer"
                >
                  + add a note...
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!noteInput.trim()) return;
                    const res = addCaseNote(selectedCase.caseId, noteInput);
                    if (res.ok) {
                      setNoteInput('');
                      setShowNoteComposer(false);
                      setFeedback({ type: 'ok', text: 'Case note appended and audit logged.' });
                    }
                  }}
                  className="border border-dashed border-[#1E4D9B] bg-[#FBF9F2] p-3.5 space-y-2.5"
                >
                  <textarea
                    rows={3}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Write factual case observation or follow-up note..."
                    className="w-full ruled-notebook border border-[#BDB4A3] pl-9 pr-3 py-1 font-hand text-xl text-[#1E4D9B] placeholder:font-mono placeholder:text-xs focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                    >
                      SAVE NOTE
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNoteComposer(false)}
                      className="px-3 py-1.5 font-mono text-[11px] underline text-[#5C554B] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>

          {/* RIGHT 5 COLS: Manila Folder Tabs (Triage / BPO / Referral / Close or Reopen) */}
          <aside className="lg:col-span-5">
            {/* Folder Tab Strip sitting flush on the bordered box */}
            <div className="flex items-end gap-1 pl-0.5" role="tablist" aria-label="Case actions">
              {[
                { id: 'triage' as CaseFolderTab, label: 'Triage' },
                { id: 'bpo' as CaseFolderTab, label: 'BPO' },
                { id: 'referral' as CaseFolderTab, label: 'Referral' },
                {
                  id: 'close' as CaseFolderTab,
                  label: selectedCase.status === 'Closed' ? 'Reopen' : 'Close',
                },
              ].map((t) => {
                const active = folderTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setFolderTab(t.id);
                      setFeedback(null);
                    }}
                    className={`px-3.5 py-2 border-[1.5px] border-[#181614] font-mono text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#FBF9F2] border-b-[#FBF9F2] font-bold text-[#181614] -mb-[1.5px] relative z-10'
                        : 'bg-[#DFCCA3] hover:bg-[#E7D7B4] border-b-[#181614] text-[#3B352D]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Folder Panel Surface */}
            <div className="border-[1.5px] border-[#181614] bg-[#FBF9F2] p-5 space-y-5 relative z-0">
              {/* TAB 1: TRIAGE & ASSESSMENT */}
              {folderTab === 'triage' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!triageUrgency) {
                      setFeedback({ type: 'err', text: 'Select an urgency level manually.' });
                      return;
                    }
                    if (assessConfirm) {
                      const res = saveCaseAssessment(selectedCase.caseId, {
                        outcome: assessOutcome,
                        pathway: assessPathway,
                        urgency: triageUrgency,
                        abuseTypes: triageAbuse,
                        notes: assessNotes,
                      });
                      setFeedback(
                        res.ok
                          ? {
                              type: 'ok',
                              text: 'Triage & full assessment saved. Case moved to Under Assessment.',
                            }
                          : { type: 'err', text: res.error || 'Could not save assessment.' }
                      );
                    } else {
                      const res = updateCaseTriage(
                        selectedCase.caseId,
                        triageUrgency,
                        triageAbuse
                      );
                      setFeedback(
                        res.ok
                          ? {
                              type: 'ok',
                              text: 'Manual triage urgency & abuse types saved to audit log.',
                            }
                          : { type: 'err', text: res.error || 'Could not save triage.' }
                      );
                    }
                  }}
                  className="space-y-4 font-mono text-xs"
                >
                  <div>
                    <h2 className="font-typewriter text-xl text-[#181614]">
                      Triage &amp; assessment
                    </h2>
                    <p className="text-[11px] text-[#5C554B] mt-0.5">
                      Always a human officer decision. SAGIP never triages automatically.
                    </p>
                  </div>

                  {/* Urgency 3 boxed buttons */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]">
                      URGENCY
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(['Low', 'Medium', 'High'] as UrgencyLevel[]).map((u) => {
                        const selected = triageUrgency === u;
                        const activeStyle =
                          u === 'High'
                            ? 'border-[#C4251C] bg-[#F9E4E1] text-[#C4251C] font-bold'
                            : u === 'Medium'
                              ? 'border-[#A15C07] bg-[#FBF1DC] text-[#A15C07] font-bold'
                              : 'border-[#181614] bg-[#181614] text-[#FBF9F2] font-bold';
                        return (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setTriageUrgency(u)}
                            className={`py-2 border-[1.5px] text-xs cursor-pointer transition-colors ${
                              selected
                                ? activeStyle
                                : 'border-[#BDB4A3] bg-white text-[#4D473F] hover:border-[#181614]'
                            }`}
                          >
                            {u}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Abuse Types with PaperCheckboxBox */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]">
                      ABUSE TYPES
                    </p>
                    <div className="border-t border-b border-[#BDB4A3] divide-y divide-[#D6CEBC]">
                      {(['Physical', 'Sexual', 'Psychological', 'Economic'] as AbuseTypeName[]).map(
                        (ab) => {
                          const checked = triageAbuse.includes(ab);
                          return (
                            <button
                              key={ab}
                              type="button"
                              onClick={() =>
                                setTriageAbuse((prev) =>
                                  checked ? prev.filter((x) => x !== ab) : [...prev, ab]
                                )
                              }
                              className="w-full py-2 flex items-center gap-3 text-left hover:bg-[#F4EFE1]/60 cursor-pointer"
                            >
                              <PaperCheckboxBox checked={checked} />
                              <span className="font-bold text-[#181614]">{ab}</span>
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5C554B] mb-1">
                        ASSESSMENT OUTCOME
                      </label>
                      <select
                        value={assessOutcome}
                        onChange={(e) => setAssessOutcome(e.target.value)}
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs text-[#181614]"
                      >
                        <option value="For VAWC desk assistance">For VAWC desk assistance</option>
                        <option value="For emergency shelter coordination">
                          For emergency shelter coordination
                        </option>
                        <option value="For non-RA 9262 referral">For non-RA 9262 referral</option>
                        <option value="Monitor & follow up">Monitor &amp; follow up</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5C554B] mb-1">
                        PATHWAY
                      </label>
                      <select
                        value={assessPathway}
                        onChange={(e) => setAssessPathway(e.target.value)}
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs text-[#181614]"
                      >
                        <option value="RA 9262 related concern">RA 9262 related concern</option>
                        <option value="Requires further verification">
                          Requires further verification
                        </option>
                        <option value="Outside RA 9262 — guide & refer">
                          Outside RA 9262 — guide &amp; refer
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-[#5C554B] mb-1">
                        FINDINGS &amp; ACTION PLAN
                      </label>
                      <input
                        type="text"
                        value={assessNotes}
                        onChange={(e) => setAssessNotes(e.target.value)}
                        placeholder="Brief intake findings and next step..."
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs text-[#181614] placeholder:text-[#989286] focus:outline-none focus:border-[#1E4D9B]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAssessConfirm((v) => !v)}
                    className="w-full border border-dashed border-[#7D756A] bg-[#F4EFE1]/70 p-3 flex items-start gap-3 text-left cursor-pointer"
                  >
                    <PaperCheckboxBox checked={assessConfirm} />
                    <span className="text-[11px] text-[#181614] leading-snug">
                      I reviewed contact consent &amp; safe windows — record full assessment and move status to Under Assessment.
                    </span>
                  </button>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    {assessConfirm ? 'SAVE FULL ASSESSMENT' : 'SAVE TRIAGE'}
                  </button>
                </form>
              )}

              {/* TAB 2: RECORD BPO ALREADY ISSUED */}
              {folderTab === 'bpo' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!canReferOrBpo) {
                      setFeedback({
                        type: 'err',
                        text: 'Assess the case first (Under Assessment) before recording a BPO.',
                      });
                      return;
                    }
                    if (!bpoRef.trim()) {
                      setFeedback({ type: 'err', text: 'Enter the signed BPO reference number.' });
                      return;
                    }
                    if (!bpoConfirm) {
                      setFeedback({
                        type: 'err',
                        text: 'Confirm that you verified the issuing official and order details.',
                      });
                      return;
                    }
                    const res = recordCaseBpo(selectedCase.caseId, {
                      bpoReference: bpoRef,
                      issuedBy: bpoIssuer,
                      dateIssued: bpoDate,
                      effectiveUntil: bpoUntil || undefined,
                      notes: bpoNotes,
                    });
                    setFeedback(
                      res.ok
                        ? {
                            type: 'ok',
                            text: `BPO (${bpoRef.trim()}) recorded. Status updated to BPO Issued.`,
                          }
                        : { type: 'err', text: res.error || 'Could not record BPO.' }
                    );
                  }}
                  className="space-y-4 font-mono text-xs"
                >
                  <h2 className="font-typewriter text-xl text-[#181614]">
                    Record BPO issuance
                  </h2>

                  <div className="bg-[#F4EFE1] border border-dashed border-[#181614] p-3 text-[11px] leading-relaxed">
                    <strong>The website does not issue a BPO.</strong> Record only a Barangay Protection Order formally signed by the Punong Barangay or Acting Kagawad.
                  </div>

                  {!canReferOrBpo && (
                    <p className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-3 text-[11px] font-bold text-[#C4251C]">
                      Complete initial assessment in the Triage tab first before recording a BPO.
                    </p>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        BPO REFERENCE / NUMBER *
                      </label>
                      <input
                        type="text"
                        required
                        value={bpoRef}
                        onChange={(e) => setBpoRef(e.target.value)}
                        placeholder="e.g. BPO 2026-018"
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        ISSUED BY *
                      </label>
                      <select
                        value={bpoIssuer}
                        onChange={(e) => setBpoIssuer(e.target.value)}
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs"
                      >
                        <option value="Punong Barangay">Punong Barangay</option>
                        <option value="Acting Barangay Kagawad">Acting Barangay Kagawad</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          DATE ISSUED *
                        </label>
                        <input
                          type="date"
                          required
                          value={bpoDate}
                          onChange={(e) => setBpoDate(e.target.value)}
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          EFFECTIVE UNTIL
                        </label>
                        <input
                          type="date"
                          value={bpoUntil}
                          onChange={(e) => setBpoUntil(e.target.value)}
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        RECORDING NOTES
                      </label>
                      <input
                        type="text"
                        value={bpoNotes}
                        onChange={(e) => setBpoNotes(e.target.value)}
                        placeholder="Service date, PNP coordination, physical logbook page..."
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBpoConfirm((v) => !v)}
                    className="w-full border border-dashed border-[#7D756A] bg-[#F4EFE1]/70 p-3 flex items-start gap-3 text-left cursor-pointer"
                  >
                    <PaperCheckboxBox checked={bpoConfirm} />
                    <span className="text-[11px] leading-snug">
                      I verified the issuing official and signed protection order details.
                    </span>
                  </button>

                  <button
                    type="submit"
                    disabled={!canReferOrBpo}
                    className={`w-full py-2.5 font-bold uppercase tracking-wider ${
                      canReferOrBpo
                        ? 'bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] cursor-pointer'
                        : 'bg-[#D6CEBC] text-[#6B645A] cursor-not-allowed'
                    }`}
                  >
                    RECORD BPO ISSUANCE
                  </button>
                </form>
              )}

              {/* TAB 3: RECORD OUTSIDE REFERRAL */}
              {folderTab === 'referral' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!canReferOrBpo) {
                      setFeedback({
                        type: 'err',
                        text: 'Assess the case first before recording an outside referral.',
                      });
                      return;
                    }
                    if (!refConfirm) {
                      setFeedback({
                        type: 'err',
                        text: 'Confirm that you understand SAGIP records referrals without transmitting data.',
                      });
                      return;
                    }
                    const res = recordCaseReferral(selectedCase.caseId, {
                      outsideOffice: refOffice,
                      referralDate: refDate,
                      purpose: refPurpose,
                      referenceOrOfficer: refNumber,
                      notes: refNotes,
                    });
                    setFeedback(
                      res.ok
                        ? {
                            type: 'ok',
                            text: `Outside referral to ${refOffice} recorded. Status updated to Referred.`,
                          }
                        : { type: 'err', text: res.error || 'Could not record referral.' }
                    );
                  }}
                  className="space-y-4 font-mono text-xs"
                >
                  <h2 className="font-typewriter text-xl text-[#181614]">
                    Record outside referral
                  </h2>

                  <div className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-3 text-[11px] text-[#7D1A14] leading-relaxed">
                    <strong className="text-[#C4251C]">Recording only — no case data is sent.</strong>{' '}
                    Complete external endorsement directly by phone, in person, or official paper slip.
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        OUTSIDE OFFICE *
                      </label>
                      <select
                        value={refOffice}
                        onChange={(e) => setRefOffice(e.target.value)}
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs"
                      >
                        <option value="Social Welfare Office (C/MSWDO)">
                          Social Welfare Office (C/MSWDO)
                        </option>
                        <option value="PNP Women and Children Protection Desk">
                          PNP Women and Children Protection Desk
                        </option>
                        <option value="Rural Health Unit">Rural Health Unit</option>
                        <option value="Public Attorney's Office / Legal Aid">
                          Public Attorney&apos;s Office / Legal Aid
                        </option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          DATE *
                        </label>
                        <input
                          type="date"
                          required
                          value={refDate}
                          onChange={(e) => setRefDate(e.target.value)}
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          REF / OFFICER
                        </label>
                        <input
                          type="text"
                          value={refNumber}
                          onChange={(e) => setRefNumber(e.target.value)}
                          placeholder="optional"
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        PURPOSE *
                      </label>
                      <input
                        type="text"
                        required
                        value={refPurpose}
                        onChange={(e) => setRefPurpose(e.target.value)}
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        INTERNAL NOTE
                      </label>
                      <input
                        type="text"
                        value={refNotes}
                        onChange={(e) => setRefNotes(e.target.value)}
                        placeholder="How endorsement was handed over..."
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRefConfirm((v) => !v)}
                    className="w-full border border-dashed border-[#7D756A] bg-[#F4EFE1]/70 p-3 flex items-start gap-3 text-left cursor-pointer"
                  >
                    <PaperCheckboxBox checked={refConfirm} />
                    <span className="text-[11px] leading-snug">
                      I understand this records a referral only and transmits nothing externally.
                    </span>
                  </button>

                  <button
                    type="submit"
                    disabled={!canReferOrBpo}
                    className={`w-full py-2.5 font-bold uppercase tracking-wider ${
                      canReferOrBpo
                        ? 'bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] cursor-pointer'
                        : 'bg-[#D6CEBC] text-[#6B645A] cursor-not-allowed'
                    }`}
                  >
                    RECORD REFERRAL
                  </button>
                </form>
              )}

              {/* TAB 4: CLOSE OR REOPEN CASE */}
              {folderTab === 'close' && selectedCase.status !== 'Closed' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (selectedCase.status === 'Received') {
                      setFeedback({
                        type: 'err',
                        text: 'Move the case to Under Assessment before closing it.',
                      });
                      return;
                    }
                    if (!closeConfirm) {
                      setFeedback({
                        type: 'err',
                        text: 'Confirm that you reviewed outstanding actions and contact rules.',
                      });
                      return;
                    }
                    const fullReason = closeExplanation.trim()
                      ? `${closeReasonType}: ${closeExplanation.trim()}`
                      : closeReasonType;
                    const res = updateCaseStatus(selectedCase.caseId, 'Closed', fullReason);
                    setFeedback(
                      res.ok
                        ? { type: 'ok', text: 'Case closed and archived per retention policy.' }
                        : { type: 'err', text: res.error || 'Could not close case.' }
                    );
                  }}
                  className="space-y-4 font-mono text-xs"
                >
                  <h2 className="font-typewriter text-xl text-[#181614]">Close this case</h2>
                  <p className="bg-[#F4EFE1] border border-dashed border-[#7D756A] p-3 text-[11px] leading-relaxed">
                    Closure does not erase the record. Closed cases remain archived for {settings.retentionYears} years and can be reopened later with a recorded reason.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        CLOSURE REASON *
                      </label>
                      <select
                        value={closeReasonType}
                        onChange={(e) => setCloseReasonType(e.target.value)}
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs"
                      >
                        <option value="Assistance completed">Assistance completed</option>
                        <option value="Referred to appropriate office">
                          Referred to appropriate office
                        </option>
                        <option value="Resolved & Safe">Resolved &amp; Safe</option>
                        <option value="Duplicate report">Duplicate report</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                        EXPLANATION
                      </label>
                      <textarea
                        rows={3}
                        value={closeExplanation}
                        onChange={(e) => setCloseExplanation(e.target.value)}
                        placeholder="Factual closure summary for future officers..."
                        className="w-full border border-[#BDB4A3] bg-white p-2.5 text-xs focus:outline-none focus:border-[#181614]"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCloseConfirm((v) => !v)}
                    className="w-full border border-dashed border-[#7D756A] bg-[#F4EFE1]/70 p-3 flex items-start gap-3 text-left cursor-pointer"
                  >
                    <PaperCheckboxBox checked={closeConfirm} />
                    <span className="text-[11px] leading-snug">
                      I reviewed outstanding actions and safe contact restrictions before closing.
                    </span>
                  </button>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#C4251C] hover:bg-[#A11C15] text-white font-bold uppercase tracking-wider cursor-pointer"
                  >
                    CLOSE CASE
                  </button>
                </form>
              )}

              {folderTab === 'close' && selectedCase.status === 'Closed' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!reopenReason.trim()) {
                      setFeedback({ type: 'err', text: 'Provide a factual reason for reopening.' });
                      return;
                    }
                    const res = updateCaseStatus(
                      selectedCase.caseId,
                      'Under Assessment',
                      reopenReason,
                      reopenOfficerId
                    );
                    setFeedback(
                      res.ok
                        ? {
                            type: 'ok',
                            text: 'Case reopened to Under Assessment with prior history preserved.',
                          }
                        : { type: 'err', text: res.error || 'Could not reopen case.' }
                    );
                  }}
                  className="space-y-4 font-mono text-xs"
                >
                  <h2 className="font-typewriter text-xl text-[#181614]">Reopen this case</h2>
                  <div className="bg-[#F4EFE1] border border-dashed border-[#181614] p-3 text-[11px] space-y-1">
                    <p className="font-bold">Previous history stays intact.</p>
                    <p>
                      Previous closure: <strong>{selectedCase.closureReason || 'Not specified'}</strong>
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                      REASON FOR REOPENING *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder="e.g. Follow-up safety incident reported..."
                      className="w-full border border-[#BDB4A3] bg-white p-2.5 text-xs focus:outline-none focus:border-[#181614]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                      ASSIGN TO OFFICER *
                    </label>
                    <select
                      required
                      value={reopenOfficerId}
                      onChange={(e) => setReopenOfficerId(e.target.value)}
                      className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs"
                    >
                      {activeOfficers.map((off) => (
                        <option key={off.userId} value={off.userId}>
                          {off.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    REOPEN TO UNDER ASSESSMENT
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>
      </article>
    );
  };

  // =========================================================================
  // MAIN SHELL + REGISTRY LOGBOOK (Page 14)
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#C9B58C] text-[#181614] py-4 sm:py-7 px-3 sm:px-6">
      <div className="w-full max-w-[1040px] mx-auto">
        {/* Top Manila Folder Bar matching Page 14 */}
        <header className="flex flex-wrap items-end justify-between gap-3 relative z-20">
          <button
            type="button"
            onClick={() => {
              setSelectedCaseId(null);
              setFilterTab('all');
            }}
            className="bg-[#DFCCA3] hover:bg-[#E7D7B4] border border-b-0 border-[#AE9A70] px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-mono text-[#181614] whitespace-nowrap shrink-0 cursor-pointer"
          >
            SAGIP · Desk logbook
          </button>

          <div className="flex flex-wrap items-center gap-4 pb-1.5 font-mono text-xs">
            <span className="text-[#181614]">
              <strong>{currentUser.fullName}</strong> · Desk Officer
            </span>
            <button
              type="button"
              onClick={() => simulateSessionTimeout()}
              className="underline underline-offset-4 text-[#4D473F] hover:text-[#181614] whitespace-nowrap cursor-pointer"
            >
              Test timeout
            </button>
            <button
              type="button"
              onClick={() => logoutStaff('Manual logout')}
              className="px-3.5 py-1.5 bg-[#FBF9F2] hover:bg-[#181614] hover:text-[#FBF9F2] border-[1.5px] border-[#181614] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              SIGN OUT
            </button>
          </div>
        </header>

        {/* Workspace Paper Sheet */}
        {selectedCase ? (
          renderCaseFile()
        ) : (
          <article className="paper-sheet px-6 sm:px-10 py-8 space-y-6">
            {/* Masthead */}
            <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
                  {settings.barangayName.toUpperCase()} · VAWC DESK
                </p>
                <h1 className="font-typewriter text-2xl sm:text-[30px] text-[#181614]">
                  REGISTRY · CASE LOGBOOK
                </h1>
              </div>
              <span className="font-mono text-xs text-[#5C554B] tabular-nums">
                {todayFormatted}
              </span>
            </header>

            {/* 4 Crisp Bordered KPI Boxes matching Page 14 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                { val: openCases.length, label: 'cases on file' },
                { val: underAssessmentCount, label: 'under assessment' },
                { val: bpoIssuedCount, label: 'BPOs issued' },
                { val: unassignedCount, label: 'unassigned' },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="border-[1.5px] border-[#181614] bg-[#FBF9F2] px-4 py-3.5 space-y-1"
                >
                  <p className="font-typewriter text-3xl sm:text-4xl text-[#181614] tabular-nums leading-none">
                    {kpi.val}
                  </p>
                  <p className="font-mono text-[11px] text-[#5C554B]">{kpi.label}</p>
                </div>
              ))}
            </div>

            {/* Filter Strip + Underlined Search */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all' as RegistryFilter, label: 'All cases' },
                  { id: 'mine' as RegistryFilter, label: 'Assigned to me' },
                  { id: 'unassigned' as RegistryFilter, label: 'Unassigned' },
                  {
                    id: 'idle' as RegistryFilter,
                    label: `Idle over ${settings.alertThresholdHours}h (${idleOverThresholdCount})`,
                  },
                  { id: 'closed' as RegistryFilter, label: 'Closed' },
                  { id: 'stats' as RegistryFilter, label: 'Statistics' },
                  { id: 'contacts' as RegistryFilter, label: 'Contacts' },
                ].map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setFilterTab(btn.id)}
                    className={`px-3 py-1.5 border font-mono text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      filterTab === btn.id
                        ? 'bg-[#181614] border-[#181614] text-[#FBF9F2] font-bold'
                        : 'bg-[#FBF9F2] border-[#181614] text-[#181614] hover:bg-[#F4EFE1]'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {filterTab !== 'stats' && filterTab !== 'contacts' && (
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter case no. or ref..."
                  className="border-b border-[#7D756A] focus:border-[#181614] bg-transparent py-1 font-mono text-xs text-[#181614] placeholder:text-[#8E867B] w-full sm:w-48 focus:outline-none"
                />
              )}
            </div>

            {/* Conditional View: Statistics, Directory, or Ruled Ledger Table */}
            {filterTab === 'stats' ? (
              <AnonymizedStatsPanel />
            ) : filterTab === 'contacts' ? (
              <SupportContactsView embedded />
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto border-t-[1.5px] border-b-[1.5px] border-[#181614]">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="border-b border-[#181614] text-[10px] uppercase tracking-[0.12em] text-[#5C554B]">
                      <tr>
                        <th className="py-2.5 pr-3">CASE NO.</th>
                        <th className="py-2.5 px-3">REFERENCE</th>
                        <th className="py-2.5 px-3">RECEIVED</th>
                        <th className="py-2.5 px-3">URGENCY</th>
                        <th className="py-2.5 px-3">STATUS</th>
                        <th className="py-2.5 px-3">OFFICER</th>
                        <th className="py-2.5 pl-3 text-right">IDLE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D6CEBC]">
                      {filteredQueue.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-[#5C554B]">
                            No cases match this view.
                          </td>
                        </tr>
                      ) : (
                        filteredQueue.map((c) => {
                          const rep = reports.find((r) => r.reportId === c.reportId);
                          const officer = staffUsers.find(
                            (u) => u.userId === c.assignedOfficerId
                          );
                          const isIdleAlert = alertCaseIds.has(c.caseId) && c.status !== 'Closed';

                          return (
                            <tr
                              key={c.caseId}
                              onClick={() => openCaseFile(c.caseId)}
                              className={`cursor-pointer transition-colors ${
                                isIdleAlert
                                  ? 'bg-[#F9E4E1] hover:bg-[#F5D4CF]'
                                  : 'hover:bg-[#F4EFE1]'
                              }`}
                            >
                              <td className="py-3 pr-3 font-bold text-[#181614] underline underline-offset-2 tabular-nums whitespace-nowrap">
                                {c.caseNumber}
                              </td>
                              <td className="py-3 px-3 text-[#4D473F] tabular-nums whitespace-nowrap">
                                {rep?.referenceCode || '—'}
                              </td>
                              <td className="py-3 px-3 text-[#4D473F] tabular-nums whitespace-nowrap">
                                {formatShortDate(c.createdAt)}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <UrgencyStamp urgency={c.urgency} />
                              </td>
                              <td className="py-3 px-3 text-[#181614] whitespace-nowrap">
                                {c.status}
                              </td>
                              <td className="py-3 px-3 text-[#4D473F] whitespace-nowrap">
                                {officer ? (
                                  officer.fullName
                                ) : (
                                  <span className="italic text-[#7D756A]">Unassigned</span>
                                )}
                              </td>
                              <td
                                className={`py-3 pl-3 text-right tabular-nums whitespace-nowrap ${
                                  isIdleAlert
                                    ? 'font-bold text-[#C4251C]'
                                    : 'text-[#5C554B]'
                                }`}
                              >
                                {formatIdleHours(c.lastActivityAt)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="font-mono text-[11px] text-[#5C554B]">
                  Rows highlighted in red are idle past the {settings.alertThresholdHours}-hour alert. Click any case number to open its case file.
                </p>
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
