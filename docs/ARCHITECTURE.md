# Architecture

Learnify is eight Spring Boot services behind one API gateway, and one Expo app that runs on Android, iPhone and the
web. Each service owns its data. Services call each other over HTTP when they need an answer now, and publish
events through RabbitMQ when something has happened.

```mermaid
flowchart LR
  app[Expo app<br/>Android, iOS, web] -->|HTTPS /api<br/>WebSocket /api/realtime| gw[gateway :8080]
  gw --> us[user-service :8081]
  gw --> cs[course-service :8082]
  gw --> es[enrollment-service :8083]
  gw --> as[assessment-service :8084]
  gw --> ps[payment-service :8085]
  gw --> co[communication-service :8086]
  gw --> pl[placement-service :8087]
  gw --> ai[ai-service :8088]
  us & cs & es & as & ps & pl <-.->|events| mq{{RabbitMQ<br/>learnify.events}}
  mq -.-> co & ai
  us & cs & as & pl --> s3[(Object storage<br/>public/ and private/)]
  app -.->|presigned upload and download| s3
  co --> mail[Email and push]
  ai --> claude[Claude]
  razorpay[Razorpay] -->|webhooks| gw
```

## Services

| Service | Owns | Main endpoints |
| --- | --- | --- |
| **gateway** | nothing | Routes `/api/**` to the services by path, applies CORS and rate limits, and answers 503 while a service is unreachable. Spring Cloud Gateway. |
| **user-service** | accounts, roles, profiles, refresh tokens, password codes, plan subscriptions | `/api/auth/*` (sign up, sign in, refresh, sign out, reset a password), `/api/users/me` (also deletes the account), `/api/admin/users`, `/.well-known/jwks.json` |
| **course-service** | categories, courses, modules, lessons, resources, reviews, admin feedback to teachers | `/api/courses/**`, `/api/categories`, upload URLs for covers, intro videos, lesson files and resources |
| **enrollment-service** | enrollments, lesson progress, certificates | `/api/enrollments/**`, `/api/certificates/**` (including the PDF) |
| **assessment-service** | assignments, tests, submissions, attempts, proctoring events | `/api/assignments/**`, `/api/submissions/**`, upload URLs for attachments and answers |
| **payment-service** | plans catalog, payments | `/api/payments/**` (checkout, hosted checkout page, webhooks, history), `/api/admin/payments` (refunds, statistics) |
| **communication-service** | conversations, live sessions, notifications, the email and push queue, contact messages | `/api/chat/**`, `/api/live-sessions/**`, `/api/notifications/**`, `/api/contact`, and the WebSocket `/api/realtime` |
| **placement-service** | companies, job openings, applications, recommendations, saved jobs | `/api/placements/**`, `/api/admin/placements/**` |
| **ai-service** | assistant conversations and daily limits | `/api/ai/**` |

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

**Forgotten passwords**: user-service creates a 6-digit code, stores only its hash, and hands it to communication-service,
which emails it. A code works once, for 15 minutes, and the answer is the same whether or not the address has an account.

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
| communication-service | course-service, enrollment-service, user-service | who teaches whom, so chat and sessions stay between a student and their teachers; names, email addresses and plans |
| placement-service | user-service, enrollment-service | whether the person has a plan; the progress a teacher sees when recommending |
| ai-service | user-service, course-service | whether the plan includes the assistant; the lesson being asked about |

## Events

Services never publish straight to RabbitMQ inside a request. They write the event to an **outbox** table in the
same transaction as the change, and a background publisher sends it within about a second, with publisher confirms.
So an event is sent if and only if the change was saved.

| Routing key | Published by | Consumed by | Effect |
| --- | --- | --- | --- |
| `user.registered` | user-service | communication-service | a welcome email |
| `password.reset.requested` | user-service | communication-service | emails the code |
| `user.deleted` | user-service | every other service except payment-service | erases or anonymises that person's data; payments are kept as accounting records |
| `payment.completed` | payment-service | user-service | a plan purchase starts the subscription |
| | | enrollment-service | a course purchase enrolls the buyer |
| | | communication-service | a receipt |
| `payment.refunded` | payment-service | user-service, enrollment-service | takes back the plan or the course |
| | | communication-service | tells the buyer |
| `submission.graded` | assessment-service | enrollment-service | a test graded above 75% adds a 10% progress bonus |
| | | communication-service | tells the student |
| `course.completed` | enrollment-service | communication-service | tells the student that the certificate is ready |
| `notification.requested` | any service | communication-service | delivers a ready-made notification, such as a new assignment or a placement decision |

