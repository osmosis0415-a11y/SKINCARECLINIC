# DEV_NOTES: Skin Care Clinic app

Read this first in every coding session instead of the whole 200 KB `index.html`.

Live: https://osmosis0415-a11y.github.io/SKINCARECLINIC/ (GitHub Pages, `master` branch)
Rule: one feature per session; every release bumps the cache name in `sw.js` and adds a line to the changelog below.

## File map
| File | What it does |
|---|---|
| `index.html` | The whole staff app: PIN lock, reception queue, walk-in/QR tokens, doctor cabin, finance, settings, backup/restore, records. Global objects: `S` (state), `A` (actions), `CR` (encryption), `G` (PIN lockout), `DISK` (hard-disk folder backup), `L()` (audit log). |
| `cloudsync.js` | Firebase Realtime Database sync between clinic phones (Firebase JS SDK 8.10.1 loaded from gstatic). Default project `clinic-kiosk-a23db`. |
| `rxpad.js` | Prescription pad, Rx templates, Rx print/PDF. |
| `printview.js` | Print preview window used by tokens, Rx and reports. |
| `mailbackup.js` | One-tap email backup + Apps Script automatic daily email (`docs/apps-script/Code.gs`). |
| `status.html` | Public patient token-status page. Shows token numbers only, never names. Reads `pub/<clinic>`. |
| `privacy.html` | Bilingual privacy notice (DPDP Act 2023), printable for the reception wall. |
| `404.html` | Page-not-found for GitHub Pages. |
| `rxdock.js` | Docked Rx pad (laptop/tablet ≥1000 px, Doctor/Admin, Reception screen): pad pinned on the right, always shows the patient in the cabin (`S.act`); Call Next loads the next patient; typed-but-unsaved Rx kept as in-memory drafts (chips); Full screen / Hide pad (localStorage `scc_rxdock`). Wraps `render()` and `A.rx()`. Uses `RxPad.open(p,seed,existing,{dock:el})`. API `RxDock.sync/dirty/hide/show/reopen`. |
| `peddose.js` | Child dose helper for the Rx pad (hooks `RxPad.onDraw`). Shows when age < 18 y or weight < 40 kg: pick a derm drug → dose by mg/kg, weight band or age → mL / tablets in Indian strengths (plus matching items from the clinic medicine list) → ＋ Add to Rx (note carries mL + Telugu). Adds a 👶 dose line / ⚠ age warning under every matching medicine row, topical age limits, fingertip-unit table. Data table `DB`, `TOP`, `FTU` at the top of the file; API `PedDose.calc/find/ageMonths`. |
| `saferefresh.js` | Safe refresh: ⟳ header button, F5/Ctrl+R/Cmd+R intercepted → saves, re-renders, reconnects Firebase, checks for an app update. Updates install only when no Rx pad/dialog is open, then reopen the same screen (sessionStorage `scc_restore`). Warns before closing the tab with an unsaved Rx. Ctrl+Shift+R = full reload. API `SafeRefresh.soft()`, `.applyUpdate()`. |
| `kioskmode.js` | Kiosk lock per device (Admin portal → 🔒 Kiosk lock, localStorage `scc_kiosk`). For Doctor/Reception logins (Admin never restricted): full screen + "Tap to continue" cover, Keyboard Lock API on laptops (Esc/Alt+Tab/Win key), Back trapped (closes dialogs instead), external links / window.open / navigator.share blocked, browser shortcuts and long-press menu blocked, wake lock (`scc_kiosk_wake`), leaving the app logged to the clinic log. Exit: Admin portal or 5 quick taps on the clinic logo / PIN title → Admin PIN (`chk('pin')`, counts toward lockout). Setup dialog explains Android App pinning, iOS Guided Access, Windows kiosk account. API `Kiosk.on/setup/enable/exit/full`. |
| `learn.js` | Learning from this clinic's own daily use (on-device only): usual Rx for a diagnosis (meds in ≥40% of past Rx with that dx, ≥3 Rx), usual strength/dose/duration per medicine (≥2 uses), learned minutes per patient (median call→complete, last 14 days, ≥20 visits) on Reception. Admin portal → 🧠 Learning toggles (localStorage `scc_learn`). Chains `RxPad.onDraw` after peddose. Read-only on patient data. API `Learn.*`. Same file as NEWCLINIC. |
| `rxsafety.js` | Rx safety checks (off until Admin portal → 🛡 Rx safety checks, localStorage `scc_rxsafe` {on, ask}). Chains `RxPad.onDraw` (marker `_rxs`). Card above medicines: allergy vs drug groups, same drug/group twice, steroid flags (potency tag; steroid with fungal/scabies/acne dx, combo creams, strong steroid on face, super-potent >14 d, oral steroid >14 d without taper), antibiotic flags (oral without bacterial dx, topical for acne without BPO), serious pairs, age and pregnancy-age checks. Row tags STEROID/ANTIBIOTIC. Capture-phase click on Save/Print stores `rx.sf` {st, ab, hi, n}; Print asks once if a ⛔ item is open. Admin panel: last-30-day counts. API `RxSafety.check/summary/stats/panel`. |
| `icd.js` | WHO ICD-10 codes for the diagnosis (Admin portal → 🏷 ICD-10 codes, localStorage `scc_icd` {on (default true), print (default false)}). ~115 skin/hair/nail/STI/leprosy codes in `DB` [code, title, regex, generic?]; diagnosis split on + , ; / AND WITH; specific matches win over generic. Unmatched part → picker; picks stored per term in `scc_icd_map` ('-' = no code). Chains `RxPad.onDraw` (marker `_icd`); capture click on Save/Print sets `rx.icd`. rxpad.js prints "(ICD-10: …)" after the diagnosis when `ICD.printOn()`. Admin panel: top coded diagnoses, last 30 days. API `ICD.code/terms/top/panel/db/printOn`. |
| `rxcode.js` + `rx.html` | Patient copy inside the printed Rx QR (no upload). `RxCode.link(rx,k,cfg)` → `<site>/rx.html#1.<base64url(deflate-raw(JSON array v1))>`; fragment never reaches a server. Payload carries the clinic code `k` (SCC0/SCC1) so `A.scan` still opens the record (`RxCode.isLink` → `read` → `A.rxScan(k)`). Over 900 chars: drops notes, then advice, then falls back to `k` only. rxpad prints the link QR at 32 mm, error level L, captioned "Scan to view on your phone". `rx.html` renders English + Telugu, Save as PDF, patient-copy warning. Off switch: localStorage `scc_rxlink`='off'. Needs CompressionStream (Chrome 80+, Safari 16.4+). |
| `pics.js` | Dose pictures (inline SVG, black and white): ☀ morning / ◐ noon / (evening) / ☾ night boxes with count or ✓, empty box when not taken; pill→plate = before food, plate→pill = after food; fingertip-unit line when a cream/oint/gel/lotion is on the Rx. `DosePics.html(m)`, `.ftu()`, `.slots(d)`. Used by rxpad print (Rx settings → Print dose pictures, `CFG.pics`, default on) and rx.html. |
| `place.js` | Place / village by mandal. Attaches on focus to `#spl` (walk-in/scan dialogs) and `#rxPl` (Rx pad): datalist `plcDL` (villages seen in Rx records + Nizamabad district mandals by division + outside areas), aliases, "Did you mean" (edit distance), new village → mandal picker stored in localStorage `scc_places` {VILLAGE: MANDAL}. Admin portal → 📍 Patients by area: last 30 days by mandal, steroid / oral antibiotic share via RxSafety, map unmapped places. API `Place.mandalOf/near/report/panel`. |
| `followup.js` | Follow-up call list (Stitch follow_up_call_list). From each patient's latest Rx (key: mobile, else name): due = Rx date + review days; tabs Today / Overdue (≤60 d) / This week; hides patients already in today's queue or marked Came. Big tel: Call button, Called / Came / No answer / Remind tomorrow, status on this phone (localStorage `scc_fu`). Opens from Reception quick action 📞 Follow-ups (shows due count) and the menu. API `FollowUp.open/list`. |
| `money.js` | Daily money report (Stitch daily_money_report), opened from Finance (button under Close day). OPD fees of today's completed visits + procedure payments − expenses = net; expected cash = cash income − cash expenses vs cash counted (green match / red short or extra). Expenses on this phone (localStorage `scc_exp` {date:[{what,amt,cash,at}]}). Print = one-page summary. API `Money.open/data`. |
| `procedures.js` | Procedures & packages (Stitch procedures_packages_tablet), from the menu (not shown to Reception). Per patient: procedure, area, sessions total/done with progress bar, days between sessions → next date, fee per session or package, payments (cash/UPI, feed the money report), consent print (generic English + Telugu template, doctor to review), notes. Procedure list editable (＋ Other…). Stored on this device (localStorage `scc_proc`). API `Procedures.open/payments/list`. |
| `theme.css` + `vendor/fonts/` | "Clinical Calm" theme from the Google Stitch design (design file kept by Sriram). Local fonts (SIL OFL): Lato body, Archivo headings, Noto Sans Telugu, Spline Sans Mono for codes/numbers. Loaded last on index, status, rx, privacy, 404. Colours were remapped in place (slate/sky → Stitch palette: primary #004485 / #0b5cad, ok #006d30, error #ba1a1a, warning #9b4500, bg #f9f9ff, ink #191c21, outline #c2c6d3). Radii: inputs 8, buttons/cards 12–16. Screen layouts are ported one group at a time on top of this. |
| `sw.js` | Offline cache. **Bump `C` on every release.** Add any new file to `FILES`. Accepts the message `'skip'` (skipWaiting). |
| `vendor/` | Local copies of html5-qrcode, jsPDF, qrcodejs, icons, dialogs (Swal-like, classes `sw-pop`, `sw-ok`, `sw-no`), font. |
| `docs/firebase-database-rules.json` | Database security rules. Paste into Firebase → Realtime Database → Rules. |
| `docs/NEW_CLINIC_SETUP.md`, `docs/EMAIL_BACKUP_SETUP.md` | Setup guides. |
| `.github/workflows/uptime.yml` | Free downtime alert every 30 min; opens a `downtime` issue (GitHub emails the owner). |

## Security model
- Patient data on each phone is encrypted (AES-GCM; key wrapped with PBKDF2 250k from PIN / finance password / recovery code).
- 5 wrong PINs → timed lockout that grows.
- Backups are encrypted; they open with the finance password or recovery code.
- Firebase rules: only approved UIDs under `allowed` can read/write their clinic; `pub` is public read (token numbers only).
- `index.html` has a Content-Security-Policy meta tag. If you add a new outside service, add its domain there, or it will be blocked.
- All pages are `noindex` (kept out of Google).

## Test before every push
Headless Chrome at 360 px: first-time setup → walk-in → token slip → backup → restore on a fresh profile. No console errors, no CSP violations.

## Changelog
- **clinic-v95 (15 Dec 2026):** Daily money report (money.js) and Procedures & packages (procedures.js).
- **clinic-v94 (15 Dec 2026):** Follow-up call list (followup.js).
- **clinic-v93 (15 Dec 2026):** Token cards in pure black and white (Stitch printable_token_cards_b_w): black token numbers in Archivo and larger, outlined 1st/2nd visit badges, black session strip, no coloured fills or accents (theme.css, applies to preview and print). Printed Rx: ICD-10 code in a boxed monospace tag.
- **clinic-v92 (15 Dec 2026):** Patient Rx copy (rx.html) rebuilt to the Stitch design: header with Read-only pill, amber notice, doctor card, patient + diagnosis card with ICD-10 pill, numbered medicines with dose pictures and Telugu line, opinion, advice, review date card, sticky Save as PDF bar; print hides the bars.
- **clinic-v91 (15 Dec 2026):** Walk-in and scan registration dialogs (Stitch): English + Telugu labels above Mobile, Name, Age·Sex, Place, Visit type, Print style; visit type as two big buttons (hidden #sv select stays the source of truth); returning-patient note as a green chip. Done by a MutationObserver script that decorates any .sw-pop containing #sph1; dialog code unchanged.
- **clinic-v90 (15 Dec 2026):** Admin portal as grouped tiles (Clinic / Devices & security / Data / Smart features / more): the original first grid is kept as hidden collector `#admAll` (modules still append to `#set .grid`) and a sorter moves tiles into `#admG` groups; Backup, Restore, Token card designs tiles and Start fresh button added. Finance rebuilt: header + Lock, Collected / Seen / Tokens / No-shows / Avg time tiles, fee settings card, Today's visits with CSV/PDF, Close day card, audit log.
- **clinic-v89 (15 Dec 2026):** PIN lock rebuilt (Stitch): lock icon, English/Telugu title, PIN dots, on-screen keypad 0-9 / Clear / ⌫ (on touch phones the system keyboard is suppressed: #pin readonly, inputmode none), physical keyboard still works on laptops, lockout message in a red box, Unlock + Forgot PIN. #pin, #lkd, #lkm ids unchanged; A.pinDots().
- **clinic-v88 (15 Dec 2026):** Patient token status page (status.html) rebuilt to the Stitch design: header with Live/Reconnecting/Offline pill, hero "Now going in" with 96px token and session pill, "Your token" card with Ahead / About wait / Waiting today tiles, colour status banners (wait blue, near amber, turn green pulse, passed/done grey/green), Alert toggle (now also turns off), last token per session, session chips on token entry, offline notice with last update time, Sunlight mode (localStorage scc_sun). Data feed and Firebase logic unchanged.
- **clinic-v87 (15 Dec 2026):** Reception + scanner rebuilt to the Stitch layout: compact quick actions (Register filled, Scan outline), Now serving card (left-aligned token, name/age/session pill, Call next full width, Write Rx tonal, No show / Late / Complete), queue rows (token box, name, meta line, session pill, flags, text buttons Call/Rx/Slip/Late + Cancel in red; minimal-mode classes kept), Today's prescriptions rows with Edit/Print, scanner dark card with caption, Snap/Upload + Type token, Torch button when the camera supports it (A.torch). New helper sesTag(tokenNo). Styles in theme.css.
- **clinic-v86 (15 Dec 2026):** New theme from the Stitch design (theme.css, local fonts, palette remap in all pages and modules, flat quick actions, Call next in primary blue, Complete in green). Layout per screen still to come.
- **clinic-v85 (15 Dec 2026):** Dose pictures on the printed Rx and patient copy (pics.js; Rx settings switch, on by default) + fingertip-unit line for creams; Place by mandal (place.js): suggestions, spelling fix, mandal picker for new villages, Admin 📍 Patients by area.
- **clinic-v84 (15 Dec 2026):** Patient copy in the Rx QR (rxcode.js, rx.html): patient scans the printed QR to view the prescription (English + Telugu, save as PDF); data lives only in the QR link fragment, nothing uploaded; clinic scanner reads the same QR. QR printed 32 mm, level L.
- **clinic-v83 (15 Dec 2026):** ICD-10 codes (icd.js): codes shown under the diagnosis, picker for unknown terms (remembered), saved as `rx.icd`, optional print after the diagnosis; Admin panel with top diagnoses of the last 30 days.
- **clinic-v82 (15 Dec 2026):** Rx safety checks (rxsafety.js), off by default: allergy cross-check, duplicates, steroid and antibiotic tags and flags, serious drug pairs, age/pregnancy-age reminders, one confirm before printing a ⛔ item; tags saved as `rx.sf`; Admin panel with last-30-day steroid/antibiotic counts.
- **clinic-v81 (10 Dec 2026):** Rx settings: ⬆ Load clinic sets (data/clinic-sets.json, from the fill-in sheet: 13 sets, 34 medicines), ⬆ Import from sheet (paste cells or CSV; parseTable/importRows/mergeSets in rxpad.js, header row needs Diagnosis + Generic name), ⬇ Export sets CSV. Applying a set now also adds its Advice line (was skipped before).
- **clinic-v80 (10 Dec 2026):** Rx print: for female patients with ISOTRETINOIN on the prescription, a boxed line "AVOID PREGNANCY DURING AND FOR 6 MONTHS AFTER STOPPING ISOTRETINOIN TREATMENT." prints after Advice (replaces the rubber stamp; skipped if advice already contains it). isoWarn() in rxpad.js.
- **clinic-v79 (10 Dec 2026):** Rx pad: "Opinion advised (referral)" field `rx.op` with quick buttons (DENTAL, ENT, PHYSICIAN…); prints "Opinion advised: X OPINION"; a prescription with only an opinion and no medicine can print.
- **clinic-v78 (10 Dec 2026):** Pre-printed pad options in Rx settings: `handPt` (name/age/sex/date written by hand, patient line not printed) and `handSg` (pad has its own signature space, signature block not printed). Only apply when Header = Body only.
- **clinic-v77 (10 Dec 2026):** Print opens the browser's own print preview directly (real pages) instead of the app's long scrolling preview. Old preview: localStorage `scc_pv`='app' (PrintView.setMode('app')).
- **clinic-v76 (10 Dec 2026):** learning from daily use (learn.js): usual Rx per diagnosis, usual doses, learned waiting time on Reception.
- **clinic-v56 (26 Nov 2026):** kiosk lock (kioskmode.js): keeps staff inside the app on a device; Admin portal button; device pinning guide.
- **clinic-v55 (19 Nov 2026):** child dose helper (peddose.js): 40 oral derm drugs (antihistamines, antibiotics, antifungals, antivirals, ivermectin, steroids/immune drugs, propranolol, zinc, analgesics) with weight-based doses and Indian strengths; topical age limits; rxpad.js gained the `RxPad.onDraw` hook.
- **clinic-v51 (19 Nov 2026):** docked Rx pad for the doctor's laptop (rxdock.js); rxpad.js gained a dock mode; auto-lock and safe refresh wait while a prescription is unsaved.
- **clinic-v50 (19 Nov 2026):** safe refresh (saferefresh.js): refresh on the laptop without losing an open prescription, search or screen; app updates wait until the Rx is finished; update banner uses it too.
- **clinic-v49 (19 Nov 2026):** referrer policy no-referrer → strict-origin, so the Firebase key website lock keeps working (sends only the site name, never the full link).
- **clinic-v48 (19 Nov 2026):** launch hardening: noindex, CSP, no-referrer, privacy notice, 404, a11y labels, global error log (`scc_errlog` + audit log), removed fake default phone; uptime workflow; this file. Backup → restore tested end to end.
- **clinic-v47 (19 Nov 2026):** UX pass 1: contrast, tap sizes, compact phone header, cancel-token confirm, hide backup banner for the day.
- **clinic-v46 (18 Nov 2026):** daily email backup (one-tap share + Apps Script).

## Adding a device by QR (Nov 2026)
New devices join only by scanning the one-time QR from Admin → 📲 Add a new device (QR).
- The Admin phone (cloud sync on) checks the cloud password, then writes `pair/<random id>` = {c, i, exp}:
  the cloud email + password, AES-GCM encrypted with a random 256-bit key. Valid 5 minutes.
- The key is only in the QR, after `#` (never sent to a server). Without the QR the database entry is unreadable.
- The new device reads `pair/<id>` (public read of that one id only; the list is not readable), decrypts,
  signs in, fetches the clinic logins, and deletes the entry, so a QR works once. The Admin phone shows "✅ Device joined".
- The cloud password is kept on the Admin phone encrypted with the clinic data key (`S.cpw`) so the QR appears at once next time.
- Needs the `pair` rule in docs/firebase-database-rules.json published in Firebase → Realtime Database → Rules.

## Start fresh and prescriptions (Nov 2026)
- Bug: after 🧹 Start fresh, today's prescriptions came back because the cloud copies (rxs/<clinic>/r) were downloaded again.
- Now: prescriptions with ts <= S.wipeAt are ignored everywhere (local load, cloud download, live updates) via rxLive()
  and the rxIn/rxStart filters. Records restored from a backup on purpose are marked rs:1 and kept.
- Start fresh overwrites each cloud copy up to the wipe with {ts, del:true} (the rules refuse deleting records newer than
  45 days). The Admin phone also does this on connect for any earlier wipe.
- The Start fresh dialog now counts prescriptions correctly and says the cloud security log is kept.
