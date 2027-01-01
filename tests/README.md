# Automated checks

The site-specific visual rules are documented in [the design guide](../docs/design-guide.md).
`info-typography-interactions.mjs` checks course years and project status badges against
the shared .85rem/500 sans-serif information style, normal letter spacing, unchanged
values and status colors, KO/EN switching, 320/390/768/1280px viewports, and CSS
root-font enlargement (16/24/32px and restoration). This is separate from the native
browser font-preference checks below; neither is physical mobile OS zoom.

`.github/workflows/checks.yml` runs on pushes, pull requests and manual dispatch with read-only
repository permissions and no persisted checkout credentials, deployment step,
or repository secrets. Publishing integration tests create their own temporary
repositories and local bare remotes; they never publish this checkout.

### Selection and diagnostics

CI always checks syntax, routing, news, publishing safeguards, vendor notices,
font coverage/checksums and Home actions. The `basic` browser group checks the
mobile menu and the data dependencies, visible content, language switch and
mobile width of every page, including a nested 404 with native keyboard Skip.
`tools/check-plan.mjs` combines all changes from the pre-push SHA or PR base to
the tested HEAD. Both old and new paths count on rename. Shared JS/CSS, unknown
paths, missing or empty comparisons and **Actions → Site checks → Run workflow**
select all groups. `tools/run-browser-checks.mjs` also defaults to all groups.

GitHub runs the page checks on one worker and schedules separate `simulator`
and `layout` workers only if those groups are selected. Shared suites run once,
on `pages`. Failure in one worker does not cancel the others. Each worker must
pass, and failures are included in the workflow annotations. Locally, leave
`CHECK_WORKER` unset to run the full selection or set it to a single scheduled
worker name to reproduce that job with the same `CHECK_GROUPS`.

| Changes | Additional coverage |
| --- | --- |
| `data/news.js` | dated news links and arrow policy |
| Publications data and CV PDF | search, filters, profiles, member cards, citations and links |
| Members data | cards, contact details, byline aliases and publication filters |
| Gallery data/photos | gallery filters, lightbox, gestures, keyboard, shared chips |
| Teaching, projects, Contact | relevant labels, links, language and typography |
| Research simulator, vendor and apparatus code | numerical and assembly tests, controls, WebGL, fallback and camera framing |
| Layout changes and full runs | contrast, text enlargement, print and responsive layout |

The runner prints per-suite totals, individual failures and the overall count.
GitHub's job summary shows the selection and browser results. A failed assertion,
browser error or empty suite fails the job. The full run includes the real
`browser-checks.html` harness in headless Chromium. It checks gallery strip endpoint focus, album-specific
button names, and reduced-motion scrolling. `lightbox-interactions.mjs` uses
native double/triple clicks and touch input, compares decoded screenshots before
and after rapid navigation (at most one level in 1% of channels, with a deliberate
darkening as a negative control), and exercises delayed/failed image loads, Retry,
and close-during-load cleanup. Network failures in its image fixtures are
intentional; unexpected page errors still fail the checks.

Native interaction checks also cover mobile-menu keyboard and mixed pointer/keyboard
navigation, language selection across reloads, page navigation and same-document
Back/Forward (Research anchors, Skip and Gallery year hashes), and simulator
radio-group keys. Simulator state checks cover pause/history preservation across
panel changes, conditional playback resumption, Replay, parameter changes and
reduced motion. Document visibility changes are simulated in these checks; they
do not certify physical browser-tab switching. Slider checks compare displayed physical
values/units with accessible value text, including keyboard changes and mode resets.

`news-archive-interactions.mjs` checks the persistent Home archive link, historical news, future-date exclusion, year groups, incremental loading, bilingual controls and Gallery album/photo references. Fixtures cover old-year photos linked from a current announcement, missing targets, lazy-loaded albums, year-filter changes, reload, Back/Forward and native keyboard focus. Production news content is not changed by these fixtures. `runHistoricalNewsChecks` also verifies the real 2024/2022 award records, year groups and original certificate links in KO/EN at 320/1280px, including native keyboard focus and the existing lightbox.

`news-links-interactions.mjs` checks shared inline news badge sizing, decorative destination arrows (internal → / external ↗), keyboard order and available-space wrapping on Home and the archive in KO/EN at 320/375/768/1100/1280px. The 1100px Korean case guards against `text-wrap: pretty` moving both article links despite room for the first. The same checks accept an enlarged CSS root size for focused verification. It also verifies the dated research announcement in KO/EN
at mobile/desktop widths: original article URL, publication DOI filter, inline rounded badges within the article line height,
keyboard navigation, language switching, and a single matching paper after reload.
The browser clock is fixed so the announcement remains testable after expiry.

