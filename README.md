# Framehouse

Single-owner film portfolio with a private studio office. The name, sample copy and eight AI-generated sample projects are editable. The silent demonstration reel cuts between stills and is not client footage.

## Open locally on Windows

Use Node 22.20 or a compatible patched Node 22 release. There are no npm runtime dependencies or compilation steps.

1. Double-click **Start Studio.cmd**. Keep its terminal open. Use http://127.0.0.1:3000 and http://127.0.0.1:3000/admin exactly. If the site is already running, skip this step.
2. On first local launch the terminal prints a private 20-minute password link. **Set Password.cmd** makes a fresh link at any time, including if the first link is lost. Open it on the same computer. Keep it private. Choose a password of 12 to 256 characters.
3. Sign in with **owner@framehouse.invalid** and your new password. Under Account change the placeholder email to your real address and confirm with the current password. Subsequent logins use the new address. Restarting does not reset credentials.
4. Stop the server with Ctrl+C. Anyone with access to the database or these local tools can take over the account. Keep this directory private.

For a custom first account, before starting against an **empty** data directory, copy .env.example to .env, set ADMIN_EMAIL and ADMIN_PASSWORD, and run `node server.mjs`. Remove the two bootstrap secrets after initialization. Existing credentials come from SQLite. `node server.mjs --reset` is the command-line recovery option. Never run local.mjs on a public server.

## Owner guide

- Media Library accepts multiple files or drag-and-drop. Use JPEG, WebP or PNG stills and short MP4/WebM clips. Files above 64 MiB after client processing are rejected. Large images are resized to at most 2560 pixels on the long edge and compressed in the browser. Retain originals separately. Add alt text and tags under Details. Select Replace in drafts to swap references, then publish the affected drafts. Unused local media deletion removes the file.
- For full films register an HTTPS link or paste it into Main video. Supported public links include youtube.com/watch?v=ID, youtu.be/ID, vimeo.com/ID, stream.mux.com/PLAYBACK_ID.m3u8 and iframe.videodelivery.net/VIDEO_ID. Enable embedding for your production domain. Provider players handle adaptive streaming. Signed streams, transcoding and uploads to third-party accounts are outside this app. For hero backgrounds and hover loops use direct MP4 or WebM URLs, a short muted edit and an image fallback. Hosted players open on demand. Supply captioned footage or provider captions.
- Projects → New project. Give it a title and optional custom slug, assign categories, choose a cover and video, then add blocks. Use the drag grip or arrow buttons. The preview shows layout at desktop, tablet or mobile widths. It disables scripts. Test playback on the live page. Wait for Saved or save explicitly. A saved draft does not replace a live version. Publish or select a future local time and schedule. Due publications become visible on the next read. Unpublish removes the live and scheduled versions. Restore returns an archive to drafts.
- Check Feature on homepage and publish. Project order changes immediately from the unfiltered Projects list. Homepage has a separate featured order. Add new work from scratch. Copies of samples retain the demo flag.
- Homepage, Pages, Categories, Clients & Testimonials and Settings share **one site draft**. Publish site applies all saved site changes together. Save category or client changes explicitly. Unassign categories from active project revisions before deleting. Blank optional content is omitted. Media details update immediately. Avoid editing the same draft in multiple tabs.
- Inquiries → View inquiry → choose status, read state and notes → Save inquiry. Filter and export CSV. Reopen Inquiries to refresh. Treat exports as private client records.
- Settings controls contact details, brand, availability, counting and inquiry alerts. Analytics counts interactions without visitor profiles. Counts may include repeat visits and bots. Review your privacy copy before enabling. Only use approved testimonials, client marks and media.
- Before launch make a backup. Replace sample text including About, homepage headline, contact details, brand, links, privacy and SEO. Settings → Before launch → Remove demo content permanently removes demo projects and sample artwork references from site settings including live content. It preserves custom work and site copy. Check the site signed out, on mobile and with reduced motion.

## Architecture and operations

See DESIGN.md for the three directions and STATUS.md for contracts. server.mjs serves the public HTML, protected API and authorized previews. public.mjs escapes display text. Browser modules provide progressively enhanced public controls and an authenticated editor. data.mjs runs migrations/001.sql, auth.mjs runs 002.sql on startup. Tables store project identities, revisions, blocks, category assignments, redirects, media, settings, owner, tickets, activity, counters and inquiries. Ordered site documents and inquiry notes are exposed as SQLite views. Public rendering selects the published projection. Only the server opens SQLite. There is no direct browser database connection or separate database role system. One process, one persistent local disk and one owner. Back up before changes.

The API accepts same-origin JSON POSTs with Origin matching ORIGIN, except /api/upload uses binary bytes. Passwords use scrypt with random salts. Session and reset tokens are stored as hashes. Sessions expire after 12 hours. Password changes revoke existing sessions. No MFA. Protect the origin with TLS and restrict the admin route further at your edge if needed.

## Deployment

1. Use a persistent Linux VM or container host. No serverless or ephemeral filesystem. Install current patched Node 22 or build with `docker build -t framehouse .`. Set NODE_ENV=production, ORIGIN to the exact HTTPS origin without a trailing slash, PORT=3000, DATA_DIR to a private persistent path, and bootstrap credentials through the host secret store. Never upload your local .env or private directory to source control.
2. Example with Docker on a host with a TLS reverse proxy and a private env file outside the build directory. Use `docker run -d --name framehouse --restart unless-stopped --env-file /secure/framehouse.env -v studio-data:/data -p 127.0.0.1:3000:3000 framehouse`. Keep the image defaults HOST=0.0.0.0 and DATA_DIR=/data inside Docker. Ensure the node user can write to the volume. Remove bootstrap variables and recreate the container on the same volume.
3. Terminate TLS at the proxy, preserve Origin, forward all requests, support byte ranges and a 64 MiB upload limit, and avoid logging query strings or caching private responses. Only enable TRUST_PROXY=1 behind an isolated proxy that overwrites X-Real-IP with the real client address. Otherwise rate limits share the proxy IP. Add edge rate limits and disk monitoring.
4. Optional email uses Resend. Configure RESEND_API_KEY and MAIL_FROM with a verified sender, restart, set the account delivery email and publish Settings → Email inquiry alerts. Test delivery and reset with your mailbox. Incoming leads are committed before notification. Provider errors are logged without payloads and are not automatically retried. Without email use local recovery. No provider keys are needed for built-in analytics.
5. On staging check HTTPS, owner access, public-only content, real players, contact receipt, restore and mobile loading. For updates stop writes, back up, deploy the new source/image against the same volume, restart and run smoke checks. Revert source and matching data together if necessary.

## Backup and recovery

Stop the server and copy the entire DATA_DIR including uploads, studio.sqlite and any WAL/SHM files as one consistent snapshot. Encrypt backups off-host and restrict access. Keep secrets separately. Restore to an empty private directory with matching permissions, start the corresponding release, verify projects and media and reset the account password to invalidate restored sessions. Test recovery periodically. Delete stale exports and establish a retention policy for inquiries.

## Verification

Run `node --test test/*.test.mjs`. Browser QA requires Chrome and Playwright. Install locally with `npm install --no-save --package-lock=false playwright` or point NODE_PATH to an existing installation. Run `node test/browser.cjs` and `node test/admin.browser.mjs`. Tests create isolated temporary databases. See TESTING.md for results and limits.
