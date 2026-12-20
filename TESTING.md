# Verification report

Local Windows / Node 22.20 / native SQLite / Chrome via Playwright. All test data isolated from the owner database.

- Data suites passed. Draft isolation, schedules, redirects, archives, hidden blocks, media use, rollback, category changes, demo removal and reopen.
- HTTP suite passed. Session cookie, invalid credentials, rejection of wrong origin and anonymous admin requests, invalid uploads, private file access, previews, edits, ordering, duplication, publication, analytics, About/contact/branding changes, account changes, logout, inquiry status and persistence through process restart.
- Production settings test passed. HTTPS origin and cookie configuration, security header, one-time recovery, removal of demo assets from public access and simulated notification failure. Test uses local HTTP behind a simulated origin. No external email is sent.
- Browser suites passed. Public navigation and responsive overflow checks at 375, 768 and 1366 pixels, filter, showreel playback, invalid and successful inquiry, sign-in, reset and CRM update. Admin end-to-end covers upload, library selection, project creation, hosted URL entry, block movement, mobile preview, draft reload, publication, category creation, admin navigation at 390 and 1280 pixels and logout. Desktop and mobile screenshots inspected. Fixed missing logout contrast, upload session revalidation, unused media cleanup and CRM select labeling.
- No frontend bundler or separate production build. Node runs source directly. Docker unavailable here. Container build, TLS proxy, live email, external playback, real device and screen-reader testing, independent penetration test, sustained load, Lighthouse and field Core Web Vitals remain unverified. No public deployment performed.

## Operational limits

Single owner, no MFA, single local volume. No automatic database replicas, distributed rate limiter or concurrent draft conflict resolution. Admin requests load the whole studio state. Archive or export regularly and load test larger libraries. Web uploads use bounded buffering and file signature checks, not antivirus scanning. Do not grant untrusted upload access. Provider playback restrictions and captions are controlled by the host. Media previews use supplied posters. Built-in analytics uses aggregate counters rather than a third-party platform. No guarantee of formal accessibility conformance.
