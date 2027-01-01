# KLS Temp Cloud

**Live app: https://nangkim.github.io/kls-temp-cloud/**

Free 24/7 disposable inbox that runs entirely in the browser and is hosted on GitHub Pages — no server, no PC, no installation required.

## Features

- Create random or custom-name temp addresses
- Eight providers with many domains for strict sites:
  - **MailTempo** (public inbox on `mailtempo.com`, mail kept 60 days, default — passes strict signups such as doremi.ai; mail is fetched once a minute, so delivery can take up to about 75 seconds)
  - **kdigitalhub.site** (custom domain — accepted on strict sites; Cloudflare Email Routing catch-all forwards all aliases to a private MailTempo inbox read by KLS Temp)
  - **Mail123** (15 selectable domains such as `mail123.fr` and `mail123.tech`, mail kept 7 days, random address; free API has a 50/hour read limit per IP, so auto-refresh backs off on 429)
  - **Tsukaisute** (`postmarkbox.uk`, random address, mail kept 24 hours)
  - **Emailbin** (`emailbin.net`, custom alphanumeric name, ephemeral public inbox, 1–2 minute delivery)
  - **NenzMail** (random domains such as `zlkcyber.xyz`, mail kept about 1 hour)
  - **Guerrilla Mail** (private session token, rotating domains, mail kept about 1 hour)
  - **Maildrop** (public inbox on `maildrop.cc`, mail kept up to 24 hours)
- Multiple saved mailboxes on the device, with background polling for inactive mailboxes
- Automatic inbox polling every 8 seconds while the tab is open
- Sandboxed HTML reader with remote images blocked by default, plus an opt-in **Load images** toggle
- OTP code detection and one-click copy
- **Links in this email** panel — jump straight to confirmation / verification links without digging through the HTML
- Browser notifications, unread count in the tab title, PWA app badge, and new-mail toast
- Share address (Web Share API with copy fallback), mark all read, search, unread badges
- **Local vault (IndexedDB)** — opened messages and metadata stay readable in this browser even after the provider purges them or the network is offline; full-text search covers stored message bodies
- **Backup & restore** — export all addresses + vault messages as JSON and import them on another browser/device
- **Download .eml** — save any opened message as an RFC822 file (Maildrop includes the original raw MIME and attachments)
- **QR share** — generate an offline QR code for the active address
- **Hardened front-end** — CSP meta policy, no-referrer, sandboxed email reader, no third-party trackers, vendored QR library
- **Categories / labels** — tag addresses as Gmail, EDU, Work, Teacher, Temp, Personal, Shopping or Other and filter the sidebar
- **Real inbox bridge** — step-by-step forwarding wizard for Gmail, EDU, work and teacher inboxes; Maildrop is the forwarding target and the local vault keeps opened mail
- **Bulk MailTempo generator** — generate up to 10,000 random `@mailtempo.com` addresses instantly, download as TXT/CSV, copy all, and open any address as a mailbox
- **Temp SMS numbers** — pick a free public number by country (TempSMSBox API), read incoming SMS, detect and copy OTP codes automatically; public numbers, use for tests only
- Hide/delete message, mobile reader with back navigation
- Dark / light theme and installable PWA with offline shell and a "New temp address" app shortcut

## How it works

This is the static cloud edition of KLS Temp. It talks directly from the browser to the public MailTempo, Mail123, Tsukaisute, Emailbin, NenzMail, Guerrilla Mail and Maildrop APIs using CORS. Address metadata is stored in `localStorage`; opened messages and metadata are cached in the IndexedDB vault.

Limits inherited from the free providers:

- No disposable domain is accepted by every website. Strict sites block known disposable domains; if one provider or domain is rejected, try another provider/domain or the custom domain `kdigitalhub.site`.
- `kdigitalhub.site` depends on Cloudflare Email Routing catch-all forwarding to the backing MailTempo inbox `kdigitalhub-kls7x2m@mailtempo.com`. All aliases share that forwarded inbox, and MailTempo's ~1 minute fetch delay applies.
- MailTempo inboxes are public: anyone who knows the address can read them. Mail is kept for 60 days and fetched once a minute, so delivery can take up to about 75 seconds.
- Mail123 has 15 domains and keeps mail for 7 days. Its free API allows 5 mailbox creations/minute and 10 reads/minute (50/hour) per IP; the app slows polling and backs off on 429.
- Tsukaisute keeps mail for 24 hours; Emailbin is ephemeral and can take 1–2 minutes; NenzMail keeps mail about 1 hour.
- Guerrilla Mail keeps a session alive for about 1 hour of inactivity and deletes old mail after about 1 hour.
- Maildrop inboxes are public: anyone who knows the mailbox name can read them, and mail is kept up to 24 hours.
- Custom domains, inbound SMTP/IMAP, SMS and webhooks belong to the full self-hosted KLS Temp server edition.
- Temp SMS numbers come from TempSMSBox's free public API; numbers and messages are public to anyone, so use them only for tests and never for sensitive accounts.

## Run locally (optional, developers only)

The `127.0.0.1:3090` address only works while you are running a local test server on your own computer. For normal use, open the live app above.

```bash
python -m http.server 3090 --directory .
```

Open `http://127.0.0.1:3090/`.
