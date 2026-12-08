using Sagip.Models;

namespace Sagip.Services;

public interface ISagipStore
{
    SystemSettings GetSettings();
    List<SupportContact> GetSupportContacts();
    List<StaffUser> GetStaffUsers();
    StaffUser? GetStaffUserById(string userId);
    List<ReportRecord> GetReports();
    List<CaseRecord> GetCases();
    List<ConsentRecord> GetConsents();
    List<CaseNote> GetNotesForCase(string caseId);
    List<CaseStatusHistoryEntry> GetStatusHistoryForCase(string caseId);
    List<AuditLogEntry> GetAuditLogs();
    List<CaseAlert> ComputeAlerts();

    // Directory & Stats Builders
    SupportContactsViewModel BuildDirectoryViewModel(string language, string category, string query, bool embedded, string formAction);
    AnonymizedStatsViewModel BuildStatsViewModel(string period, string baseUrl, string exportUrl);
    string? BuildStatsCsv(string period);

    // Reporter Actions
    SubmitReportResult SubmitReport(ReportWizardDraft draft);
    StatusLookupResult LookupStatus(string code, ref int failedCount);
    ServiceResult WithdrawContactConsent(string code);

    // Staff Authentication
    (ServiceResult Result, StaffUser? PendingUser) StaffAuthStep1(string email, string password);
    (ServiceResult Result, StaffUser? SignedInUser) StaffAuthStep2(string pendingUserId, string code);
    (ServiceResult Result, StaffUser? SignedInUser) EnrollPendingAuthenticator(string? pendingUserId, string code);
    (ServiceResult Result, string? IssuedToken) RequestPasswordReset(string email);
    ServiceResult ResetPasswordWithToken(string token, string newPassword);
    StaffUser? QuickDemoStaffLogin(string email);
    ServiceResult CompleteStaffSetup(string token);
    void RecordLogout(StaffUser user, string? reason);

    // Desk Officer Actions
    void RecordCaseView(StaffUser actor, string caseId);
    ServiceResult UpdateCaseTriage(StaffUser actor, string caseId, string urgency, List<string> abuseTypes);
    ServiceResult SaveCaseAssessment(StaffUser actor, string caseId, string outcome, string pathway, string urgency, List<string> abuseTypes, string notes);
    ServiceResult RecordCaseReferral(StaffUser actor, string caseId, string outsideOffice, string referralDate, string purpose, string? referenceOrOfficer, string? notes);
    ServiceResult RecordCaseBpo(StaffUser actor, string caseId, string bpoReference, string issuedBy, string dateIssued, string? effectiveUntil, string? notes);
    ServiceResult UpdateCaseStatus(StaffUser actor, string caseId, string newStatus, string? reason = null, string? assignOfficerId = null);
    ServiceResult AssignCase(StaffUser actor, string caseId, string? officerId);
    ServiceResult AddCaseNote(StaffUser actor, string caseId, string noteText);
    ServiceResult FlagConflictOfInterest(StaffUser actor, string caseId);

    // Administrator Actions
    ServiceResult CreateStaffAccount(StaffUser actor, string fullName, string email, string role, string mfaMethod);
    ServiceResult RevokeStaffInvite(StaffUser actor, string userId);
    ServiceResult ToggleStaffActive(StaffUser actor, string userId);
    ServiceResult SendStaffResetLink(StaffUser actor, string userId);
    ServiceResult SaveSupportContact(StaffUser actor, SupportContact contact);
    ServiceResult UpdateSystemSettings(StaffUser actor, SystemSettings newSettings);
    ServiceResult AttemptAdminCaseAccess(StaffUser actor, string caseNumber);
}
