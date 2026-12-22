# Learnify

An e-learning platform for students, teachers and admins: courses with video, text and file lessons; enrollment,
progress and certificates; plans and course purchases through Razorpay; assignments and timed, proctored tests
with grading.

This is a rebuild of the original Supabase web app as **Java Spring Boot microservices** and **one React Native
(Expo) app** that builds for **Android, iPhone and the web**, ready to deploy on **AWS**.

| Path | What it is |
| --- | --- |
| [`backend/`](backend) | Six Spring Boot 4 services (Java 17) in one Maven build: gateway, user, course, enrollment, assessment, payment |
| [`mobile/`](mobile) | The Expo app (SDK 58): Android, iOS and web from one codebase |
| [`docker-compose.yml`](docker-compose.yml) | The whole backend on your machine: services, PostgreSQL, RabbitMQ and S3-compatible storage |
| [`infra/aws/`](infra/aws) | Terraform for AWS: ECS Fargate, RDS PostgreSQL, Amazon MQ, S3 and CloudFront |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the services, data, events and files fit together |
| `src/`, `supabase/`, root `package.json` | The original Supabase web app, kept as the reference for features not ported yet (see the end of this page) |

## Run it on your machine

You need Docker Desktop, and Node.js 20 or newer for the app.

```powershell
docker compose up -d --build
```

The first build downloads everything and takes several minutes. When `docker compose ps` shows the services as
healthy:

- API: http://localhost:8080 (try http://localhost:8080/api/courses)
- RabbitMQ console: http://localhost:15672
- Storage console: http://localhost:9001

The login details for both consoles are in `docker-compose.yml` and are for local use only.

**Demo accounts** are created on first start: `student@learnify.test`, `teacher@learnify.test` and
`admin@learnify.test`. They share the password set as `SEED_DEMO_PASSWORD` in [`.env.example`](.env.example).
To change it, or any other local setting, copy `.env.example` to `.env`.

**Payments** run in simulated mode locally: the checkout page has a test button and no money moves. To try
Razorpay's test mode, set `PAYMENTS_PROVIDER=razorpay` and your test keys in `.env`.

### The app

```powershell
cd mobile
npm install
npm run web
```

The web version opens at http://localhost:19006.

**On a phone**: install Expo Go, run `npx expo start` in `mobile/` and scan the QR code. The phone and the computer
must be on the same Wi-Fi. The app finds the API through the computer running Expo, but file links and the checkout
page use the address in `PUBLIC_HOST`: set it in `.env` to your computer's LAN IP (see `ipconfig`), run
`docker compose up -d` again, and allow ports 8080 and 9000 through Windows Firewall.

**Emulators**: `npm run android` with an Android Studio emulator running, or `npm run ios` on a Mac. Set `PUBLIC_HOST`
as above so uploads and downloads work.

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

Builds whose API address starts with `http://` allow plain HTTP on the phone (see `mobile/app.config.ts`);
production builds should use the `https://` address.

## Deploy to AWS

[`infra/aws`](infra/aws) creates the whole stack with Terraform. One CloudFront address serves the web app, the API
and course media over HTTPS, so you need no domain to start. The services run on ECS Fargate in private subnets,
with RDS PostgreSQL, Amazon MQ for RabbitMQ and S3. The [AWS guide](infra/aws/README.md) has the steps, the expected
cost (roughly US$200–250 a month with the defaults) and how to tear it down. Nothing is created until you run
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

## Status

**Ported:** sign-up and sign-in with student, teacher and admin roles; profiles; the course catalog with categories,
search and reviews; course authoring (details, curriculum, video, text and file lessons, resources, uploads,
publishing); enrollment, progress and PDF certificates; plans and course purchases with Razorpay; assignments and
timed, proctored tests with grading; home screens for each role; admin screens for users, instructors and payments.

**Not ported yet:** placements, chat and notifications (with email through Amazon SES), video calls, the AI
assistant (Amazon Bedrock), analytics, Razorpay webhooks and rate limiting at the gateway. The original Supabase app
in `src/` and `supabase/` shows how they worked; delete it once everything has moved over.