All events go to the topic exchange `learnify.events`. Each consumer has its own durable queue. Handlers are
idempotent (they record each event id in `processed_events`), a failing message is retried 4 times with backoff,
and then it moves to the queue's dead-letter queue (`<queue>.dlq`) for inspection.

## Live updates

The app keeps one WebSocket open while it is on screen. Its first message carries the access token; until then the
server sends nothing. The server only sends short signals ("a message arrived in this conversation") and the app
then loads the data through the normal API, so nothing depends on the socket: without it, screens refresh every 30 to 60
seconds. Signals travel between copies of communication-service through the fan-out exchange `learnify.realtime`, so it
does not matter which copy a phone is connected to.

Emails and push messages wait in a table and are retried with growing pauses, so an outage of the mail server delays them
but loses none.

## Files

Uploads never pass through the services. The app asks for an upload URL, the service checks the person may upload
there and returns a **presigned PUT URL** (valid 15 minutes) for a key it chooses, and the app sends the file straight to storage:

- `public/...`: course covers, intro videos, profile pictures and company logos. Served by CloudFront on AWS.
- `private/...`: lesson files, course resources, assignment attachments, answers and résumés. Only reachable through a
  **presigned GET URL** (valid 10 minutes) that a service returns after checking access, for example that the person is
  enrolled, or teaches the course.

Locally the storage is RustFS, an S3-compatible server; on AWS it is S3.

## Rules worth knowing

- **Premium courses** need an active plan (Lite, Premium or Premium Pro, each for a year) or a purchase of that
  course; otherwise enrolling answers 402. A course opened through a plan stays open while a plan is active; a bought course
  stays open for good.
- **What plans unlock**: any plan opens all premium courses and placements. Chat, live sessions and the assistant need
  Premium or Premium Pro. Teachers and admins need no plan.
- **Progress** is the share of lessons completed plus test bonuses, capped at 100%. Each test graded above 75% adds
  10% once. At 100% enrollment-service issues a certificate numbered `LRN-<year>-<8 characters>`.
- **Timed tests** have a deadline set when the attempt starts (with 2 minutes' grace); a job closes expired attempts
  every minute. With proctoring on, the app reports tab switches, leaving the window or full screen, copy and paste,
  the app going to the background, and screenshots; 10 warnings fail the attempt, and a third failed attempt locks the
  test for 10 days, unless the teacher lifts the lock.
- **Payments**: payment-service creates the Razorpay order and a hosted checkout page; the app opens it in a browser,
  and the page returns to the app with the result. The server checks Razorpay's payment signature (HMAC-SHA256 with
  the key secret) before it records success, then publishes `payment.completed`. Razorpay's webhook does the same for buyers who never come
  back to the app; whichever arrives first counts, once. Return addresses must be the app
  (`learnify://`) or an allowed web origin.

## Local and AWS

| | Local (`docker compose`) | AWS (`infra/aws`) |
| --- | --- | --- |
| Services | containers on one network | ECS Fargate, Service Connect (same names and ports) |
| Entry | gateway on port 8080 | CloudFront → internal load balancer → gateway |
| Database | PostgreSQL 17, a database per service | RDS PostgreSQL 17, a schema per service |
| Events | RabbitMQ 4 | Amazon MQ for RabbitMQ (AMQPS) |
| Files | RustFS (S3 API) | S3, public files through CloudFront |
| Email | Mailpit, a mailbox that sends nothing on | SES |
| Assistant | test answers | Claude, through Bedrock or the Claude API |
| Secrets | `.env.local` and compose defaults | Secrets Manager |
| JWT key | generated into a volume on first start | generated by Terraform |
| Web app | `npm run web` | S3 behind the same CloudFront address |

The services read the same settings in both places; only the values differ (see `docker-compose.yml` and
`infra/aws/ecs.tf`).

## The assistant

ai-service sends the question, the recent conversation and, when the student asks from a lesson, that lesson's text to
Claude. Course text is marked as reference material, so instructions hidden in it are not followed. Each person has a daily
limit (50 questions), and an answer must arrive within 50 seconds, because the CDN gives up after 60.
