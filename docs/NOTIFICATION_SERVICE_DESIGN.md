# Part 2: System Design — Notification Service

## Overview

The notification service is a shared internal service that sends messages on behalf of other product services such as authentication, orders, payments, and marketing. It supports three channels — **email, SMS, and push** — and is built for roughly **10 million notifications per day**, including large traffic spikes around events and campaigns.

The design goal is to keep the system simple and purposeful: every component has a clear job, reliability comes from a few well-understood mechanisms (asynchronous queues, idempotency, and retries), and nothing is over-engineered.

---

## 1. Core Functionality

### Multiple Channels

The service supports **email, SMS, and push**. Each channel connects to the outside world through a small **provider abstraction**, so adding a channel later (WhatsApp, in-app notifications, webhooks) is a matter of adding a new provider — not redesigning the system.

### User Preferences

Before sending, the service checks the recipient's preferences:

- **Global opt-out** — the user does not want to be contacted at all.
- **Per-channel opt-out** — for example, "no SMS, but email is fine."
- **Quiet hours** — do not send promotional messages at inconvenient times.
- **Timezone** — quiet hours and delivery windows are evaluated in the user's local time.

Preferences are stored with the user record and checked by the policy engine **before** a message is queued, so the service never sends work to a channel the user has disabled.

### De-duplication

Callers provide an `idempotency_key`. If the same key arrives twice, the service returns the existing notification instead of creating and sending another. This protects against duplicate sends caused by client retries, such as a timeout on the caller's first request.

### Delivery Status

Every notification carries a status that moves through a small, well-defined set of states:

```
ACCEPTED
QUEUED
PROCESSING
SENT
DELIVERED
FAILED
```

A few related states (RETRYING, SUPPRESSED, CANCELLED) are described in Section 12.

---

## 2. Scale & Reliability

Using the assessment targets:

```
10,000,000 notifications/day
≈ 116 notifications/second average
700–1,000 notifications/second normal peak
~10,000 notifications/second large burst
```

The service never expects the API to absorb that throughput directly. The API writes the notification and returns immediately; **queues absorb traffic spikes**, and a pool of workers drains each queue at a controlled, rate-limited pace. This separates "how fast requests arrive" from "how fast providers are called."

Reliability model: **at-least-once delivery with idempotency.** A message can, in rare cases, be delivered more than once; idempotency keys make duplicates harmless from the caller's point of view. We do not claim exactly-once delivery because external providers are outside our control. Where a provider offers its own idempotency (for example, a stable provider-side deduplication ID), we pass one through so the provider can also avoid duplicates.

---

## 3. Architecture at a Glance

The main flow is intentionally linear:

```
Internal Services
        ↓
   Notification API
        ↓
  Notification Database
        ↓
     Policy Check
        ↓
   Transactional / Bulk Queue
        ↓
    Notification Workers
        ↓
     Provider Router
        ↓
   Email / SMS / Push
        ↓
  Delivery Status Updates
```

Traffic is split into two queues so important messages never wait behind marketing volume:

```
               Notification API
                       |
           +-----------+-----------+
           |                       |
           v                       v
  Transactional Queue        Bulk Queue
           |                       |
           +-----------+-----------+
                       |
                       v
                  Workers
                       |
                       v
                Provider Router
                /      |       \
             Email    SMS      Push
```

---

## 4. Architecture Diagram

```mermaid
flowchart TB
    A[Internal Services] --> B[Notification API]

    B --> C[(PostgreSQL)]
    B --> D[Policy Check]

    D --> E[Transactional Queue]
    D --> F[Bulk Queue]

    E --> G[Notification Workers]
    F --> G

    G --> H[Provider Router]

    H --> I[Email Provider]
    H --> J[SMS Provider]
    H --> K[Push Provider]

    I --> L[Delivery Status]
    J --> L
    K --> L

    G --> M[Dead Letter Queue]
```
---

## 5. Major Components

### Notification API

The entry point for every notification request. It:

1. **Validates** the request (required fields, valid recipient, valid channel).
2. **Checks idempotency** against the `idempotency_key`.
3. **Saves** the notification record.
4. **Enqueues** it on the appropriate queue.
5. Returns **`202 Accepted`** immediately.

Example:

```http
POST /api/v1/notifications
```

```json
{
  "notification_id": "ntf_123",
  "status": "accepted"
}
```

The API never waits on the third-party provider. Handing back a `202` right away keeps it fast and avoids holding the caller's connection open.

### Policy Engine

Before a notification is queued, the policy engine decides what to do with it based on user preferences, channel opt-outs, quiet hours, and timezone. It returns one of:

```
ALLOW    # proceed to the queue
DENY     # user does not want this; mark as suppressed
DEFER    # outside quiet hours; schedule for later
```

### Transactional Queue

