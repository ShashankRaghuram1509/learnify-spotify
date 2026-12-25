# Learnify

An e-learning platform for students, teachers and admins: courses with video, text and file lessons; enrollment,
progress and certificates; plans and course purchases through Razorpay; assignments and timed, proctored tests
with grading; live chat, notifications and video sessions; job placements; an AI study assistant; and analytics.

This is a rebuild of the original Supabase web app as **Java Spring Boot microservices** and **one React Native
(Expo) app** that builds for **Android, iPhone and the web**, ready to deploy on **AWS**.

| Path | What it is |
| --- | --- |
| [`backend/`](backend) | Nine Spring Boot 4 services (Java 17) in one Maven build: gateway, user, course, enrollment, assessment, payment, communication, placement, ai |
| [`backend/e2e/`](backend/e2e) | Tests that use the running system through its API, the way the app does |
| [`mobile/`](mobile) | The Expo app (SDK 58): Android, iOS and web from one codebase |
| [`docker-compose.yml`](docker-compose.yml) | The whole backend on your machine: services, PostgreSQL, RabbitMQ, S3-compatible storage and a test mailbox |
| [`infra/aws/`](infra/aws) | Terraform for AWS: ECS Fargate, RDS PostgreSQL, Amazon MQ, S3 and CloudFront |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the services, data, events and files fit together |
| `src/`, `supabase/`, `.env`, root `package.json` | The original Supabase web app. Nothing uses it any more; it is kept for reference until you delete it |

## Run it on your machine

You need Docker Desktop with about 6 GB of memory, and Node.js 22 or newer for the app and the API tests.

```powershell
docker compose up -d --build
```

The first build downloads everything and takes several minutes. When `docker compose ps` shows the services as
healthy:

- API: http://localhost:8080 (try http://localhost:8080/api/courses)
- Test mailbox: http://localhost:8025. Every email the platform sends lands here, such as password codes
- RabbitMQ console: http://localhost:15672
- Storage console: http://localhost:9001

The login details for the RabbitMQ and storage consoles are in `docker-compose.yml` and are for local use only.

**Demo accounts** are created on first start: `student@learnify.test`, `teacher@learnify.test` and
`admin@learnify.test`. They share the password set as `SEED_DEMO_PASSWORD` in [`.env.example`](.env.example).

**Local settings**: copy `.env.example` to `.env.local`, change what you need, and start the backend with:

```powershell
docker compose --env-file .env.local up -d
```

Use this form every time, also with `--build`: plain `docker compose up` goes back to the defaults. Git ignores
`.env.local`, so keys are safe there. Never put keys in `.env`: that file belongs to the original web app
and is committed.

**Payments** run in simulated mode locally: the checkout page has a test button and no money moves. To try
Razorpay's test mode, set `PAYMENTS_PROVIDER=razorpay` and your test keys in `.env.local`.

**The AI assistant** gives test answers locally and says so on screen. For real answers from Claude, set
`AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env.local`; the API charges per question.

**Jobs from other boards** (Adzuna, and JSearch on RapidAPI) appear next to Learnify's own openings once their keys are
in `.env.local`.

### The app

```powershell
cd mobile
npm install
npm run web
```

The web version opens at http://localhost:19006.

**On a phone**: install Expo Go, run `npx expo start` in `mobile/` and scan the QR code. The phone and the computer
must be on the same Wi-Fi. The app finds the API through the computer running Expo, but file links and the checkout
page use the address in `PUBLIC_HOST`: set it in `.env.local` to your computer's LAN IP (see `ipconfig`), run
`docker compose --env-file .env.local up -d`, and allow ports 8080 and 9000 through Windows Firewall.

**Emulators**: `npm run android` with an Android Studio emulator running, or `npm run ios` on a Mac. Set `PUBLIC_HOST`
as above so uploads and downloads work.

**The look** is a shelf of illustrated textbooks. Every course gets a printed cover: the drawing comes from words in its
title and the colours from its id, and those colours fill its pages. A subject without a drawing gets a pattern of
blocks; to add a drawing, add a scene and its words to `mobile/src/components/art.tsx`. Around the covers each colour has
one job: blue ink is what you can press, yellow highlighter is where you are and the main button on a cover, the red pen
is a teacher's marks and missed deadlines, and green is done or paid. The colours, fonts and sizes for light and dark
are in `mobile/src/theme.ts`, and the shared pieces are in `mobile/src/components/`.

If you run the services with Maven instead of Docker, user-service takes port 8081, which is also Expo's default:
start Expo with `npx expo start --port 19000`.

## Android and iPhone builds

