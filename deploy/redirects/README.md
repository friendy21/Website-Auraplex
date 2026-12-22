# Old-domain redirects → www.auraplex.info

`auraplex.com.my` and `autolabellermalaysia.com` still rank for
"labelling machine Malaysia" with copies of our content. Google splits the
ranking between them and this site. A permanent (301) redirect from every
old page to its matching new page hands that ranking to www.auraplex.info.

| File | What it is |
|---|---|
| `cloudflare-bulk-redirects.csv` | 162 redirect rules, ready to import into Cloudflare Bulk Redirects (no header row, Cloudflare's column order). |
| `coverage.csv` | Every page listed in the two old sites' sitemaps (387) and where it will land, for checking by eye. |

Every rule matches `www.` and the bare domain, and every path under it.
Cloudflare uses the most specific match. So `/showproducts/productid/4788349/…`
goes to the AR220 page. Anything not listed falls back to the nearest
section, or to the home page.

## Before you start

**The new site must be live first.** The targets, such as
`/en/products/labelling-machines`, only exist after the current `main` is
deployed. Turn the redirects on only once that deploy works.

## autolabellermalaysia.com (Wix, DNS already on Cloudflare)

1. In Cloudflare, open the `autolabellermalaysia.com` zone → **DNS**. Set
   the records for `autolabellermalaysia.com` and `www` to **Proxied**
   (orange cloud). Today they are DNS-only, so visitors go straight to Wix
   and Cloudflare never sees the request.
2. Create the redirect list and rule. See the steps under "Both domains"
   below.
3. After checking the redirects work, you can end the Wix **site plan**.
   If Wix is also where the domain is registered, keep the domain
   registration.

## auraplex.com.my (Onesync / Newpages, DNS at newpages.us)

1. **Email check first.** The domain's mail record (MX) points at
   `auraplex.com.my` itself, which is the Onesync server `110.74.164.59`.
   If anyone uses an `@auraplex.com.my` mailbox, it lives there.
2. In the same Cloudflare account as auraplex.info, **add
   `auraplex.com.my` as a site** (Free plan is fine). Cloudflare copies the
   existing DNS records. Check that the MX record and any TXT/SPF records
   came across.
3. **Keep mail working.** The bare domain will be proxied for the
   redirects, and a proxied record cannot receive mail. So:
   - add `mail.auraplex.com.my` → A `110.74.164.59`, **DNS only** (grey cloud)
   - change the MX record to point to `mail.auraplex.com.my`
   - proxy only `auraplex.com.my` and `www`
4. **Change the nameservers** to the two Cloudflare ones shown in the
   dashboard. Do this wherever the domain is registered; for a `.com.my`
   bought with the Onesync site, that is usually Newpages/Onesync.
5. Keep the Onesync account until you're sure email has moved or isn't
   needed. Then end the website part.

`auraplex.onesync.my` is a subdomain Onesync owns, so we can't redirect
it. Ask Onesync to switch it off, or it goes away when the Onesync site
ends.

## Both domains: the redirect list (one list covers both)

1. Cloudflare → **Bulk Redirects** (account-level Rules). Create a
   **list** of type Redirect, and import `cloudflare-bulk-redirects.csv`.
2. Create a **Bulk Redirect rule** that uses that list, and deploy it.
3. Test from PowerShell. Each command should show `301` and a
   `location: https://www.auraplex.info/...` line:

   ```powershell
   curl.exe -sI https://www.auraplex.com.my/showproducts/productid/4788349/ar220/
   curl.exe -sI https://www.autolabellermalaysia.com/top-cornerpress
   curl.exe -sI https://auraplex.com.my/
   ```

## Then tell Google

1. In Search Console, add both old domains as **Domain properties**. The
   DNS TXT check is quick once they're on Cloudflare.
2. From each old property, run **Settings → Change of address** to
   `https://www.auraplex.info`.
3. Keep the redirects running for at least a year, ideally for good.

## Pages with no equal on the new site yet

These are redirected to the closest page. Each would rank better as a
real page here:

- **8 how-to articles on auraplex.com.my**, e.g. "What is a labelling
  machine and how does it work?", "How to choose the right labelling
  machine", "Automatic vs semi-automatic", "Labelling machine vs label
  applicator".
- **2026 news:** MIMF 2026, Poultry Asia 2026, UPM Career Fair 2026
  (→ `/en/news`).
- **7 packaging machines and 3 coding printers** not in the new catalogue
  (→ packaging filter or `/en/products`): carton sealer, capping, vacuum,
  induction, L-bar + shrink tunnel, carton erector, liquid filling, TIJ,
  TTO, UV laser.
- **Wix pages with no single matching machine** (→ labelling-machines
  page): 1-side sealing, 2-side sealing, smart rectangular, tamping,
  diagonal, top & side, wrap-around.
