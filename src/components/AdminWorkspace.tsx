import React, { useState } from 'react';
import { useSagip } from '../context/SagipContext';
import { MfaMethod, StaffUser, SupportContact, SystemSettings, UserRole } from '../types/sagip';
import { AnonymizedStatsPanel } from './AnonymizedStatsPanel';
import { PaperCheckboxBox } from './PaperUi';

type AdminTab = 'staff' | 'contacts' | 'settings' | 'audit' | 'stats';

export function AdminWorkspace() {
  const {
    currentUser,
    staffUsers,
    supportContacts,
    settings,
    auditLogs,
    logoutStaff,
    simulateSessionTimeout,
    createStaffAccount,
    revokeStaffInvite,
    toggleStaffActive,
    sendStaffResetLink,
    saveSupportContact,
    updateSystemSettings,
    attemptAdminCaseAccess,
  } = useSagip();

  const [tab, setTab] = useState<AdminTab>('audit');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create Staff Form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('DeskOfficer');
  const [newMfa, setNewMfa] = useState<MfaMethod>('Authenticator');
  const [issuedLink, setIssuedLink] = useState('');

  // Deactivate confirmation / last-admin blocked modal
  const [deactivateTarget, setDeactivateTarget] = useState<StaffUser | null>(null);

  // Settings Form
  const [draftSettings, setDraftSettings] = useState<SystemSettings>(settings);

  // Support Contact Edit / Create
  const [editingContact, setEditingContact] = useState<
    (Omit<SupportContact, 'updatedAt' | 'contactId'> & { contactId?: string }) | null
  >(null);
  const [contactVerified, setContactVerified] = useState(false);

  // Audit 3-field filter matching Page 16 (ACTOR / ACTION / RECORD)
  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [recordFilter, setRecordFilter] = useState('');

  if (!currentUser) return null;

  const activeAdmins = staffUsers.filter(
    (u) => u.role === 'Administrator' && u.status === 'Active'
  );
  const activeOfficers = staffUsers.filter(
    (u) => u.role === 'DeskOfficer' && u.status === 'Active'
  );
  const pendingInvites = staffUsers.filter((u) => u.status === 'Pending');

  const isTargetLastActiveAdmin = Boolean(
    deactivateTarget &&
      deactivateTarget.role === 'Administrator' &&
      deactivateTarget.status === 'Active' &&
      activeAdmins.length <= 1
  );

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setIssuedLink('');
    const res = createStaffAccount(newName, newEmail, newRole, newMfa);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not create account.' });
      return;
    }
    setNewName('');
    setNewEmail('');
    setIssuedLink(res.setupLink || '');
    setFeedback({
      type: 'ok',
      text: 'Account created with Pending status. One-time setup token generated.',
    });
  };

  const startNewContact = () => {
    setContactVerified(false);
    setEditingContact({
      officeNameEn: '',
      officeNameFil: '',
      categoryEn: 'Support Office',
      categoryFil: 'Tanggapan ng Suporta',
      phone: '',
      hoursEn: 'Mon–Fri, 8:00 AM – 5:00 PM',
      hoursFil: 'Lun–Biy, 8:00 AM – 5:00 PM',
      addressEn: '',
      addressFil: '',
      guidanceEn: '',
      guidanceFil: '',
      publicationStatus: 'Draft',
      displayOrder: supportContacts.length + 1,
      isActive: true,
      receivesSagipReports: false,
    });
  };

  const filteredAuditLogs = auditLogs.filter((log) => {
    const actorText = (log.userName || log.actorType || '').toLowerCase();
    const actionText = log.action.toLowerCase();
    const recordText = `${log.recordType} ${log.recordId || ''}`.toLowerCase();
    if (actorFilter.trim() && !actorText.includes(actorFilter.trim().toLowerCase())) return false;
    if (actionFilter.trim() && !actionText.includes(actionFilter.trim().toLowerCase()))
      return false;
    if (recordFilter.trim() && !recordText.includes(recordFilter.trim().toLowerCase()))
      return false;
    return true;
  });

  const formatAuditTime = (iso: string) =>
    new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

  return (
    <div className="min-h-screen bg-[#C9B58C] text-[#181614] py-4 sm:py-7 px-3 sm:px-6">
      <div className="w-full max-w-[1040px] mx-auto">
        {/* Top Manila Folder Bar matching Page 16 */}
        <header className="flex flex-wrap items-end justify-between gap-3 relative z-20">
          <div className="bg-[#DFCCA3] border border-b-0 border-[#AE9A70] px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-mono text-[#181614] whitespace-nowrap shrink-0">
            SAGIP · Admin logbook
          </div>

          <div className="flex flex-wrap items-center gap-4 pb-1.5 font-mono text-xs">
            <span className="text-[#181614]">
              <strong>{currentUser.fullName}</strong> · Administrator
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
              onClick={() => logoutStaff('Admin logout')}
              className="px-3.5 py-1.5 bg-[#FBF9F2] hover:bg-[#181614] hover:text-[#FBF9F2] border-[1.5px] border-[#181614] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              SIGN OUT
            </button>
          </div>
        </header>

        {/* Main Paper Sheet */}
        <article className="paper-sheet px-6 sm:px-10 py-8 space-y-6">
          {/* Masthead */}
          <header className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b-[1.5px] border-[#181614]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C554B]">
                {settings.barangayName.toUpperCase()} · VAWC DESK
              </p>
              <h1 className="font-typewriter text-2xl sm:text-[30px] text-[#181614]">
                ADMIN · SYSTEM LOGBOOK
              </h1>
            </div>
            <span className="font-mono text-xs text-[#5C554B]">
              No access to case narratives or identities
            </span>
          </header>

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

          {/* 5 Manila Folder Tabs sitting flush atop bordered ledger panel (Page 16) */}
          <div>
            <div
              className="flex flex-wrap items-end gap-1.5 pl-0.5"
              role="tablist"
              aria-label="Admin system sections"
            >
              {[
                { id: 'staff' as AdminTab, label: 'Staff' },
                { id: 'contacts' as AdminTab, label: 'Contacts' },
                { id: 'settings' as AdminTab, label: 'Settings' },
                { id: 'audit' as AdminTab, label: 'Audit log' },
                { id: 'stats' as AdminTab, label: 'Statistics' },
              ].map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setTab(t.id);
                      setFeedback(null);
                    }}
                    className={`px-4 py-2 border-[1.5px] border-[#181614] font-mono text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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

            <div className="border-[1.5px] border-[#181614] bg-[#FBF9F2] p-5 sm:p-7 relative z-0">
              {/* =========================================================
                  TAB: AUDIT LOG (Page 16 exact layout)
                 ========================================================= */}
              {tab === 'audit' && (
                <div className="space-y-5">
                  {/* 3-Column Underlined Filters + Red Guard Test Button */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                    <div className="sm:col-span-3 space-y-1">
                      <label
                        htmlFor="aud-actor"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
                      >
                        ACTOR
                      </label>
                      <input
                        id="aud-actor"
                        type="text"
                        value={actorFilter}
                        onChange={(e) => setActorFilter(e.target.value)}
                        placeholder="All actors"
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 font-mono text-xs text-[#181614] placeholder:text-[#8E867B] focus:outline-none focus:border-[#1E4D9B]"
                      />
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label
                        htmlFor="aud-action"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
                      >
                        ACTION
                      </label>
                      <input
                        id="aud-action"
                        type="text"
                        value={actionFilter}
                        onChange={(e) => setActionFilter(e.target.value)}
                        placeholder="All actions"
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 font-mono text-xs text-[#181614] placeholder:text-[#8E867B] focus:outline-none focus:border-[#1E4D9B]"
                      />
                    </div>

                    <div className="sm:col-span-3 space-y-1">
                      <label
                        htmlFor="aud-record"
                        className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5C554B]"
                      >
                        RECORD
                      </label>
                      <input
                        id="aud-record"
                        type="text"
                        value={recordFilter}
                        onChange={(e) => setRecordFilter(e.target.value)}
                        placeholder="Case, Staff, Setting..."
                        className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 font-mono text-xs text-[#181614] placeholder:text-[#8E867B] focus:outline-none focus:border-[#1E4D9B]"
                      />
                    </div>

                    <div className="sm:col-span-3 flex items-center justify-end gap-2">
                      {(actorFilter || actionFilter || recordFilter) && (
                        <button
                          type="button"
                          onClick={() => {
                            setActorFilter('');
                            setActionFilter('');
                            setRecordFilter('');
                          }}
                          className="px-3 py-1.5 border border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-mono text-[11px] font-bold uppercase cursor-pointer"
                        >
                          CLEAR
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const res = attemptAdminCaseAccess('C-026-041');
                          setFeedback({
                            type: 'err',
                            text: `${res.error}: Administrator access to case narratives is blocked and logged below.`,
                          });
                        }}
                        className="px-3 py-1.5 border-[1.5px] border-[#C4251C] bg-[#FBF9F2] hover:bg-[#F9E4E1] text-[#C4251C] font-mono text-[11px] font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer"
                      >
                        TEST CASE GUARD
                      </button>
                    </div>
                  </div>

                  {/* Ruled Audit Ledger Table */}
                  <div className="overflow-x-auto border-t-[1.5px] border-b-[1.5px] border-[#181614]">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="border-b border-[#181614] text-[10px] uppercase tracking-[0.12em] text-[#5C554B]">
                        <tr>
                          <th className="py-2.5 pr-3">WHEN</th>
                          <th className="py-2.5 px-3">ACTOR</th>
                          <th className="py-2.5 px-3">ACTION</th>
                          <th className="py-2.5 px-3">RECORD</th>
                          <th className="py-2.5 pl-3">DETAIL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D6CEBC]">
                        {filteredAuditLogs.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[#5C554B]">
                              No audit entries match your filter.
                            </td>
                          </tr>
                        ) : (
                          filteredAuditLogs.map((log) => {
                            const isDenied =
                              log.action === 'AccessDenied' || log.action === 'LoginFailed';
                            return (
                              <tr
                                key={log.logId}
                                className={isDenied ? 'bg-[#F9E4E1]' : 'hover:bg-[#F4EFE1]/60'}
                              >
                                <td className="py-2.5 pr-3 text-[#5C554B] tabular-nums whitespace-nowrap">
                                  {formatAuditTime(log.createdAt)}
                                </td>
                                <td className="py-2.5 px-3 font-bold text-[#181614] whitespace-nowrap">
                                  {log.userName || log.actorType}
                                </td>
                                <td
                                  className={`py-2.5 px-3 font-bold whitespace-nowrap ${
                                    isDenied ? 'text-[#C4251C]' : 'text-[#181614]'
                                  }`}
                                >
                                  {log.action}
                                </td>
                                <td className="py-2.5 px-3 text-[#4D473F] tabular-nums whitespace-nowrap">
                                  {log.recordType}
                                  {log.recordId ? ` · ${log.recordId}` : ''}
                                </td>
                                <td
                                  className={`py-2.5 pl-3 ${
                                    isDenied ? 'text-[#7D1A14]' : 'text-[#4D473F]'
                                  }`}
                                >
                                  {log.oldValue && log.newValue
                                    ? `${log.oldValue} → ${log.newValue}`
                                    : log.newValue || '—'}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  <p className="font-mono text-[11px] text-[#5C554B]">
                    Append-only metadata log. Narrative text and reporter names are never written here.
                  </p>
                </div>
              )}

              {/* =========================================================
                  TAB: STAFF ACCOUNTS
                 ========================================================= */}
              {tab === 'staff' && (
                <div className="space-y-6">
                  {/* 3 KPI Boxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      {
                        val: activeAdmins.length,
                        label: 'active administrators',
                        note: 'At least one required',
                      },
                      {
                        val: activeOfficers.length,
                        label: 'active desk officers',
                        note: 'Authorised for case files',
                      },
                      {
                        val: pendingInvites.length,
                        label: 'pending invitations',
                        note: 'Awaiting setup & MFA',
                      },
                    ].map((k) => (
                      <div
                        key={k.label}
                        className="border-[1.5px] border-[#181614] bg-[#FBF9F2] px-4 py-3 space-y-0.5"
                      >
                        <p className="font-typewriter text-3xl text-[#181614] tabular-nums">
                          {String(k.val).padStart(2, '0')}
                        </p>
                        <p className="font-mono text-xs font-bold text-[#181614]">{k.label}</p>
                        <p className="font-mono text-[10px] text-[#5C554B]">{k.note}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Staff Ledger */}
                    <div className="lg:col-span-8 overflow-x-auto border-t-[1.5px] border-b-[1.5px] border-[#181614]">
                      <table className="w-full text-left font-mono text-xs">
                        <thead className="border-b border-[#181614] text-[10px] uppercase tracking-[0.12em] text-[#5C554B]">
                          <tr>
                            <th className="py-2.5 pr-3">STAFF MEMBER</th>
                            <th className="py-2.5 px-3">ROLE</th>
                            <th className="py-2.5 px-3">MFA</th>
                            <th className="py-2.5 px-3">STATUS</th>
                            <th className="py-2.5 pl-3 text-right">ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D6CEBC]">
                          {staffUsers.map((u) => (
                            <tr key={u.userId} className="hover:bg-[#F4EFE1]/60">
                              <td className="py-3 pr-3">
                                <p className="font-bold text-[#181614]">{u.fullName}</p>
                                <p className="text-[11px] text-[#5C554B]">{u.email}</p>
                              </td>
                              <td className="py-3 px-3 text-[#4D473F] whitespace-nowrap">
                                {u.role === 'DeskOfficer' ? 'Desk Officer' : 'Admin'}
                              </td>
                              <td className="py-3 px-3 text-[#4D473F] whitespace-nowrap">
                                {u.mfaMethod}
                              </td>
                              <td className="py-3 px-3 font-bold whitespace-nowrap">
                                <span
                                  className={
                                    u.status === 'Active'
                                      ? 'text-[#1F6B3A]'
                                      : u.status === 'Pending'
                                        ? 'text-[#A15C07]'
                                        : 'text-[#7D756A]'
                                  }
                                >
                                  {u.status}
                                </span>
                              </td>
                              <td className="py-3 pl-3 text-right space-x-3 whitespace-nowrap">
                                {u.status === 'Pending' ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = sendStaffResetLink(u.userId);
                                        if (res.ok && res.setupLink) {
                                          setIssuedLink(res.setupLink);
                                          setFeedback({
                                            type: 'ok',
                                            text: `Invitation link resent for ${u.fullName}.`,
                                          });
                                        }
                                      }}
                                      className="underline font-bold text-[#181614] hover:text-[#1E4D9B] cursor-pointer"
                                    >
                                      Resend
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = revokeStaffInvite(u.userId);
                                        if (res.ok) {
                                          setFeedback({
                                            type: 'ok',
                                            text: `Pending invitation for ${u.fullName} revoked.`,
                                          });
                                        }
                                      }}
                                      className="underline font-bold text-[#C4251C] cursor-pointer"
                                    >
                                      Revoke
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = sendStaffResetLink(u.userId);
                                        if (res.ok && res.setupLink) {
                                          setIssuedLink(res.setupLink);
                                          setFeedback({
                                            type: 'ok',
                                            text: `One-time reset token generated for ${u.fullName}.`,
                                          });
                                        }
                                      }}
                                      className="underline text-[#181614] hover:text-[#1E4D9B] cursor-pointer"
                                    >
                                      Reset
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (u.status === 'Active') {
                                          setDeactivateTarget(u);
                                        } else {
                                          const res = toggleStaffActive(u.userId);
                                          if (res.ok) {
                                            setFeedback({
                                              type: 'ok',
                                              text: `Reactivated ${u.fullName}'s account.`,
                                            });
                                          }
                                        }
                                      }}
                                      className="underline font-bold text-[#C4251C] cursor-pointer"
                                    >
                                      {u.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Issue New Account Card */}
                    <form
                      onSubmit={handleCreateStaff}
                      className="lg:col-span-4 border border-dashed border-[#181614] bg-[#F4EFE1]/65 p-5 space-y-4 font-mono text-xs"
                    >
                      <h2 className="font-typewriter text-xl text-[#181614]">
                        Issue staff account
                      </h2>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          FULL NAME
                        </label>
                        <input
                          type="text"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="e.g. Josefa Lim"
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          WORK EMAIL
                        </label>
                        <input
                          type="email"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          placeholder="name@barangay.gov.ph"
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          ROLE
                        </label>
                        <select
                          value={newRole}
                          onChange={(e) => {
                            const r = e.target.value as UserRole;
                            setNewRole(r);
                            if (r === 'Administrator') setNewMfa('Authenticator');
                          }}
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs"
                        >
                          <option value="DeskOfficer">Desk Officer</option>
                          <option value="Administrator">Administrator</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                          SECOND VERIFICATION
                        </label>
                        <select
                          value={newRole === 'Administrator' ? 'Authenticator' : newMfa}
                          disabled={newRole === 'Administrator'}
                          onChange={(e) => setNewMfa(e.target.value as MfaMethod)}
                          className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs"
                        >
                          <option value="Authenticator">Authenticator app</option>
                          <option value="Email">Email code</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
                      >
                        ISSUE SETUP TOKEN
                      </button>

                      {issuedLink && (
                        <div className="border-[1.5px] border-[#181614] bg-[#FBF9F2] p-3 space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            ONE-TIME SETUP TOKEN
                          </p>
                          <p className="font-bold text-[#1E4D9B] break-all">
                            {issuedLink.replace('?setup=', '')}
                          </p>
                        </div>
                      )}
                    </form>
                  </div>
                </div>
              )}

              {/* =========================================================
                  TAB: SUPPORT CONTACTS
                 ========================================================= */}
              {tab === 'contacts' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#BDB4A3] pb-3">
                    <p className="font-mono text-xs text-[#4D473F]">
                      Published offices appear immediately on public Directory D-1. Drafts remain hidden until verified.
                    </p>
                    <button
                      type="button"
                      onClick={startNewContact}
                      className="px-4 py-2 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-mono text-xs font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      + ADD OFFICE
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {supportContacts.map((sc) => {
                      const isDraft = sc.publicationStatus === 'Draft';
                      return (
                        <div
                          key={sc.contactId}
                          className="index-card-ruled p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                                {isDraft ? 'DRAFT · VERIFICATION NEEDED' : 'PUBLISHED'}
                              </p>
                              <h3 className="font-typewriter text-lg text-[#181614] pt-1">
                                {sc.officeNameEn}
                              </h3>
                              <p className="font-mono text-[11px] text-[#5C554B]">
                                {sc.officeNameFil}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setContactVerified(false);
                                setEditingContact(sc);
                              }}
                              className="px-2.5 py-1 border border-[#181614] bg-[#FBF9F2] hover:bg-[#181614] hover:text-[#FBF9F2] font-mono text-[11px] font-bold uppercase cursor-pointer"
                            >
                              EDIT
                            </button>
                          </div>

                          <div className="font-mono text-xs space-y-1 text-[#181614]">
                            <p className="font-bold tabular-nums">{sc.phone}</p>
                            <p className="text-[#4D473F]">{sc.hoursEn}</p>
                            {sc.addressEn && (
                              <p className="text-[11px] text-[#5C554B]">{sc.addressEn}</p>
                            )}
                            {sc.guidanceEn && (
                              <p className="text-[11px] text-[#4D473F] pt-1">{sc.guidanceEn}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {editingContact && (
                    <div className="border-[1.5px] border-[#181614] bg-[#F4EFE1]/70 p-5 space-y-4 font-mono text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BDB4A3] pb-2">
                        <h3 className="font-typewriter text-xl text-[#181614]">
                          {editingContact.contactId
                            ? `Edit · ${editingContact.officeNameEn}`
                            : 'Add new support office'}
                        </h3>
                        <span className="text-[11px] font-bold text-[#C4251C]">
                          Never publish personal phone numbers
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            OFFICE NAME (EN) *
                          </label>
                          <input
                            type="text"
                            value={editingContact.officeNameEn}
                            onChange={(e) =>
                              setEditingContact({
                                ...editingContact,
                                officeNameEn: e.target.value,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            OFFICE NAME (FIL) *
                          </label>
                          <input
                            type="text"
                            value={editingContact.officeNameFil}
                            onChange={(e) =>
                              setEditingContact({
                                ...editingContact,
                                officeNameFil: e.target.value,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            PHONE *
                          </label>
                          <input
                            type="text"
                            value={editingContact.phone}
                            onChange={(e) =>
                              setEditingContact({ ...editingContact, phone: e.target.value })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs tabular-nums focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            HOURS (EN) *
                          </label>
                          <input
                            type="text"
                            value={editingContact.hoursEn}
                            onChange={(e) =>
                              setEditingContact({ ...editingContact, hoursEn: e.target.value })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            OFFICE ADDRESS *
                          </label>
                          <input
                            type="text"
                            value={editingContact.addressEn || ''}
                            onChange={(e) =>
                              setEditingContact({ ...editingContact, addressEn: e.target.value })
                            }
                            placeholder="Barangay Hall Annex..."
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 text-xs focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            PUBLIC GUIDANCE *
                          </label>
                          <textarea
                            rows={2}
                            value={editingContact.guidanceEn || ''}
                            onChange={(e) =>
                              setEditingContact({ ...editingContact, guidanceEn: e.target.value })
                            }
                            className="w-full border border-[#BDB4A3] bg-white p-2 text-xs focus:outline-none focus:border-[#181614]"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setContactVerified((v) => !v)}
                        className="w-full border border-dashed border-[#181614] bg-[#FBF9F2] p-3 flex items-start gap-3 text-left cursor-pointer"
                      >
                        <PaperCheckboxBox checked={contactVerified} />
                        <span className="leading-snug">
                          I verified these phone numbers, office hours, and public guidance directly with the receiving office.
                        </span>
                      </button>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={!contactVerified || !editingContact.officeNameEn.trim()}
                          onClick={() => {
                            saveSupportContact({
                              ...editingContact,
                              publicationStatus: 'Published',
                            });
                            setEditingContact(null);
                            setFeedback({
                              type: 'ok',
                              text: 'Support contact published to Directory D-1 and audit logged.',
                            });
                          }}
                          className={`px-4 py-2 font-bold uppercase tracking-wider ${
                            contactVerified && editingContact.officeNameEn.trim()
                              ? 'bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] cursor-pointer'
                              : 'bg-[#D6CEBC] text-[#6B645A] cursor-not-allowed'
                          }`}
                        >
                          PUBLISH UPDATE
                        </button>
                        <button
                          type="button"
                          disabled={!editingContact.officeNameEn.trim()}
                          onClick={() => {
                            saveSupportContact({
                              ...editingContact,
                              publicationStatus: 'Draft',
                            });
                            setEditingContact(null);
                            setFeedback({
                              type: 'ok',
                              text: 'Saved as Draft (Verification needed). Hidden from public directory.',
                            });
                          }}
                          className="px-4 py-2 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-bold uppercase tracking-wider cursor-pointer"
                        >
                          SAVE DRAFT
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingContact(null)}
                          className="underline text-[#5C554B] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* =========================================================
                  TAB: SYSTEM SETTINGS
                 ========================================================= */}
              {tab === 'settings' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    updateSystemSettings(draftSettings);
                    setFeedback({ type: 'ok', text: 'System settings saved and logged.' });
                  }}
                  className="space-y-6 font-mono text-xs"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    {/* Col 1: Staff Security */}
                    <div className="border-[1.5px] border-[#181614] bg-[#FBF9F2] p-5 space-y-4">
                      <h2 className="font-typewriter text-xl text-[#181614] border-b border-[#BDB4A3] pb-2">
                        Staff security
                      </h2>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            SESSION TIMEOUT (MIN)
                          </label>
                          <input
                            type="number"
                            min={5}
                            max={60}
                            value={draftSettings.sessionTimeoutMinutes}
                            onChange={(e) =>
                              setDraftSettings({
                                ...draftSettings,
                                sessionTimeoutMinutes: Number(e.target.value) || 15,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 tabular-nums focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            IDLE ALERT (HOURS)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={draftSettings.alertThresholdHours}
                            onChange={(e) =>
                              setDraftSettings({
                                ...draftSettings,
                                alertThresholdHours: Number(e.target.value) || 24,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 tabular-nums focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            LOCKOUT AFTER TRIES
                          </label>
                          <input
                            type="number"
                            min={3}
                            max={10}
                            value={draftSettings.lockoutThreshold ?? 5}
                            onChange={(e) =>
                              setDraftSettings({
                                ...draftSettings,
                                lockoutThreshold: Number(e.target.value) || 5,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 tabular-nums focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            LOCKOUT DURATION (MIN)
                          </label>
                          <input
                            type="number"
                            min={5}
                            max={60}
                            value={draftSettings.lockoutDurationMinutes ?? 15}
                            onChange={(e) =>
                              setDraftSettings({
                                ...draftSettings,
                                lockoutDurationMinutes: Number(e.target.value) || 15,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 tabular-nums focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Col 2: Reporting & Privacy */}
                    <div className="border-[1.5px] border-[#181614] bg-[#FBF9F2] p-5 space-y-4">
                      <h2 className="font-typewriter text-xl text-[#181614] border-b border-[#BDB4A3] pb-2">
                        Reporting &amp; privacy
                      </h2>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            BARANGAY NAME
                          </label>
                          <input
                            type="text"
                            value={draftSettings.barangayName}
                            onChange={(e) =>
                              setDraftSettings({ ...draftSettings, barangayName: e.target.value })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            RECEIVING OFFICE
                          </label>
                          <input
                            type="text"
                            value={draftSettings.receivingOfficeName}
                            onChange={(e) =>
                              setDraftSettings({
                                ...draftSettings,
                                receivingOfficeName: e.target.value,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            DATA PROTECTION OFFICER
                          </label>
                          <input
                            type="text"
                            value={draftSettings.dpoName}
                            onChange={(e) =>
                              setDraftSettings({ ...draftSettings, dpoName: e.target.value })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5C554B]">
                            RETENTION (YEARS)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={draftSettings.retentionYears}
                            onChange={(e) =>
                              setDraftSettings({
                                ...draftSettings,
                                retentionYears: Number(e.target.value) || 5,
                              })
                            }
                            className="w-full border-b-[1.5px] border-[#181614] bg-transparent py-1.5 tabular-nums focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-dashed border-[#BDB4A3]">
                        {[
                          {
                            key: 'allowThirdPartyReports' as const,
                            label: 'Allow third-party concern reports',
                            checked: draftSettings.allowThirdPartyReports ?? true,
                          },
                          {
                            key: 'requireContactConsent' as const,
                            label: 'Require explicit contact consent on identified reports',
                            checked: draftSettings.requireContactConsent ?? true,
                          },
                          {
                            key: 'smallCountSuppression' as const,
                            label: 'Enforce small-count suppression (< 3) in statistics',
                            checked: draftSettings.smallCountSuppression ?? true,
                          },
                        ].map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() =>
                              setDraftSettings({
                                ...draftSettings,
                                [opt.key]: !opt.checked,
                              })
                            }
                            className="w-full flex items-center gap-3 text-left cursor-pointer"
                          >
                            <PaperCheckboxBox checked={opt.checked} />
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#181614] hover:bg-[#322E29] text-[#FBF9F2] font-bold uppercase tracking-wider cursor-pointer"
                  >
                    SAVE SYSTEM SETTINGS
                  </button>
                </form>
              )}

              {/* =========================================================
                  TAB: ANONYMIZED STATISTICS
                 ========================================================= */}
              {tab === 'stats' && <AnonymizedStatsPanel />}
            </div>
          </div>
        </article>
      </div>

      {/* Deactivate Confirmation / Blocked Last Active Admin Modal */}
      {deactivateTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#181614]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FBF9F2] border-[1.5px] border-[#181614] shadow-[4px_4px_0_rgba(24,22,20,0.2)] max-w-md w-full p-6 space-y-5 font-mono text-xs">
            <div className="flex items-start justify-between gap-3 border-b border-[#BDB4A3] pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#C4251C]">
                  {isTargetLastActiveAdmin ? 'SAFEGUARD TRIGGERED' : 'ACCOUNT STATUS CHANGE'}
                </p>
                <h2 className="font-typewriter text-2xl text-[#181614] mt-0.5">
                  {isTargetLastActiveAdmin
                    ? 'This action is blocked.'
                    : `Deactivate ${deactivateTarget.fullName}?`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDeactivateTarget(null)}
                className="font-bold text-sm text-[#5C554B] hover:text-[#181614] cursor-pointer"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            {isTargetLastActiveAdmin ? (
              <div className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-4 text-[#7D1A14] leading-relaxed">
                The system must always keep at least one active administrator. Create and activate another administrator account before deactivating {deactivateTarget.fullName}.
              </div>
            ) : (
              <div className="bg-[#F9E4E1] border border-dashed border-[#C4251C] p-4 text-[#7D1A14] space-y-1.5 leading-relaxed">
                <p className="font-bold text-[#C4251C] uppercase">IMMEDIATE ACCESS REMOVAL</p>
                <p>
                  {deactivateTarget.fullName} will be signed out immediately.
                  {deactivateTarget.role === 'DeskOfficer'
                    ? ' Any open cases assigned to this officer will automatically become unassigned.'
                    : ''}
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeactivateTarget(null)}
                className="px-4 py-2 border-[1.5px] border-[#181614] bg-[#FBF9F2] hover:bg-[#F4EFE1] font-bold uppercase tracking-wider cursor-pointer"
              >
                {isTargetLastActiveAdmin ? 'CLOSE' : 'CANCEL'}
              </button>
              {!isTargetLastActiveAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const res = toggleStaffActive(deactivateTarget.userId);
                    if (!res.ok) {
                      setFeedback({ type: 'err', text: res.error || 'Action blocked.' });
                    } else {
                      setFeedback({
                        type: 'ok',
                        text: `Deactivated ${deactivateTarget.fullName}'s account and updated assignments.`,
                      });
                    }
                    setDeactivateTarget(null);
                  }}
                  className="px-4 py-2 bg-[#C4251C] hover:bg-[#A11C15] text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  CONFIRM DEACTIVATE
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
