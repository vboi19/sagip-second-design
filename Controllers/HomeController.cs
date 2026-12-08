using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public class HomeController(ISagipStore store) : SagipControllerBase(store)
{
    public IActionResult Index()
    {
        var staff = GetAuthenticatedStaff(out _);
        if (staff != null) return RedirectToStaffWorkspace(staff);

        PopulatePublicViewData("home");
        return View(new HomeViewModel
        {
            Language = CurrentLanguage,
            Settings = Store.GetSettings(),
            PrivacyAcknowledged = HttpContext.Session.GetPrivacyAcknowledged(),
        });
    }

    public IActionResult Urgent()
    {
        PopulatePublicViewData("urgent");
        var settings = Store.GetSettings();
        var contacts = Store.GetSupportContacts();

        var deskContact = contacts.FirstOrDefault(c => c.ReceivesSagipReports);
        // Bug fix: match police/pnp/wcpd across OfficeNameEn and CategoryEn so sc-2 resolves properly
        var policeContact = contacts.FirstOrDefault(c =>
            c.OfficeNameEn.Contains("pnp", StringComparison.OrdinalIgnoreCase)
            || c.OfficeNameEn.Contains("police", StringComparison.OrdinalIgnoreCase)
            || c.CategoryEn.Contains("police", StringComparison.OrdinalIgnoreCase)
            || (c.GuidanceEn?.Contains("wcpd", StringComparison.OrdinalIgnoreCase) ?? false));
        var socialContact = contacts.FirstOrDefault(c =>
            c.OfficeNameEn.Contains("social", StringComparison.OrdinalIgnoreCase)
            || c.CategoryEn.Contains("social", StringComparison.OrdinalIgnoreCase));

        return View(new UrgentDangerViewModel
        {
            Language = CurrentLanguage,
            Settings = settings,
            DeskPhone = deskContact?.Phone ?? settings.DeskContact,
            PolicePhone = policeContact?.Phone ?? "(02) 8555-0101",
            SocialPhone = socialContact?.Phone ?? "(02) 8555-0102",
        });
    }

    [HttpGet]
    public IActionResult Privacy(bool thirdParty = false, bool proceed = true)
    {
        PopulatePublicViewData("privacy");
        return View(new PrivacyNoticeViewModel
        {
            Settings = Store.GetSettings(),
            PrivacyAcknowledged = HttpContext.Session.GetPrivacyAcknowledged(),
            ProceedToReport = proceed,
            ThirdParty = thirdParty,
        });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult AcknowledgePrivacy(bool accepted, bool thirdParty = false)
    {
        if (!accepted)
        {
            TempData["Error"] = "Please confirm that you have read the privacy notice (RA 10173).";
            return RedirectToAction(nameof(Privacy), new { thirdParty });
        }

        HttpContext.Session.SetPrivacyAcknowledged(true);
        return RedirectToAction("Index", "Report", new { thirdParty });
    }

    public IActionResult Rights(int topic = 1)
    {
        PopulatePublicViewData("rights");
        ViewData["PrivacyAcknowledged"] = HttpContext.Session.GetPrivacyAcknowledged();
        ViewData["Topic"] = Math.Clamp(topic, 1, 4);
        return View(Store.GetSettings());
    }

    public IActionResult Contacts(string category = "All", string query = "")
    {
        PopulatePublicViewData("contacts");
        var vm = Store.BuildDirectoryViewModel(CurrentLanguage, category, query, embedded: false, formAction: "/Home/Contacts");
        return View(vm);
    }

    public IActionResult Notebook()
    {
        PopulatePublicViewData("notebook");
        return View(Store.GetSettings());
    }

    public IActionResult Accessibility()
    {
        PopulatePublicViewData("accessibility");
        return View(Store.GetSettings());
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult SetLanguage(string lang, string? returnUrl)
    {
        HttpContext.Session.SetLanguage(lang);
        if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl))
        {
            return LocalRedirect(returnUrl);
        }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult QuickExit()
    {
        HttpContext.Session.Clear();
        return RedirectToAction(nameof(Bulletin));
    }

    [HttpGet]
    public IActionResult Bulletin()
    {
        HttpContext.Session.Clear();
        return View();
    }

    public IActionResult Error()
    {
        PopulatePublicViewData("home");
        return View();
    }
}
