using Microsoft.AspNetCore.Mvc;
using Sagip.Models;
using Sagip.Services;

namespace Sagip.Controllers;

public class StatusController(ISagipStore store) : SagipControllerBase(store)
{
    [HttpGet]
    public IActionResult Index(string? code = null, bool confirmWithdraw = false)
    {
        PopulatePublicViewData("status");

        var effectiveCode = string.IsNullOrWhiteSpace(code) ? "K7QM-4XD2-9WTR" : code.Trim().ToUpperInvariant();
        var (seg1, seg2, seg3) = SplitCode(effectiveCode);

        var failed = HttpContext.Session.GetFailedLookupCount();
        var result = Store.LookupStatus(effectiveCode, ref failed);
        HttpContext.Session.SetFailedLookupCount(failed);

        return View(new CheckStatusViewModel
        {
            Settings = Store.GetSettings(),
            Seg1 = seg1,
            Seg2 = seg2,
            Seg3 = seg3,
            SearchedCode = effectiveCode,
            Result = result,
            WithdrawnBanner = TempData["WithdrawnBanner"] as string,
            ConfirmWithdraw = confirmWithdraw,
        });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult Lookup(string? seg1, string? seg2, string? seg3)
    {
        var s1 = CleanSeg(seg1);
        var s2 = CleanSeg(seg2);
        var s3 = CleanSeg(seg3);
        var fullCode = $"{s1}-{s2}-{s3}";

        return RedirectToAction(nameof(Index), new { code = fullCode });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public IActionResult WithdrawConsent(string searchedCode)
    {
        var res = Store.WithdrawContactConsent(searchedCode);
        if (res.Ok)
        {
            TempData["WithdrawnBanner"] = "Contact consent has been withdrawn. No further contact will happen, and your report stays open.";
        }
        return RedirectToAction(nameof(Index), new { code = searchedCode });
    }

    private static string CleanSeg(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var chars = raw.Trim().ToUpperInvariant().Where(char.IsLetterOrDigit).Take(4).ToArray();
        return new string(chars);
    }

    private static (string, string, string) SplitCode(string code)
    {
        var clean = new string(code.ToUpperInvariant().Where(char.IsLetterOrDigit).Take(12).ToArray());
        var s1 = clean.Length >= 4 ? clean[..4] : clean;
        var s2 = clean.Length >= 8 ? clean[4..8] : (clean.Length > 4 ? clean[4..] : string.Empty);
        var s3 = clean.Length > 8 ? clean[8..] : string.Empty;
        return (s1, s2, s3);
    }
}
