namespace Sagip.Models;

public record CircularStampModel(string? TopLine, string MainLine, string[]? SubLines = null, string? ExtraClass = null);

public class ServiceResult
{
    public bool Ok { get; set; }
    public string? Error { get; set; }
    public string? SetupLink { get; set; }
    public DateTime? WithdrawnAt { get; set; }

    public static ServiceResult Success() => new() { Ok = true };
    public static ServiceResult Fail(string error) => new() { Ok = false, Error = error };
}

public class SubmitReportResult
{
    public bool Ok { get; set; }
    public string? Error { get; set; }
    public string? ReferenceCode { get; set; }
    public bool IsRA9262Pathway { get; set; }
    public string ReceivingOffice { get; set; } = string.Empty;
    public bool EmailSentNeutral { get; set; }
    public string ReportType { get; set; } = "Anonymous";
    public DateTime SubmittedAt { get; set; }
}

public class StatusLookupResult
{
    public bool Found { get; set; }
    public bool Throttled { get; set; }
    public int DelaySeconds { get; set; }
    public string? Status { get; set; }
    public string? ReceivingOffice { get; set; }
    public bool CanWithdrawConsent { get; set; }
    public DateTime? ConsentWithdrawnAt { get; set; }
    public bool IsIdentified { get; set; }
    public string? ContactType { get; set; }
}

public class HomeViewModel
{
    public string Language { get; set; } = SagipConstants.LanguageEn;
    public SystemSettings Settings { get; set; } = new();
    public bool PrivacyAcknowledged { get; set; }
}

public class UrgentDangerViewModel
{
    public string Language { get; set; } = SagipConstants.LanguageEn;
    public SystemSettings Settings { get; set; } = new();
    public string DeskPhone { get; set; } = string.Empty;
    public string PolicePhone { get; set; } = string.Empty;
    public string SocialPhone { get; set; } = string.Empty;
}

public class PrivacyNoticeViewModel
{
    public SystemSettings Settings { get; set; } = new();
    public bool PrivacyAcknowledged { get; set; }
    public bool ProceedToReport { get; set; } = true;
    public bool ThirdParty { get; set; }
}