Publication checks cover title/author/venue/DOI search, combined type/year filters,
result announcements, empty/reset states, safe query rendering and URL restoration.
Research checks cover native section-link navigation, focus, deep links and
contextual routes to Publications and Contact. Both include narrow-screen checks.
Research section chips also check Gallery-style transparent surfaces, readable labels, absence of arrows,
keyboard focus and viewport fit in KO/EN at 320, 360, 768 and 1280px.
Publication URLs use `q`, `type` (`journal`, `conference`, `domestic`, `all`) and
`year`. Initial selection and Reset use All. An explicitly chosen type remains
selected while typing and after reload. Reset removes only these publication
parameters; unrelated parameters and the fragment are preserved.
Recognized advisor and member names (Korean, English and verified citation initials)
must each match a single author. The exact tokens `Hinf` and `H-infinity` match `H∞`.
Other whitespace-separated words must all match across title, authors, venue
or DOI, ignoring case. Bare DOIs, `doi:` prefixes and DOI resolver URLs are
supported; the original query remains in the input and URL. It does not add fuzzy
or quoted-phrase syntax. Checks cover highlights across author-formatting
boundaries, immediate visibility after search updates, editing-session history,
and print-only query/type/year summaries.
Compact-layout checks cover KO/EN at 320, 390, 768 and 1280px: search/result placement,
native control order, 44px targets, clipping, and attributed Scholar/ORCID links.
`accessibility-interactions.mjs` checks actual text contrast with axe-core on all
seven main pages in KO/EN at 320 and 1280px. A current-date news fixture keeps
announcement contrast covered after real news expires. The same pages are checked
in print media for a removed navigation slot and restored screen navigation.
Axe is injected only by the test runner, never loaded by the published pages.
Automated contrast checks do not replace manual accessibility review.
`site-improvements-interactions.mjs` checks verified news-name aliases with year/language/reload, responsive Gallery thumbnails at phone/desktop widths and DPR 1/3 while retaining full-size lightbox sources, and Contact details/Home navigation with JavaScript disabled, either data/common script blocked, or the common script delayed. Contact fallback values are compared with `data/site.js` through a normally loaded reference page.
`contact-members-language-interactions.mjs` checks single-language names/address,
Contact labels/office/lab/department, advisor affiliation, degrees, role and thesis
labels, portrait alternatives, both toggle directions, default/stored/query language,
reload, cross-page navigation and native Back/Forward. Links, map iframe, focused
links and visible member reveal nodes retain their identity. Alumni affiliation
links use the official eSOL and TEL Korea homepages, open in a new tab with
`noopener` and keep the arrow out of the accessible name. Research interests,
dates and original English facts are preserved. The old always-Korean extra address
assertion now checks the selected address’s effective language. Shared footer and
navigation language policy remains unchanged.
`korean-label-interactions.mjs` checks shared 13px Pretendard semibold contact, degree and manager labels in both languages (including untranslated ORCID/Scholar labels), compact spacing, original capitalization, non-overlapping values, viewport fit and stable typography after language switching. It also checks 16px semibold Members section headings and the graduate/undergraduate Open position cards, their order, bilingual roles and links to the Contact email row. Recruitment cards remain separate from actual member records and counts.
`chip-consistency-interactions.mjs` checks shared Research/Members outlines without arrows and matching Contact hover motion with provider colors preserved. The Contact map-link checks own chip geometry and single-row placement at roomy widths.
`link-arrow-interactions.mjs` checks existing link arrows across all pages in KO/EN at mobile/desktop widths: internal destinations use →, external destinations use ↗. It checks plain-text `at` addresses, the absence of email links and a keyboard-accessible recruitment link to `contact.html#email`.
`contact-map-links-interactions.mjs` checks the plain-text email row and the Naver/Kakao/Google chips in KO/EN at mobile/desktop widths: destination URLs, new-tab security, keyboard order, target sizes and unchanged map embed. The full accessibility suite covers chip text contrast. Naver place 1030806564 was verified as 세종대학교 대양AI센터; Kakao uses the documented named-coordinate link format and the existing site coordinates.
`member-navigation-interactions.mjs` checks the four Members section chips in KO/EN at mobile/desktop widths, native Enter focus transfer and next-Tab entry, sticky-header clearance, fragment reload and preservation of all cards.
`member-cv-interactions.mjs` checks a name-row role badge without reserved empty rows, compact CV height, disabled CV buttons below every student/alumni portrait, exclusion of advisor/opening cards, KO/EN mobile/desktop alignment and skipped keyboard focus. Enabled links must carry the destination mark matching their href: a document icon for hosted `cvPdf` PDFs, the site-wide ↗ for external `cvUrl` pages, each with sr-only bilingual text. Temporary undergraduate fixtures check both variants, noopener, compact icon height and native Enter opening a new tab.
`member-card-layout-interactions.mjs` checks equal graduate/undergraduate student, alumni and opening card dimensions across live resizing and KO/EN switching, plus 16/24/32px root-font simulations and return to normal size; card contents must remain contained.
`contact-layout-interactions.mjs` checks Contact and Members contact rows in KO/EN
at 320, 360, 768 and 1280px, in screen and print media. It measures actual label
text bounds, value containment, and unchanged contact text/links at normal and
200% root-font size. Root-font scaling simulates text enlargement, not native zoom.
Enlarged-layout checks cover shared header navigation, Home/Publications paper
lists, and Lecture title/year spacing in both languages at 320, 360, 768 and 1280px.
Lecture checks preserve course text and desktop side-by-side years while allowing
narrow layouts to wrap; actual text bounds are checked as well as element bounds.
The suite checks normal 16px
text and launches Chromium with actual defaultFontSize=24/32 preferences; these
are browser default-font checks, not page zoom or physical mobile OS settings.
The browser suite has a 600-second deadline, or 900 seconds when running both
layout and simulator checks. A timeout identifies the active suite and fails the run.
Chromium uses software WebGL for deterministic GPU availability, with accelerated
2D canvas disabled so synchronous legacy graph tests do not flood its GPU queue.
Set `CHROMIUM_PATH` only when selecting a locally installed browser executable.
`research-three-state.cjs` verifies frozen snapshots and unchanged numerical
trajectories; `research-three-browser.mjs` is included in the main harness and
checks both real 3D views, camera-only controls, layout, language, print and fallback.
`engineering-renderer.test.mjs` checks the shared camera projection, material
properties and machined-part dimensions. The device scenes use procedural studio
reflections and anchored readouts from real model snapshots; no external image
assets or additional simulation clock are introduced.
`robot-hardware.test.mjs` checks the shared closed, sculpted link casings: outward
surface winding, solid front faces, finite dimensions and length changes that
retain joint radii, materials and GPU buffers. These geometry checks are separate
from visual review at the actual apparatus viewport size.
`research-robot-assembly.test.mjs` covers the SCARA link/joint assembly and the
contact bench's fixed linear guides, moving carriage, force cell and compliant
wall. The single-axis contact model has no decorative rotary-arm support or
implied joint kinematics. Changes to apparatus geometry must not alter the plant,
its state snapshots or the actual force/displacement readouts.
`engineering-camera.test.mjs` also verifies optional independent horizontal
framing for narrow viewports without changing camera pose or legacy projections.

