# Moovs API reference for the GoBus quote forms

Source: the Moovs developer docs at https://developers.moovsapp.com/ ("Moovs API (Beta)",
version 0.1.0). Read on 2026-12-16 from the OpenAPI 3.1 definition the page embeds. The API
is in **beta**, so check the docs again before building.

---

## 1. Connection

| Item | Value |
|---|---|
| Base URL | `https://api-production-v2.moovs.app/v0` |
| Auth header | `Authorization: Bearer <operator API token>` |
| Body format | `Content-Type: application/json` |
| Webhooks | Not available yet ("poll for updates") |
| Request id | Every response has an `X-Request-Id` header. Quote it to Moovs support. |

### Keys and settings the backend needs

| Name (suggested env var) | What it is | Where it comes from |
|---|---|---|
| `MOOVS_API_TOKEN` | The operator API token. Gives access to **all** the operator's data. | The client's Moovs operator account. The docs don't say where in the dashboard it is created. Ask the client to look in their Moovs settings, or ask Moovs support (info@moovsapp.com). |
| `MOOVS_API_BASE` | `https://api-production-v2.moovs.app/v0` | Fixed, from the docs |
| `MOOVS_COMPANY_ID` (optional) | `company_...` id, only if quotes should be billed to a company | `GET /companies` |
| `MOOVS_VEHICLE_ID` (optional) | `vehicle_...` id. Not needed for a quote. | `GET /vehicles` |

The token is "operator" scope. The docs say: *keep it on a server* and *do not put an
operator API token in a web page or an app*. There is also a **passenger token** for
customer-facing calls, but it can only read a passenger's own requests. It cannot create
quotes, so the website can't use it to submit forms.

---

## 2. Flow for one form submission

```
Browser form  ──POST JSON──▶  /api/quote (server function, holds MOOVS_API_TOKEN)
                                 │
                                 ├─ 1. GET  /contacts?search=<email>      find the customer
                                 │     └─ none found → POST /contacts      create the customer
                                 │
                                 └─ 2. POST /requests  (stage: "quote")    create the quote
                                        └─ 201 → return order_number to the browser
```

The operator and the booking contact get the same emails as for a customer-portal booking.

---

## 3. Contacts

### Find: `GET /contacts?search=<text>`
- `search`: case-insensitive **prefix** match on first name, last name, full name, email or
  mobile phone (1 to 200 chars). Search by the form's email, then check that
  `email` matches exactly in the results.
- Also accepts `company_id`, `limit` and `cursor` (paging).

### Create: `POST /contacts`

| Field | Type | Required | From GoBus form |
|---|---|---|---|
| `first_name` | string | **yes** | `name`, the part before the first space |
| `last_name` | string | **yes** | `name`, the rest. Moovs requires it, so send `"-"` if the visitor gave one word. |
| `email` | string (email) | **yes** | `email` |
| `mobile_phone` | string | **yes** | `phone`. Send it with the country code, e.g. `+13125550123`. |
| `company_id` | string \| null | no | `MOOVS_COMPANY_ID` or `null` |

```json
{ "first_name": "Jordan", "last_name": "Lee", "email": "jordan@example.com",
  "mobile_phone": "+13125550123", "company_id": null }
```

- **409 `conflict`**: an active contact with that email already exists. Search again and use
  that contact's `id`.
- ⚠️ **`mobile_phone` is required**, but Phone is **optional** on both GoBus quote forms.
  Before going live, either make Phone required on the forms, or confirm what Moovs accepts.

---

## 4. Create the quote: `POST /requests`

Creates the request and its trips in one call. Addresses are geocoded first, so the request
is created whole or not at all.

### Top level (`CreateRequestRequest`)

| Field | Type | Required | Value for GoBus |
|---|---|---|---|
| `booking_contact_id` | `contact_<32 hex>` | **yes** | id from step 3 |
| `order_type` | enum (section 6) | **yes** | from the form's Service |
| `trips` | array, 1 to 20 | **yes** | one trip |
| `stage` | `quote` \| `reservation` \| `unconfirmed` | no (default `quote`) | `"quote"` |
| `ready_for_customer` | boolean | no (default false) | leave `false` (it needs a vehicle and a price) |
| `company_id` | `company_<32 hex>` \| null | no | optional |

### Every trip (`trip_type` = `one_way` \| `round_trip` \| `hourly`)