public class SupportDirectoryCard
{
    public string Id { get; set; } = string.Empty;
    public string Tag { get; set; } = string.Empty;
    public string FilterGroup { get; set; } = "Barangay";
    public string Title { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Hours { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string Guidance { get; set; } = string.Empty;
}

public class SupportContactsViewModel
{
    public string Language { get; set; } = SagipConstants.LanguageEn;
    public SystemSettings Settings { get; set; } = new();
    public string Category { get; set; } = "All";
    public string Query { get; set; } = string.Empty;
    public List<SupportDirectoryCard> Cards { get; set; } = [];
    public bool Embedded { get; set; }
    public string FormAction { get; set; } = "/Home/Contacts";
}

public class ReportWizardDraft
{
    public string SubmissionToken { get; set; } = Guid.NewGuid().ToString();
    public int Step { get; set; } = 1;
    public string? Honeypot { get; set; }

    // Step 1
    public string WithinBarangay { get; set; } = "yes"; // yes | no | unsure
    public bool IsThirdParty { get; set; }
    public string RelationshipToVictim { get; set; } = string.Empty;
    public string VictimType { get; set; } = "Woman"; // Woman | Child | Other
    public string? ChildMotherAbused { get; set; } // yes | no | unsure | null

    // Step 2
    public string ReportType { get; set; } = "Anonymous"; // Anonymous | Identified
    public bool AnonUnderstood { get; set; } = true;
    public string ReporterName { get; set; } = string.Empty;
    public string ContactType { get; set; } = "Phone"; // Phone | Email
    public string ContactValue { get; set; } = string.Empty;
    public string SafeContactTime { get; set; } = string.Empty;
    public string CoverPhrase { get; set; } = string.Empty;
    public bool ContactConsent { get; set; }

    // Third-party optional victim contact
    public bool VictimContactConsent { get; set; }
    public string VictimName { get; set; } = string.Empty;
    public string VictimContactType { get; set; } = "Phone";
    public string VictimContactValue { get; set; } = string.Empty;
    public string VictimSafeContactTime { get; set; } = string.Empty;

    // Step 3
    public string IncidentDescription { get; set; } = string.Empty;
    public string IncidentDate { get; set; } = string.Empty;
    public string IncidentLocation { get; set; } = string.Empty;
    public string OffenderRelationship { get; set; } = string.Empty;
    public string ChildrenInvolved { get; set; } = "Skip";
    public List<AttachedLogSnapshot> AttachedLogEntries { get; set; } = [];
    public bool LogAttachmentConsent { get; set; }
    public string? AttachedLogEntriesJson { get; set; }
}

public class ReportWizardViewModel
{
    public ReportWizardDraft Draft { get; set; } = new();
    public SystemSettings Settings { get; set; } = new();
    public List<SupportContact> ReferralContacts { get; set; } = [];
    public string? ErrorMessage { get; set; }
}

public class ReportReceivedViewModel
{
    public SubmitReportResult Result { get; set; } = new();
    public SystemSettings Settings { get; set; } = new();
}

public class CheckStatusViewModel
{
    public SystemSettings Settings { get; set; } = new();
    public string Seg1 { get; set; } = "K7QM";
    public string Seg2 { get; set; } = "4XD2";
    public string Seg3 { get; set; } = "9WTR";
    public string SearchedCode { get; set; } = "K7QM-4XD2-9WTR";
    public StatusLookupResult? Result { get; set; }
    public string? WithdrawnBanner { get; set; }
    public bool ConfirmWithdraw { get; set; }
}

public class StaffAuthViewModel
{
    public SystemSettings Settings { get; set; } = new();
    public string SubView { get; set; } = "login";
    public string Email { get; set; } = "maria.santos@barangay.gov.ph";
    public string Password { get; set; } = "barangay-vawc-2026";
    public string MfaCode { get; set; } = string.Empty;
    public string EnrollCode { get; set; } = string.Empty;
    public string ForgotEmail { get; set; } = "maria.santos@barangay.gov.ph";
    public string ResetToken { get; set; } = "SAGIP-RESET-2026";
    public string SetupTokenInput { get; set; } = "SAGIP-INVITE-0912";
    public string? ErrorMessage { get; set; }
    public string? NoticeMessage { get; set; }
    public string? SessionExpiredReason { get; set; }
    public StaffUser? PendingMfaUser { get; set; }
    public List<StaffUser> DemoAccounts { get; set; } = [];
}

public class StatDisplayRow
{
    public string Label { get; set; } = string.Empty;
    public string Display { get; set; } = string.Empty;
    public bool Suppressed { get; set; }
}

public class PeriodOption
{
    public string Id { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
}

public class AnonymizedStatsViewModel
{
    public string Period { get; set; } = "all";
    public List<PeriodOption> PeriodOptions { get; set; } = [];
    public string BaseUrl { get; set; } = string.Empty;
    public string ExportUrl { get; set; } = string.Empty;
    public bool EnforceSuppression { get; set; } = true;
    public bool AnySuppressed { get; set; }
    public int TotalCount { get; set; }
    public List<StatDisplayRow> ReportTypeRows { get; set; } = [];
    public List<StatDisplayRow> VictimTypeRows { get; set; } = [];
    public List<StatDisplayRow> StatusRows { get; set; } = [];
    public List<StatDisplayRow> UrgencyRows { get; set; } = [];
    public List<StatDisplayRow> AbuseRows { get; set; } = [];
}

public class DeskQueueRowViewModel
{
    public CaseRecord Case { get; set; } = new();
    public string ReferenceCode { get; set; } = "—";
    public string? AssignedOfficerName { get; set; }
    public bool IsIdleAlert { get; set; }
    public string IdleDisplay { get; set; } = string.Empty;
}

public class DeskWorkspaceViewModel
{
    public StaffUser CurrentUser { get; set; } = new();
    public SystemSettings Settings { get; set; } = new();
    public string FilterTab { get; set; } = "all";
    public string SearchQuery { get; set; } = string.Empty;
    public int OpenCasesCount { get; set; }
    public int UnderAssessmentCount { get; set; }
    public int BpoIssuedCount { get; set; }
    public int UnassignedCount { get; set; }
    public int IdleOverThresholdCount { get; set; }
    public List<DeskQueueRowViewModel> Queue { get; set; } = [];
    public AnonymizedStatsViewModel? Stats { get; set; }
    public SupportContactsViewModel? Contacts { get; set; }
    public string? FeedbackType { get; set; }
    public string? FeedbackText { get; set; }
}

public class CaseTimelineItem
{
    public string Id { get; set; } = string.Empty;
    public DateTime Date { get; set; }
    public string Actor { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public string Kind { get; set; } = "note"; // note | status
}

public class CaseFileViewModel
{
    public StaffUser CurrentUser { get; set; } = new();
    public SystemSettings Settings { get; set; } = new();
    public CaseRecord Case { get; set; } = new();
    public ReportRecord Report { get; set; } = new();
    public ConsentRecord? ContactConsent { get; set; }
    public ConsentRecord? VictimConsent { get; set; }
    public List<StaffUser> ActiveOfficers { get; set; } = [];
    public List<CaseTimelineItem> Timeline { get; set; } = [];
    public string FolderTab { get; set; } = "triage";
    public string? FeedbackType { get; set; }
    public string? FeedbackText { get; set; }
    public bool CanReferOrBpo =>
        Case.Status is SagipConstants.StatusUnderAssessment
            or SagipConstants.StatusReferred
            or SagipConstants.StatusBpoIssued;
}

public class AdminWorkspaceViewModel
{
    public StaffUser CurrentUser { get; set; } = new();
    public SystemSettings Settings { get; set; } = new();
    public string Tab { get; set; } = "audit";
    public string? FeedbackType { get; set; }
    public string? FeedbackText { get; set; }
    public string? IssuedToken { get; set; }

    // Staff
    public List<StaffUser> StaffUsers { get; set; } = [];
    public int ActiveAdminsCount { get; set; }
    public int ActiveOfficersCount { get; set; }
    public int PendingInvitesCount { get; set; }

    // Contacts
    public List<SupportContact> SupportContacts { get; set; } = [];
    public SupportContact? EditingContact { get; set; }

    // Audit
    public string ActorFilter { get; set; } = string.Empty;
    public string ActionFilter { get; set; } = string.Empty;
    public string RecordFilter { get; set; } = string.Empty;
    public List<AuditLogEntry> FilteredAuditLogs { get; set; } = [];

    // Stats
    public AnonymizedStatsViewModel? Stats { get; set; }
}
