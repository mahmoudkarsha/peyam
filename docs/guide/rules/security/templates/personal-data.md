# Personal Data

<!-- SEC-PII-01. Update on the same branch as the code that changes what is stored.
     A project that stores no personal data replaces everything below with: "This project stores no personal data." -->

## What we hold

| Data | Fields | Feature | Why | Kept for | Stored in |
|---|---|---|---|---|---|
| <!-- Customer contact --> | <!-- name, email, phone --> | <!-- customers --> | <!-- To deliver orders and send updates --> | <!-- Until the account is deleted --> | <!-- `customers` table --> |
| <!-- Security events (SEC-EVENT-07) --> | <!-- client address, user ID, account key --> | <!-- every backend, the gateway --> | <!-- To find attacks --> | <!-- 14 days --> | <!-- The logs --> |

## Third parties

| Service | Receives | Why | Stored in (region) | How to erase a person |
|---|---|---|---|---|
| <!-- Postmark --> | <!-- email address, message --> | <!-- Transactional email --> | <!-- US --> | <!-- API: delete suppression and message history --> |

## When data leaks

<!-- Who decides whether to tell people, and which authority to tell within 72 hours (SEC-PII-09). -->

## Encrypted fields

<!-- Fields encrypted in the app (SEC-PII-03), or "None." -->

## Retention jobs

<!-- Each purge command (SEC-PII-04b), what it removes, and its schedule, or "None." -->