Failed assertions, empty results, uncaught page errors, console errors
from this site's own files, and local HTTP errors fail the browser step. Console
errors from another origin do not: the contact page embeds a map, and that
service having a bad day is not a fault in this repository. The runner binds Python's
HTTP server to loopback on an OS-assigned port, verifies HTTP readiness, applies
timeouts, and closes the server/browser on completion, failure, or interruption.

The site needs no runtime npm install or build step. Research self-hosts a pinned
Three.js module under `assets/vendor/`; its source, license and regeneration
instructions live in that directory. Playwright is installed outside the checkout
for testing only. To reproduce browser CI on Linux
with Node.js 22+ and Python 3:

```bash
deps=$(mktemp -d)
trap 'rm -rf "$deps"' EXIT
npm install --prefix "$deps" --no-save --package-lock=false --ignore-scripts --no-audit --no-fund playwright@1.63.0 axe-core@4.13.0
node "$deps/node_modules/playwright/cli.js" install chromium
export PLAYWRIGHT_MODULE="$deps/node_modules/playwright/index.mjs"
export AXE_SCRIPT="$deps/node_modules/axe-core/axe.min.js"
node --test tests/home-actions.test.mjs
node tools/run-browser-checks.mjs

# Optional focused runs (repo-relative paths; use all changed files):
CHECK_GROUPS=basic node tools/run-browser-checks.mjs
CHECK_GROUPS="$(node tools/check-plan.mjs data/publications.js assets/cv/CV_Seok_Young_Lee.pdf)" node tools/run-browser-checks.mjs
```

On a fresh Linux machine, use `install --with-deps chromium` instead to install
Chromium's system libraries (may require administrator privileges). `PYTHON` can
select a different Python executable. No separately managed HTTP server is needed.

Other checks:

```bash
node --test tests/check-plan.test.mjs tests/news.test.cjs tests/vendor-notices.test.mjs
node --test tests/research-three-state.cjs tests/engineering-renderer.test.mjs tests/robot-hardware.test.mjs tests/research-robot-assembly.test.mjs tests/engineering-camera.test.mjs
python3 -m unittest discover -s tests -p test_simulator_link.py
python3 -m unittest discover -s tests -p test_publish.py -v
# Install fonttools==4.46.0 and Brotli==1.1.0 in a development Python environment.
python3 tools/check-font-coverage.py
python3 -m unittest discover -s tests -p test_font_loading.py -v
bash -n publish.sh
node --check tools/run-browser-checks.mjs
git diff --check
```

The action commit pins and tool versions are maintained in
`.github/workflows/checks.yml`. When updating actions or Playwright, verify
upstream refs and rerun these checks. Site checks validate the repository;
GitHub Pages deployment must be checked separately.