Expo Application Services (EAS) builds the apps in the cloud, so you need neither Android Studio nor a Mac.

1. **Make the app yours.** In `mobile/app.json`, change `ios.bundleIdentifier` and `android.package` from
   `com.learnify.app` to an id you own, such as `com.yourcompany.learnify`. It cannot change once the app is published.
2. **Point the builds at your backend.** In `mobile/eas.json`, set `EXPO_PUBLIC_API_URL` for each profile: `preview`
   to a test backend (`http://<your LAN IP>:8080` works for phones on your Wi-Fi), `production` to your AWS address
   (`terraform output app_url`, always HTTPS).
3. **Build.**

   ```powershell
   npm install -g eas-cli
   eas login
   eas init
   eas build --platform android --profile preview
   ```

   This produces an **APK** that installs on any Android phone, with a download link and QR code.

   **iPhone** apps cannot be installed from a file the way an APK can: Apple requires every app to be signed. With an
   Apple Developer Program membership (US$99 a year), `eas device:create` registers your test iPhones and
   `eas build --platform ios --profile preview` builds for them. For TestFlight and the stores:

   ```powershell
   eas build --platform all --profile production
   eas submit --platform all
   ```

   Publishing needs a Google Play developer account (US$25, once) and an App Store Connect account.

### Push notifications

Notifications always appear inside the app and, for the important ones, by email. To also send them to phones that have
the app closed:

1. Run `eas init` (step 3 above). Expo's push service needs the project id it writes into the app's configuration.
2. **Android**: create a Firebase project, add an Android app with your package id, and upload its FCM V1 service
   account key with `eas credentials`. **iPhone**: `eas build` offers to create the push key for you.
3. Start the backend with `PUSH_ENABLED=true` (in `.env.local`, or `push_enabled = true` in Terraform), and install a new
   build. Expo Go on Android cannot receive push notifications.

Builds whose API address starts with `http://` allow plain HTTP on the phone (see `mobile/app.config.ts`);
production builds should use the `https://` address.

## Deploy to AWS

[`infra/aws`](infra/aws) creates the whole stack with Terraform. One CloudFront address serves the web app, the API
and course media over HTTPS, so you need no domain to start. The services run on ECS Fargate in private subnets,
with RDS PostgreSQL, Amazon MQ for RabbitMQ and S3; email goes through SES and the assistant can use Claude on Bedrock.
The [AWS guide](infra/aws/README.md) has the steps, the expected
cost (roughly US$260–310 a month with the defaults) and how to tear it down. Nothing is created until you run
`terraform apply` yourself.

## Checks

```powershell
cd backend; .\mvnw.cmd test
```

```powershell
cd mobile; npx tsc --noEmit; npx expo lint
```

```powershell
cd infra/aws; terraform init -backend=false; terraform test
```

The Terraform test runs against a mocked AWS provider, so it needs no AWS account.

With the backend running (started with `--env-file .env.local` if you have that file), these walk through whole journeys over HTTP: buying a course, taking a proctored test,
live chat, applying for a job, refunds, deleting an account:

```powershell
cd backend/e2e; npm test
```

They create their own accounts and courses (named "E2E ..."), so run them against a local or test system only. The webhook
tests need the backend started with a `RAZORPAY_WEBHOOK_SECRET`; without one they are skipped.

## Status

Every screen of the original Supabase app has its counterpart here, except the About page, which belongs on a marketing
site. Its video transcription function was not connected to any screen and was left out. What the app does now:

**Learning:** sign-up and sign-in with student, teacher and admin roles; profiles; the course catalog with categories,
search and reviews; course authoring (details, curriculum, video, text and file lessons, resources, uploads,
publishing); enrollment, progress and PDF certificates; plans and course purchases with Razorpay; assignments and
timed, proctored tests with grading.

**People:** live chat between students and their teachers; video sessions that students request and teachers accept;
notifications in the app, by email and by push; password reset by email code; a contact form; account deletion, which
both app stores require.

**Careers:** companies and job openings, applications with a résumé, teacher recommendations with a PDF letter, saved jobs, and
search on outside job boards.

**Insight:** an AI assistant that knows the lesson the student is in; progress for students; performance and earnings
for teachers; and analytics, reviews and refunds for admins.

**Underneath:** Razorpay webhooks, so a payment counts even if the buyer closes the app; rate limits at the gateway; and
events that survive a crash of any service.

**Try before you launch.** These need accounts or devices of your own, so they have not been exercised for real yet: the
app installed on a phone, Razorpay with your keys, a deployment to your AWS account, email through SES, push
notifications, and answers from Claude.

The original Supabase app in `src/` and `supabase/` is no longer needed and can be deleted.
