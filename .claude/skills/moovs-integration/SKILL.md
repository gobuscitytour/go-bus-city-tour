---
name: moovs-integration
description: How the GoBus quote forms (hero "Request a charter bus quote" card and the calendar "Request a free quote" form) will send their data to the client's Moovs operator account through the Moovs API v0 (beta). Load before wiring any GoBus form to Moovs, adding a backend/serverless function for form submissions, or answering questions about Moovs API keys, endpoints or field mapping. Planning only for now; this repo is the UI, so nothing is implemented here yet.
---

# Moovs integration (planned, not built)

The client runs their charter business in **Moovs** (https://www.moovsapp.com/). The quote
forms on this site should create a **quote** in their Moovs dashboard, the same as a quote
request made in the Moovs customer portal.

**Status:** research only. This repository is the static UI (`index.html` plus the pages
`tools/build_pages.py` generates). Do not add API calls, tokens or backend code here unless the
user asks for the integration to be built.

Everything needed to build it is in [reference.md](reference.md):

- API base URL, authentication and where the token must live
- the two calls per form submission: find or create the **contact**, then **create the request**
- full request bodies for **One way**, **Round trip** and **Hourly**
- the map from every GoBus form field to its Moovs field
- the `order_type` values for the site's service list
- error codes, limits and what is still unknown

## Rules that must not be broken

1. **The operator API token never goes in the browser.** It gives full access to all of the
   operator's data. The form must post to a server-side function (for example a Vercel
   function), and only that function calls Moovs with the token from an environment variable
   such as `MOOVS_API_TOKEN`.
2. **Create a `quote`**, not a `reservation` or `unconfirmed` request. A quote needs no vehicle
   and no price, which the website does not know. The operator prices it in Moovs.
3. **`POST /requests` is not idempotent.** A retry creates a second booking. Disable the submit
   button while sending, and do not auto-retry on timeout.
4. **Times are wall-clock Chicago time with no zone**, like `2026-12-20T09:00:00`. A `Z` or an
   offset is rejected.
5. **Moovs has no webhooks yet.** Status changes can only be read by polling.