| Field | Type | Required | From GoBus form |
|---|---|---|---|
| `trip_type` | enum | **yes** | trip buttons: One way → `one_way`, Round trip → `round_trip`, Hourly → `hourly` |
| `passenger_count` | integer 1 to 500 | **yes** | `pax` (the hero card asks for it too) |
| `stops` | array, 2 to 25 | **yes** | pickup, then each stop, then drop-off (see below) |
| `trip_note` | string ≤ 3000 | no | `stops` text (if not split into stops) + `notes` + hours wanted |
| `driver_note` | string ≤ 3000 | no | not used |
| `luggage` | `{carry_on, checked, oversize}` ints | no | not asked on the forms |
| `passenger` | `{contact_id}` or `{name, mobile_phone}` | no | omit, so the booking contact is the passenger |
| `external_reference_number` | string ≤ 100 | no | e.g. `"gobus-web"` to tag website leads |
| `vehicle_id`, `pricing` | | not for quotes | omit |

### Stop (`CreateStopRequest`)

| Field | Type | Notes |
|---|---|---|
| `address` | string ≤ 1000, **required** | Street address or place name. Moovs geocodes it; an address it can't find returns `parameter_invalid` for that stop. The map search fills `pickup` / `drop` with full Photon addresses, which helps. |
| `date_time` | `YYYY-MM-DDTHH:MM[:SS]` | Chicago wall-clock time, **no `Z`, no offset**. |
| `note` | string ≤ 3000 | optional |
| `flight` | object | optional, airport pickups |

**Time rules by trip type**
- `one_way`: `date_time` on the **first** stop only. The last stop must **not** have one.
- `round_trip`: same as one way, plus `return_trip` with its own stops. The return pickup
  must be after the outbound pickup.
- `hourly`: `date_time` on the **first and last** stop, at least one minute apart. The
  difference is the trip's duration.

`return_trip` (`CreateReturnTripRequest`): `stops` (**required**, 2 to 25, `date_time` on
the first stop only), plus optional `luggage` and `driver_note`. It shares the outbound
trip's passenger and passenger count.

### Example bodies

**One way**
```json
{
  "booking_contact_id": "contact_0123456789abcdef0123456789abcdef",
  "order_type": "corporate",
  "stage": "quote",
  "trips": [{
    "trip_type": "one_way",
    "passenger_count": 40,
    "stops": [
      { "address": "Navy Pier, 600 East Grand Avenue, Chicago", "date_time": "2026-12-20T09:00:00" },
      { "address": "McCormick Place, 2301 S King Dr, Chicago" }
    ],
    "trip_note": "Stops: pick up at hotel first. Notes: 6 wheelchair users.",
    "external_reference_number": "gobus-web"
  }]
}
```

**Round trip**
```json
{
  "booking_contact_id": "contact_…", "order_type": "wedding", "stage": "quote",
  "trips": [{
    "trip_type": "round_trip",
    "passenger_count": 50,
    "stops": [
      { "address": "Hotel, Chicago", "date_time": "2026-06-13T15:00:00" },
      { "address": "Venue, Oak Brook, IL" }
    ],
    "return_trip": {
      "stops": [
        { "address": "Venue, Oak Brook, IL", "date_time": "2026-06-13T23:30:00" },
        { "address": "Hotel, Chicago" }
      ]
    }
  }]
}
```

**Hourly** (start time + hours = end time on the last stop)
```json
{
  "booking_contact_id": "contact_…", "order_type": "group-tour", "stage": "quote",
  "trips": [{
    "trip_type": "hourly",
    "passenger_count": 30,
    "stops": [
      { "address": "Union Station, Chicago", "date_time": "2026-12-20T10:00:00" },
      { "address": "Union Station, Chicago", "date_time": "2026-12-20T15:00:00" }
    ],
    "trip_note": "Hours: 5. Planned stops: Art Institute, Navy Pier."
  }]
}
```
- Hourly has no drop-off field on the GoBus forms, so the last stop is the start location
  (or the last planned stop if the visitor lists one).
- "Not sure yet" for hours: Moovs still needs an end time. Use a default (e.g. 4 hours) and
  write "Hours: not sure yet" in `trip_note`.

### Response `201` (`Request`)
`id` (`request_…`), `order_number` (the confirmation number to show the visitor),
`stage`, `order_type`, `booking_contact_id`, `company_id`, `trips`, `total_amount` (cents),
`currency`, `customer_url` (customer portal page for the quote), `ready_for_customer_at`,
`declined_at`, `archived_at`, `created_at`, `updated_at`.

---

## 5. GoBus form fields → Moovs

Both forms post the same field names (`index.html`, also on the generated pages).