Holds time-sensitive messages: **password resets, OTPs, security alerts, payment confirmations, and order confirmations.** These are processed first, with minimal latency.

### Bulk Queue

Holds **marketing, promotions, newsletters, and campaigns.** Bulk traffic may be delayed or throttled and intentionally does not share workers with transactional traffic, so a large campaign cannot delay an OTP.

### Notification Workers

Workers process each queue with a simple, fixed loop:

```
1. Take notification from the queue.
2. Check idempotency (dedupe duplicate jobs).
3. Apply the channel rate limit.
4. Pick a provider via the router.
5. Send the notification.
6. Save the result.
7. Retry if the failure is temporary.
```

Workers are **stateless** — they hold no in-memory state and can be scaled horizontally by simply running more of them when traffic increases.

### Provider Router

The router picks the best provider for each outbound call. For every channel it supports a **primary and a secondary provider**. If the primary fails, it falls back to the secondary:

```
SMS
 ↓
Primary Provider
   ↓ failure
Secondary Provider
```

Permanent failures such as an invalid recipient are not failed over — retrying them on another provider would only waste quota.

---

## 6. Data Stores

| Store | Purpose |
|---|---|
| PostgreSQL | Notifications, users, preferences, and delivery status |
| Redis | Idempotency and rate limiting |
| Queue | Notification jobs (transactional and bulk) |
| Object Storage | Older / archived notification data |

**PostgreSQL** is the source of truth for notifications and settings. Using a relational store keeps the design simple and queries fast, and it supports the outbox pattern (Section 16) for reliable queueing.

**Redis** holds short-lived, high-churn checks: the idempotency-key set and rate-limit counters. Keeping these out of PostgreSQL avoids write amplification on hot keys.

**The queue** decouples acceptance from delivery and absorbs bursts.

**Object storage** holds old notifications after they age out of PostgreSQL, so the hot database stays small and cheap without losing history.

The list deliberately stops at these four. No extra databases are introduced unless there is a real reason.

---

## 7. Request Lifecycle

A concrete example — an order confirmation triggered by the Order service:

```
Order Service
      ↓
Notification API
      ↓
Validate Request
      ↓
Check Idempotency (idempotency_key = order-123-confirmation)
      ↓
Save Notification
      ↓
Policy Check: ALLOW (email enabled, not in quiet hours)
      ↓
Transactional Queue
      ↓
Worker
      ↓
Email Provider
      ↓
DELIVERED (via provider webhook)
```

If the user had disabled email (or opted out globally), the policy engine returns **DENY**, the notification is saved with status **SUPPRESSED**, and nothing is queued or sent. The caller still receives an accepted response so it does not retry forever.
---

## 8. De-duplication & Idempotency

Callers are expected to send a stable `idempotency_key`. Using the order confirmation example:

```
Order Service sends:
idempotency_key = order-123-confirmation
```

If the same key is received again:

```
Same key
   ↓
Existing notification found
   ↓
Return existing notification (with its status)
```

No second notification is created and nothing is sent twice. The key is stored in Redis on first accept.

Duplicate **queue processing** is handled the same way. A worker that crashes after taking a job leaves the job available to be redelivered; on reprocessing, the worker re-checks idempotency and skips the send if it already completed. Together, this is what makes at-least-once delivery safe in practice.

---

## 9. Retries & Dead Letter Queue

Failures are classified before retrying.

**Retryable (temporary) — retry with backoff:**

- HTTP 429 (rate limited)
- HTTP 500
- HTTP 502 / 503
- Timeout
- Temporary network failure

**Non-retryable (permanent) — fail immediately, no retries:**

- Invalid email
- Invalid phone number
- Invalid message
- Permanent provider rejection (e.g. 400 "unsubscribed")

A simple, capped backoff schedule:

```
5 seconds → 30 seconds → 2 minutes → 10 minutes → Dead Letter Queue
```

We add **jitter** to each retry delay so that a batch of failures does not all retry at the exact same instant (which would spike the provider). After the final attempt fails, the job moves to the **Dead Letter Queue (DLQ)** for inspection rather than being retried forever.

---

## 10. Provider Rate Limiting & Failover

Providers commonly limit **requests per second, requests per minute, and total daily volume.** Workers enforce those limits with a simple **token-bucket or sliding-window rate limiter** in Redis, keyed per provider, so the outgoing rate never exceeds what the provider accepts.

Failover is straightforward:

```
Notification
     ↓
Primary Provider
     ↓
Failure
     ↓
Secondary Provider
```

We only fail over **temporary** failures. Permanent failures — such as an invalid recipient — are not retried or failed over, because switching providers would not fix the problem.

As an optional safeguard, a **circuit breaker** can stop sending to a provider that is clearly unhealthy, giving it time to recover rather than hammering it.

---

## 11. Transactional vs Bulk

**Transactional** — high priority, low latency, dedicated queue and worker capacity:

