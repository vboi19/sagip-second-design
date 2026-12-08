using System.Text.Json;
using Sagip.Models;

namespace Sagip.Services;

public static class SessionExtensions
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
    };

    private const string KeyLang = "sagip_lang";
    private const string KeyPrivacyAck = "sagip_privacy_ack";
    private const string KeyStaffUserId = "sagip_staff_uid";
    private const string KeyPendingMfaUserId = "sagip_pending_mfa_uid";
    private const string KeyLastActivityUtc = "sagip_last_activity_utc";
    private const string KeySessionExpiredReason = "sagip_session_expired";
    private const string KeyFailedLookups = "sagip_failed_lookups";
    private const string KeyReportDraft = "sagip_report_draft";
    private const string KeyLastSubmitted = "sagip_last_submitted";

    public static string GetLanguage(this ISession session) =>
        session.GetString(KeyLang) == SagipConstants.LanguageFil
            ? SagipConstants.LanguageFil
            : SagipConstants.LanguageEn;

    public static void SetLanguage(this ISession session, string lang) =>
        session.SetString(KeyLang, lang == SagipConstants.LanguageFil ? SagipConstants.LanguageFil : SagipConstants.LanguageEn);

    public static bool GetPrivacyAcknowledged(this ISession session) =>
        session.GetString(KeyPrivacyAck) == "1";

    public static void SetPrivacyAcknowledged(this ISession session, bool ack) =>
        session.SetString(KeyPrivacyAck, ack ? "1" : "0");

    public static string? GetStaffUserId(this ISession session) =>
        session.GetString(KeyStaffUserId);

    public static void SetStaffUserId(this ISession session, string? userId)
    {
        if (string.IsNullOrEmpty(userId))
        {
            session.Remove(KeyStaffUserId);
            session.Remove(KeyLastActivityUtc);
        }
        else
        {
            session.SetString(KeyStaffUserId, userId);
            session.TouchStaffActivity();
        }
    }

    public static void TouchStaffActivity(this ISession session) =>
        session.SetString(KeyLastActivityUtc, DateTime.UtcNow.ToString("O"));

    public static DateTime? GetLastActivityUtc(this ISession session)
    {
        var raw = session.GetString(KeyLastActivityUtc);
        return DateTime.TryParse(raw, null, System.Globalization.DateTimeStyles.RoundtripKind, out var dt) ? dt : null;
    }

    public static string? GetPendingMfaUserId(this ISession session) =>
        session.GetString(KeyPendingMfaUserId);

    public static void SetPendingMfaUserId(this ISession session, string? userId)
    {
        if (string.IsNullOrEmpty(userId))
            session.Remove(KeyPendingMfaUserId);
        else
            session.SetString(KeyPendingMfaUserId, userId);
    }

    public static string? GetSessionExpiredReason(this ISession session) =>
        session.GetString(KeySessionExpiredReason);

    public static void SetSessionExpiredReason(this ISession session, string? reason)
    {
        if (string.IsNullOrEmpty(reason))
            session.Remove(KeySessionExpiredReason);
        else
            session.SetString(KeySessionExpiredReason, reason);
    }

    public static int GetFailedLookupCount(this ISession session) =>
        session.GetInt32(KeyFailedLookups) ?? 0;

    public static void SetFailedLookupCount(this ISession session, int count) =>
        session.SetInt32(KeyFailedLookups, count);

    public static ReportWizardDraft? GetReportDraft(this ISession session)
    {
        var raw = session.GetString(KeyReportDraft);
        return string.IsNullOrEmpty(raw) ? null : JsonSerializer.Deserialize<ReportWizardDraft>(raw, JsonOptions);
    }

    public static void SetReportDraft(this ISession session, ReportWizardDraft? draft)
    {
        if (draft == null)
            session.Remove(KeyReportDraft);
        else
            session.SetString(KeyReportDraft, JsonSerializer.Serialize(draft, JsonOptions));
    }

    public static SubmitReportResult? GetLastSubmitted(this ISession session)
    {
        var raw = session.GetString(KeyLastSubmitted);
        return string.IsNullOrEmpty(raw) ? null : JsonSerializer.Deserialize<SubmitReportResult>(raw, JsonOptions);
    }

    public static void SetLastSubmitted(this ISession session, SubmitReportResult? result)
    {
        if (result == null)
            session.Remove(KeyLastSubmitted);
        else
            session.SetString(KeyLastSubmitted, JsonSerializer.Serialize(result, JsonOptions));
    }
}
