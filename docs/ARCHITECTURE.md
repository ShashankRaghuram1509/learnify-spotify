# Architecture

Learnify is six Spring Boot services behind one API gateway, and one Expo app that runs on Android, iPhone and the
web. Each service owns its data. Services call each other over HTTP when they need an answer now, and publish
events through RabbitMQ when something has happened.

```mermaid
flowchart LR
  app[Expo app<br/>Android, iOS, web] -->|HTTPS /api| gw[gateway :8080]
  gw --> us[user-service :8081]
  gw --> cs[course-service :8082]
  gw --> es[enrollment-service :8083]
  gw --> as[assessment-service :8084]
  gw --> ps[payment-service :8085]
  es -->|HTTP| cs
  es -->|HTTP| ps
  es -->|HTTP| us
  as -->|HTTP| cs
  as -->|HTTP| es
  ps -->|HTTP| cs
  cs -->|HTTP| es
  us & es & as & ps -.->|events| mq{{RabbitMQ<br/>learnify.events}}
  mq -.-> us & es
  cs & as --> s3[(Object storage<br/>public/ and private/)]
  app -.->|presigned upload and download| s3
```

## Services

| Service | Owns | Main endpoints |
| --- | --- | --- |
| **gateway** | nothing | Routes `/api/**` to the services by path and applies CORS. Spring Cloud Gateway. |
| **user-service** | accounts, roles, profiles, refresh tokens, plan subscriptions | `/api/auth/*` (sign up, sign in, refresh, sign out), `/api/users/me`, `/api/admin/users`, `/.well-known/jwks.json` |
| **course-service** | categories, courses, modules, lessons, resources, reviews | `/api/courses/**`, `/api/categories`, upload URLs for covers, intro videos, lesson files and resources |
| **enrollment-service** | enrollments, lesson progress, certificates | `/api/enrollments/**`, `/api/certificates/**` (including the PDF) |
| **assessment-service** | assignments, tests, submissions, attempts, proctoring events | `/api/assignments/**`, `/api/submissions/**`, upload URLs for attachments and answers |
| **payment-service** | plans catalog, payments | `/api/payments/**` (checkout, hosted checkout page, history), `/api/admin/payments` |

Each service is a module in `backend/`, next to `common/`, which holds what they share: security, error
responses, the outbox and event classes, storage, and the HTTP clients for calling each other.

## Data

Every service has its own PostgreSQL database locally (`users_db`, `courses_db`, ...), and its own schema in one
RDS database on AWS. No service reads another's tables: it asks the owner over HTTP, or reacts to the owner's
events. Flyway migrations live in each service (`src/main/resources/db/migration`) and run
on start. The shared outbox and processed-event tables come from `common` (`V1_0`); service migrations start at `V2`.
Demo courses sit apart, in `course-service/src/main/resources/db/demo`, and only load when switched on.

## Sign-in

user-service signs **RS256 access tokens** (15 minutes) and publishes its public key at `/.well-known/jwks.json`.
Every other service validates tokens against that key set, checks the issuer, and maps the `roles` claim to
`ROLE_student`, `ROLE_teacher` or `ROLE_admin`. **Refresh tokens** (30 days) are random strings, stored only as hashes and
replaced on every use. Presenting a used one again revokes all of that person's sessions, as does changing the password.

When a service calls another on someone's behalf, it forwards that person's token, so each service makes its own
access decision.

## Calls between services

| Caller | Calls | Why |
| --- | --- | --- |
| enrollment-service | course-service | course details, whether it is premium, its lessons |
| enrollment-service | payment-service | whether the person bought the course |
| enrollment-service | user-service | whether the person has an active plan |
| assessment-service | course-service | who teaches the course |
| assessment-service | enrollment-service | whether a student is enrolled |
| payment-service | course-service | the course's price |
| course-service | enrollment-service | whether the person is enrolled, before showing lesson content |

## Events

Services never publish straight to RabbitMQ inside a request. They write the event to an **outbox** table in the
same transaction as the change, and a background publisher sends it within about a second, with publisher confirms.
So an event is sent if and only if the change was saved.

| Routing key | Published by | Consumed by | Effect |
| --- | --- | --- | --- |
| `user.registered` | user-service | (none yet) | reserved for welcome emails |
| `payment.completed` | payment-service | user-service | a plan purchase starts the subscription |
| | | enrollment-service | a course purchase enrolls the buyer |
| `submission.graded` | assessment-service | enrollment-service | a test graded above 75% adds a 10% progress bonus |
| `course.completed` | enrollment-service | (none yet) | reserved for notifications |

All events go to the topic exchange `learnify.events`. Each consumer has its own durable queue. Handlers are
idempotent (they record each event id in `processed_events`), a failing message is retried 4 times with backoff,
and then it moves to the queue's dead-letter queue (`<queue>.dlq`) for inspection.

## Files

Uploads never pass through the services. The app asks for an upload URL, the service checks the person may upload
there and returns a **presigned PUT URL** (valid 15 minutes) for a key it chooses, and the app sends the file straight to storage:

- `public/...`: course covers and intro videos. Served by CloudFront on AWS.
- `private/...`: lesson files, course resources, assignment attachments and answers. Only reachable through a
  **presigned GET URL** (valid 10 minutes) that a service returns after checking access, for example that the person is
  enrolled, or teaches the course.

Locally the storage is RustFS, an S3-compatible server; on AWS it is S3.

## Rules worth knowing

- **Premium courses** need an active plan (Lite, Premium or Premium Pro, each for a year) or a purchase of that
  course; otherwise enrolling answers 402.
- **Progress** is the share of lessons completed plus test bonuses, capped at 100%. Each test graded above 75% adds
  10% once. At 100% enrollment-service issues a certificate numbered `LRN-<year>-<8 characters>`.
- **Timed tests** have a deadline set when the attempt starts (with 2 minutes' grace); a job closes expired attempts
  every minute. With proctoring on, the app reports tab switches, leaving the window or full screen, copy and paste,
  the app going to the background, and screenshots; 10 warnings fail the attempt, and a third failed attempt locks the
  test for 10 days.
- **Payments**: payment-service creates the Razorpay order and a hosted checkout page; the app opens it in a browser,
  and the page returns to the app with the result. The server checks Razorpay's payment signature (HMAC-SHA256 with
  the key secret) before it records success, then publishes `payment.completed`. Return addresses must be the app
  (`learnify://`) or an allowed web origin.

## Local and AWS

| | Local (`docker compose`) | AWS (`infra/aws`) |
| --- | --- | --- |
| Services | containers on one network | ECS Fargate, Service Connect (same names and ports) |
| Entry | gateway on port 8080 | CloudFront → internal load balancer → gateway |
| Database | PostgreSQL 17, a database per service | RDS PostgreSQL 17, a schema per service |
| Events | RabbitMQ 4 | Amazon MQ for RabbitMQ (AMQPS) |
| Files | RustFS (S3 API) | S3, public files through CloudFront |
| Secrets | `.env` and compose defaults | Secrets Manager |
| JWT key | generated into a volume on first start | generated by Terraform |
| Web app | `npm run web` | S3 behind the same CloudFront address |

The services read the same settings in both places; only the values differ (see `docker-compose.yml` and
`infra/aws/ecs.tf`).

## Not built yet

These parts of the original Supabase app are not ported yet: placements, chat and notifications (with email through
SES), video calls, the AI assistant (Bedrock), analytics dashboards, Razorpay webhooks for payments completed outside the
app, and rate limiting at the gateway.
