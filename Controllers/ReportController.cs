using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public class ReportController(ISagipStore store) : SagipControllerBase(store)
{
    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    [HttpGet]
    public IActionResult Index(bool? thirdParty = null, int? step = null, bool reset = false)
    {
        if (!HttpContext.Session.GetPrivacyAcknowledged())
        {
            return RedirectToAction("Privacy", "Home", new { thirdParty = thirdParty ?? false });
        }

        var settings = Store.GetSettings();
        var draft = reset ? null : HttpContext.Session.GetReportDraft();
        if (draft == null)
        {
            draft = new ReportWizardDraft
            {
                SubmissionToken = Guid.NewGuid().ToString(),
                Step = 1,
                IsThirdParty = settings.AllowThirdPartyReports && (thirdParty ?? false),
            };
        }
        else
        {
            if (thirdParty.HasValue)
            {
                draft.IsThirdParty = settings.AllowThirdPartyReports && thirdParty.Value;
            }
            if (step is >= 1 and <= 4)
            {
                draft.Step = step.Value;
            }
        }

        if (!settings.AllowThirdPartyReports)
        {
            draft.IsThirdParty = false;
        }

        HttpContext.Session.SetReportDraft(draft);
        return RenderWizard(draft, TempData["Error"] as string);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Step1(
        string withinBarangay,
        bool isThirdParty,
        string? relationshipToVictim,
        string victimType,
        string? childMotherAbused,
        string? honeypot,
        string navAction)
    {
        var settings = Store.GetSettings();
        var draft = HttpContext.Session.GetReportDraft() ?? new ReportWizardDraft();
        draft.Honeypot = honeypot;

        if (navAction == "skip")
        {
            // Bug fix: ensure valid clean defaults when skipping so Step 4 never fails on hidden Step 1 fields
            draft.WithinBarangay = "yes";
            draft.IsThirdParty = false;
            draft.RelationshipToVictim = string.Empty;
            draft.VictimType = "Woman";
            draft.ChildMotherAbused = null;
            draft.Step = 2;
            HttpContext.Session.SetReportDraft(draft);
            return RedirectToAction(nameof(Index), new { step = 2 });
        }

        draft.WithinBarangay = withinBarangay is "yes" or "no" or "unsure" ? withinBarangay : "yes";
        draft.IsThirdParty = settings.AllowThirdPartyReports && isThirdParty;
        draft.RelationshipToVictim = relationshipToVictim?.Trim() ?? string.Empty;
        draft.VictimType = victimType is "Woman" or "Child" or "Other" ? victimType : "Woman";
        draft.ChildMotherAbused = draft.VictimType == "Child" ? childMotherAbused : null;
        draft.Step = 1;
        HttpContext.Session.SetReportDraft(draft);

        if (draft.WithinBarangay != "yes")
        {
            var msg = settings.HasBarangayName
                ? $"SAGIP currently accepts reports within {settings.BarangayName} only. See the referral contacts below."
                : "SAGIP currently serves one barangay only. See the referral contacts below.";
            return RenderWizard(draft, msg);
        }
        if (draft.IsThirdParty && string.IsNullOrWhiteSpace(draft.RelationshipToVictim))
        {
            return RenderWizard(draft, "Please select how you know the person.");
        }
        if (draft.VictimType == "Child" && string.IsNullOrWhiteSpace(draft.ChildMotherAbused))
        {
            return RenderWizard(draft, "Please answer whether the child’s mother or guardian is the abused woman.");
        }

        draft.Step = 2;
        HttpContext.Session.SetReportDraft(draft);
        return RedirectToAction(nameof(Index), new { step = 2 });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Step2(
        string reportType,
        bool anonUnderstood,
        string? reporterName,
        string? contactType,
        string? contactValue,
        string? safeContactTime,
        string? coverPhrase,
        bool contactConsent,
        bool victimContactConsent,
        string? victimName,
        string? victimContactType,
        string? victimContactValue,
        string? victimSafeContactTime,
        string navAction)
    {
        var settings = Store.GetSettings();
        var draft = HttpContext.Session.GetReportDraft() ?? new ReportWizardDraft();

        if (navAction == "prev")
        {
            draft.Step = 1;
            HttpContext.Session.SetReportDraft(draft);
            return RedirectToAction(nameof(Index), new { step = 1 });
        }

        if (navAction == "skip")
        {
            draft.ReportType = "Anonymous";
            draft.AnonUnderstood = true;
            draft.Step = 3;
            HttpContext.Session.SetReportDraft(draft);
            return RedirectToAction(nameof(Index), new { step = 3 });
        }

        draft.ReportType = reportType == "Identified" ? "Identified" : "Anonymous";
        draft.AnonUnderstood = anonUnderstood;
        draft.ReporterName = reporterName?.Trim() ?? string.Empty;
        draft.ContactType = contactType == "Email" ? "Email" : "Phone";
        draft.ContactValue = contactValue?.Trim() ?? string.Empty;
        draft.SafeContactTime = safeContactTime?.Trim() ?? string.Empty;
        draft.CoverPhrase = coverPhrase?.Trim() ?? string.Empty;
        draft.ContactConsent = contactConsent;
        draft.VictimContactConsent = victimContactConsent;
        draft.VictimName = victimName?.Trim() ?? string.Empty;
        draft.VictimContactType = victimContactType == "Email" ? "Email" : "Phone";
        draft.VictimContactValue = victimContactValue?.Trim() ?? string.Empty;
        draft.VictimSafeContactTime = victimSafeContactTime?.Trim() ?? string.Empty;
        draft.Step = 2;
        HttpContext.Session.SetReportDraft(draft);

        if (draft.ReportType == "Anonymous")
        {
            if (!draft.AnonUnderstood)
            {
                return RenderWizard(draft, "Please confirm that you understand what staying anonymous means.");
            }
        }
        else
        {
            if (string.IsNullOrWhiteSpace(draft.ReporterName)
                || string.IsNullOrWhiteSpace(draft.ContactValue)
                || string.IsNullOrWhiteSpace(draft.SafeContactTime))
            {
                return RenderWizard(draft, "Please fill in your name or nickname, safe number/email, and safe time.");
            }
            if (draft.ContactType == "Email" && !Regex.IsMatch(draft.ContactValue, @"^[^\s@]+@[^\s@]+\.[^\s@]+$"))
            {
                return RenderWizard(draft, "Please enter a valid email address.");
            }
            if (draft.ContactType == "Phone" && !Regex.IsMatch(draft.ContactValue, @"^[\d\s+\-()]{7,}$"))
            {
                return RenderWizard(draft, "Please enter a valid phone number.");
            }
            if (settings.RequireContactConsent && !draft.ContactConsent)
            {
                return RenderWizard(draft, "Please grant permission for the VAWC desk to contact you.");
            }
            if (draft.IsThirdParty && draft.VictimContactConsent && string.IsNullOrWhiteSpace(draft.VictimContactValue))
            {
                return RenderWizard(draft, "Please enter the victim's contact number or email, or uncheck separate victim contact.");
            }
        }

        draft.Step = 3;
        HttpContext.Session.SetReportDraft(draft);
        return RedirectToAction(nameof(Index), new { step = 3 });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Step3(
        string? incidentDescription,
        string? incidentDate,
        string? incidentLocation,
        string? offenderRelationship,
        string? childrenInvolved,
        string? attachedLogEntriesJson,
        bool logAttachmentConsent,
        string navAction)
    {
        var draft = HttpContext.Session.GetReportDraft() ?? new ReportWizardDraft();
        draft.IncidentDescription = incidentDescription?.Trim() ?? string.Empty;
        draft.IncidentDate = incidentDate?.Trim() ?? string.Empty;
        draft.IncidentLocation = incidentLocation?.Trim() ?? string.Empty;
        draft.OffenderRelationship = offenderRelationship?.Trim() ?? string.Empty;
        draft.ChildrenInvolved = childrenInvolved is "Yes" or "No" or "Skip" ? childrenInvolved : "Skip";
        draft.LogAttachmentConsent = logAttachmentConsent;
        draft.AttachedLogEntriesJson = attachedLogEntriesJson;

        if (!string.IsNullOrWhiteSpace(attachedLogEntriesJson))
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<List<AttachedLogSnapshot>>(attachedLogEntriesJson, JsonOptions);
                draft.AttachedLogEntries = parsed ?? [];
            }
            catch
            {
                draft.AttachedLogEntries = [];
            }
        }
        else
        {
            draft.AttachedLogEntries = [];
        }

        if (navAction == "prev")
        {
            draft.Step = 2;
            HttpContext.Session.SetReportDraft(draft);
            return RedirectToAction(nameof(Index), new { step = 2 });
        }

        draft.Step = 3;
        HttpContext.Session.SetReportDraft(draft);

        if (string.IsNullOrWhiteSpace(draft.IncidentDescription))
        {
            return RenderWizard(draft, "Please share a brief note about what happened so the desk can review it.");
        }

        if (draft.ReportType == "Identified" && draft.AttachedLogEntries.Count > 0 && !draft.LogAttachmentConsent)
        {
            return RenderWizard(draft, "Please confirm consent to attach your selected notebook entries.");
        }

        draft.Step = 4;
        HttpContext.Session.SetReportDraft(draft);
        return RedirectToAction(nameof(Index), new { step = 4 });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Submit(string? honeypot)
    {
        var draft = HttpContext.Session.GetReportDraft();
        if (draft == null)
        {
            return RedirectToAction(nameof(Index));
        }

        if (!string.IsNullOrWhiteSpace(honeypot))
        {
            draft.Honeypot = honeypot;
        }

        var result = Store.SubmitReport(draft);
        if (!result.Ok)
        {
            return RenderWizard(draft, result.Error ?? "We could not save your report. Please try again.");
        }

        HttpContext.Session.SetReportDraft(null);
        HttpContext.Session.SetLastSubmitted(result);
        return RedirectToAction(nameof(Received));
    }

    [HttpGet]
    public IActionResult Received()
    {
        PopulatePublicViewData("report");
        var last = HttpContext.Session.GetLastSubmitted();
        if (last == null)
        {
            return RedirectToAction("Index", "Home");
        }

        return View(new ReportReceivedViewModel
        {
            Result = last,
            Settings = Store.GetSettings(),
        });
    }

    private IActionResult RenderWizard(ReportWizardDraft draft, string? error)
    {
        PopulatePublicViewData("report");
        return View("Index", new ReportWizardViewModel
        {
            Draft = draft,
            Settings = Store.GetSettings(),
            ReferralContacts = Store.GetSupportContacts().Where(c => c.IsActive && c.PublicationStatus != "Draft").Take(3).ToList(),
            ErrorMessage = error,
        });
    }
}