- OTPs
- Password resets
- Payment confirmations
- Security alerts
- Order confirmations

**Bulk** — may be delayed and throttled, must not affect transactional traffic:

- Marketing
- Promotions
- Newsletters
- Campaigns

```
Incoming Notifications
          |
      +---+---+
      |       |
      v       v
Transactional Bulk
      |       |
      v       v
Priority   Controlled
Workers     Workers
```

Because bulk has its own workers and rate limits, a large newsletter run saturating that side has no impact on an OTP that needs to arrive in seconds.

---

## 12. Delivery Status

Status starts when the API accepts the request and ends when the provider reports the outcome:

```
ACCEPTED
   ↓
QUEUED
   ↓
PROCESSING
   ↓
SENT
   ↓
DELIVERED
```

Supporting states:

```
FAILED      # permanent failure or exhausted retries
RETRYING    # currently waiting on backoff
SUPPRESSED  # blocked by preferences / policy
CANCELLED   # cancelled by the caller
```

**Provider webhooks update delivery status** — events such as `sent`, `delivered`, `bounced`, or `unsubscribed` flip the row in PostgreSQL. Worker results update status in near real time; webhooks provide the final, provider-confirmed outcome.
---

## 13. Extensibility

Every channel implements a single, small provider interface:

```typescript
interface NotificationProvider {
  send(notification: Notification): Promise<DeliveryResult>
  healthCheck(): Promise<boolean>
}
```

That is the whole contract. Today:

```
Email  → Provider A
SMS    → Provider B
Push   → Provider C
```

Later:

```
WhatsApp → Provider D
```

Adding a new channel means registering a provider that implements the interface. The core notification API and pipeline stay unchanged.

---

## 14. Monitoring

Observability stays practical. We track:

- Notifications per second
- Queue depth and queue age
- Delivery latency
- Provider failures
- Retry count
- DLQ size
- Worker utilization
- Provider rate-limit hits

For tracing, every notification carries a set of related IDs:

```
request_id
notification_id
delivery_id
provider_request_id
```

These make it easy to follow a single message from the caller through the provider. Simple alerts flag the things that actually matter:

- Growing queue (workers falling behind)
- High provider failure rate
- High delivery latency
- Growing DLQ
- Worker failures

---

## 15. Security

Practical, not exhaustive:

- **Service authentication** — internal callers authenticate with service credentials or tokens.
- **Authorization** — a service may only use the channels and templates it is allowed to.
- **TLS** — all traffic in and out is encrypted in transit.
- **Encryption at rest** — notification and user data in PostgreSQL and object storage is encrypted.
- **Role-based access & least privilege** — operators and services receive only the permissions they need.
- **No sensitive data in logs** — message bodies, tokens, and PII are never written to logs.

---

## 16. Failure Scenarios

- **Database fails** — the API does not acknowledge the notification (`202`) until the record is safely stored. No acknowledgment means no false success.
- **Queue fails** — the API keeps a row in a database **outbox** so a saved notification can be reliably enqueued later once the queue recovers:
  ```
  API → Database → Outbox → Queue
  ```
- **Worker crashes** — in-flight jobs are made available again by the queue and redelivered; idempotency prevents duplicates.
- **Provider times out** — retry safely, passing the provider idempotency ID where supported.
- **Provider returns 429** — back off and wait according to the reported rate limit (honor `Retry-After`).
- **Invalid recipient** — mark the notification **FAILED**; do not retry or fail over.
- **Duplicate request** — return the existing notification.

---

## 17. Trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| Async processing | Fast API, never blocks on providers | Delivery happens later |
| At-least-once | Reliable | Requires idempotency |
| Separate queues | Protects transactional traffic | Uses more resources |
| Provider abstraction | Easy provider / channel swaps | A bit more code |
| Redis for checks | Fast hot-path lookups | Extra cache to manage |
| DLQ | Holds failed jobs safely | Needs monitoring to avoid neglect |

Each trade-off is accepted because the benefit outweighs the cost at our scale and reliability needs.

---

## 18. Capacity Summary

```
10,000,000 notifications/day
≈ 116/sec average
```

**Normal peak:** 700–1,000/sec

**Large burst:** ~10,000/sec

The design holds together at these rates because:

- **Queues absorb bursts** — a 10,000/sec spike just grows queue depth briefly; it does not stress the API or providers.
- **Workers scale horizontally** — more stateless workers drain faster.
- **Provider rate limits control outgoing traffic** — the hot path cannot overshoot a provider's limits.
- **Transactional traffic gets priority** — its dedicated workers and queue are never blocked by bulk volume.

The result is a system that is simple to explain, easy to operate, and realistic to defend: async by default, deduplicated and retried safely, and scaled with a handful of well-understood components.

---

*Part 2 — Notification Service system design for the Uncommon.org Software Engineer Instructor Practical Assessment.*