| Form field `name` | Hero card | Calendar form | Moovs field |
|---|---|---|---|
| `trip` ("One way" / "Round trip" / "Hourly") | ✓ | ✓ | `trips[0].trip_type` |
| `pickup` (+ hidden `pickup_coords` "lat,lon") | ✓ | ✓ | `stops[0].address` |
| `drop` (+ `drop_coords`) | one way, round trip | one way, round trip | last stop `address` |
| `date` (`YYYY-MM-DD`) | ✓ | ✓ | date part of `stops[0].date_time` |
| `time` | ✓ `HH:MM` 24h | ✓ like `9:00am` (**convert to 24h**) | time part of `stops[0].date_time` |
| `return_date`, `return_time` (`HH:MM`) | round trip | round trip | `return_trip.stops[0].date_time` |
| `hours` ("2 hours" … "12 hours", "Not sure yet") | hourly | hourly | last stop `date_time` = start + hours |
| `stops` (free text, optional) | ✓ | ✓ | `trip_note`, or split into middle `stops` |
| `pax` | ✓ | ✓ | `passenger_count` (integer) |
| `name` | ✓ | ✓ | contact `first_name` / `last_name` |
| `email` | ✓ | ✓ | contact `email` |
| `phone` (optional on forms) | ✓ | ✓ | contact `mobile_phone` (**required by Moovs**) |
| `service` | — | ✓ | `order_type` (section 6). The hero card has no Service field, so use `other` or `point-to-point`. |
| `notes` | — | ✓ | `trip_note` |

The **Contact page message form** (`ct-name`, `ct-email`, `ct-phone`, `ct-subject`,
`message`) is a general enquiry with no trip, so it can't become a Moovs request. Send it
by email, or create only a Moovs contact.

---

## 6. Service → `order_type`

| GoBus Service | `order_type` |
|---|---|
| Weddings | `wedding` |
| Family Reunions | `family-reunion` |
| Airport Transfers | `airport` |
| Corporate | `corporate` |
| Church Groups | `other` |
| Military | `other` |
| School Trips | `field-trip` (or `school`) |
| Sports Teams | `sporting-event` |
| Group Tours | `group-tour` |
| Artist & Band | `concert` |
| Resort & Casino | `leisure` |
| Clubs & Organizations | `other` |
| Conventions | `corporate-event` |
| Other | `other` |

All allowed values: `airport`, `airport-drop-off`, `airport-pick-up`, `anniversary`,
`bachelor-bachelorette`, `bar`, `bar-bat-mitzvah`, `baseball`, `basketball`, `birthday`,
`birthday-21`, `brew-tour`, `bridal-party`, `bride-groom`, `business-trip`, `concert`,
`corporate`, `corporate-event`, `day-tour`, `family-reunion`, `field-trip`, `football`,
`funeral`, `golf`, `graduation`, `group-tour`, `hockey`, `holiday`, `kids-birthday`,
`leisure`, `medical`, `night-out`, `other`, `personal-trip`, `point-to-point`,
`prom-homecoming`, `quinceanera`, `rental`, `retail`, `school`, `school-fundraiser`,
`seaport`, `special-occasion`, `sporting-event`, `sweet-16`, `train-station`, `wedding`,
`wine-tour`.

---

## 7. Errors

Body: `{ "code", "message", "param"?, "request_id"? }`

| `code` | Meaning / what to do |
|---|---|
| `parameter_missing`, `parameter_invalid`, `parameter_unknown` | Bad field; `param` names it (nested fields dot-separated). An address Moovs can't geocode comes back as `parameter_invalid` on that stop: ask the visitor to check it. |
| `invalid_auth_token` (401) | Token missing, wrong or revoked |
| `permission_denied` | Token can't do this |
| `resource_missing` (404) | Contact, company or vehicle id isn't the operator's |
| `conflict` (409) | Contact email already exists: search and reuse it |
| `rate_limited` | Too many calls: wait, then try again (but never re-send `POST /requests` blindly) |
| `internal_error` (500) | Moovs-side; log `request_id` |

---

## 8. Other endpoints (not needed for the forms)

`/companies` (list/create/get/update/delete), `/drivers` (CRUD), `/vehicles` (CRUD) and
`POST /vehicles/search` (availability and pricing for one trip, stores nothing),
`/requests` GET list, `/requests/{id}` GET, `/trips` list/get/update and
`/trips/{id}/cancel`, passenger login (`/passenger_login_codes`, `/passenger_tokens`) and
`/passenger/requests` (read-only, for a passenger).

`POST /vehicles/search` could later show live prices on the site. It needs the operator
token, so it must also run server-side.

---

## 9. Still unknown (ask the client or Moovs before building)

1. Where in the Moovs dashboard the operator API token is created, and whether the client's
   plan includes API access.
2. Whether a contact can be created without a mobile phone. If not, make Phone required on
   the forms.
3. Rate limits (the error code exists, but no numbers are published).
4. Whether the client wants website quotes tagged (e.g. `external_reference_number: "gobus-web"`).
5. Alternative without code: Moovs advertises a **Customer Portal Widget** and **Customer
   Portal Quotes** (https://www.moovsapp.com/solutions/customer-portal), but no public embed
   code. The client can find it in their Moovs account if they'd rather link to Moovs' own
   quote form than keep the GoBus forms.
