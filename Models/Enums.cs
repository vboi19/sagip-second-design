namespace Sagip.Models;

public static class SagipConstants
{
    public const string LanguageEn = "en";
    public const string LanguageFil = "fil";

    public const string StatusReceived = "Received";
    public const string StatusUnderAssessment = "Under Assessment";
    public const string StatusReferred = "Referred";
    public const string StatusBpoIssued = "BPO Issued";
    public const string StatusClosed = "Closed";

    public static readonly string[] AllStatuses =
    [
        StatusReceived,
        StatusUnderAssessment,
        StatusReferred,
        StatusBpoIssued,
        StatusClosed,
    ];

    public static readonly string[] AllUrgencies = ["Low", "Medium", "High"];
    public static readonly string[] AllAbuseTypes = ["Physical", "Sexual", "Psychological", "Economic"];

    public const string RoleDeskOfficer = "DeskOfficer";
    public const string RoleAdministrator = "Administrator";

    public const string UserStatusPending = "Pending";
    public const string UserStatusActive = "Active";
    public const string UserStatusInactive = "Inactive";

    public const string MfaAuthenticator = "Authenticator";
    public const string MfaEmail = "Email";

    public const string SampleSetupKey = "JBSW Y3DP EHPK 3PXP";
}
