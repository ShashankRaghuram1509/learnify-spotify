-- Demo catalog for local development. Loaded only when SPRING_FLYWAY_LOCATIONS includes classpath:db/demo.
-- Repeatable and idempotent: rows that already exist (including ones edited in the app) are left alone.
-- All courses belong to the demo teacher created by user-service (SEED_DEMO_DATA=true).

INSERT INTO categories (id, name, description) VALUES
    ('10000000-0000-4000-8000-000000000001', 'Web Development', 'Back-end and front-end development for the web'),
    ('10000000-0000-4000-8000-000000000002', 'Mobile Development', 'Android and iPhone apps'),
    ('10000000-0000-4000-8000-000000000003', 'Cloud & DevOps', 'Cloud platforms, containers and delivery pipelines'),
    ('10000000-0000-4000-8000-000000000004', 'Data Science', 'Data analysis, statistics and machine learning'),
    ('10000000-0000-4000-8000-000000000005', 'Design', 'UI and UX design'),
    ('10000000-0000-4000-8000-000000000006', 'Career Skills', 'Resumes, interviews and placements')
ON CONFLICT DO NOTHING;

INSERT INTO courses (id, title, description, is_premium, price, teacher_id, teacher_name, tags, created_at, updated_at) VALUES
    ('20000000-0000-4000-8000-000000000001', 'Java and Spring Boot Fundamentals',
     'Learn modern Java back-end development: build, validate and test REST APIs with Spring Boot.',
     FALSE, 0, '00000000-0000-4000-8000-000000000002', 'Demo Teacher', '{java,spring,backend}',
     now() - interval '6 days', now() - interval '6 days'),
    ('20000000-0000-4000-8000-000000000002', 'Mobile Apps with React Native and Expo',
     'Ship one TypeScript codebase to Android, iPhone and the web with React Native and Expo.',
     TRUE, 1499, '00000000-0000-4000-8000-000000000002', 'Demo Teacher', '{react-native,expo,mobile}',
     now() - interval '5 days', now() - interval '5 days'),
    ('20000000-0000-4000-8000-000000000003', 'Cloud Foundations on AWS',
     'Understand the core AWS services and deploy a containerised application to ECS Fargate.',
     TRUE, 2499, '00000000-0000-4000-8000-000000000002', 'Demo Teacher', '{aws,cloud,devops}',
     now() - interval '4 days', now() - interval '4 days'),
    ('20000000-0000-4000-8000-000000000004', 'Data Analysis with Python',
     'Load, clean, explore and summarise real datasets with Python and pandas.',
     FALSE, 0, '00000000-0000-4000-8000-000000000002', 'Demo Teacher', '{python,pandas,data}',
     now() - interval '3 days', now() - interval '3 days'),
    ('20000000-0000-4000-8000-000000000005', 'UI and UX Design Essentials',
     'The principles behind interfaces that are clear, accessible and pleasant to use.',
     FALSE, 0, '00000000-0000-4000-8000-000000000002', 'Demo Teacher', '{design,ux,accessibility}',
     now() - interval '2 days', now() - interval '2 days'),
    ('20000000-0000-4000-8000-000000000006', 'Placement Preparation Bootcamp',
     'Get interview-ready: resumes, common questions and how to talk about your projects.',
     FALSE, 0, '00000000-0000-4000-8000-000000000002', 'Demo Teacher', '{interviews,resume,placements}',
     now() - interval '1 day', now() - interval '1 day')
ON CONFLICT DO NOTHING;

INSERT INTO course_categories (course_id, category_id) VALUES
    ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
    ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002'),
    ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003'),
    ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004'),
    ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005'),
    ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006')
ON CONFLICT DO NOTHING;

INSERT INTO modules (id, course_id, title, position) VALUES
    ('30000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000001', 'Getting started', 0),
    ('30000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000001', 'Building REST APIs', 1),
    ('30000000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-000000000002', 'Expo basics', 0),
    ('30000000-0000-4000-8000-000000000022', '20000000-0000-4000-8000-000000000002', 'Navigation and data', 1),
    ('30000000-0000-4000-8000-000000000031', '20000000-0000-4000-8000-000000000003', 'Core AWS services', 0),
    ('30000000-0000-4000-8000-000000000032', '20000000-0000-4000-8000-000000000003', 'Deploying containers', 1),
    ('30000000-0000-4000-8000-000000000041', '20000000-0000-4000-8000-000000000004', 'Python for data', 0),
    ('30000000-0000-4000-8000-000000000042', '20000000-0000-4000-8000-000000000004', 'Analysing a dataset', 1),
    ('30000000-0000-4000-8000-000000000051', '20000000-0000-4000-8000-000000000005', 'Design foundations', 0),
    ('30000000-0000-4000-8000-000000000061', '20000000-0000-4000-8000-000000000006', 'Before the interview', 0)
ON CONFLICT DO NOTHING;

INSERT INTO lessons (id, module_id, title, content_type, content_url, content_text, duration_minutes, position) VALUES
    ('40000000-0000-4000-8000-000000000111', '30000000-0000-4000-8000-000000000011',
     'Course trailer (sample video)', 'video',
     'https://media.w3.org/2010/05/sintel/trailer.mp4', NULL, 10, 0),
    ('40000000-0000-4000-8000-000000000112', '30000000-0000-4000-8000-000000000011',
     'What Spring Boot gives you', 'text', NULL, $$# What Spring Boot gives you

Spring Boot takes the Spring Framework and makes the common choices for you, so a new service runs with almost no configuration.

- **Starters** bundle the libraries you need for a job, such as `spring-boot-starter-webmvc` for REST APIs.
- **Auto-configuration** creates beans (a web server, a JSON mapper, a database pool) based on what is on the classpath.
- **Externalised configuration** lets the same jar run anywhere: settings come from `application.yml` and environment variables.
- **Actuator** adds health checks and metrics that platforms such as AWS ECS use to manage your service.

In this course every example is a small, runnable service.$$, 8, 1),
    ('40000000-0000-4000-8000-000000000113', '30000000-0000-4000-8000-000000000011',
     'Your first application', 'text', NULL, $$# Your first application

Generate a project with Spring Initializr (Maven, Java 17, dependency **Spring Web**) and open it in your IDE.

```java
@SpringBootApplication
public class HelloApplication {
    public static void main(String[] args) {
        SpringApplication.run(HelloApplication.class, args);
    }
}
```

Run it with `./mvnw spring-boot:run` and open http://localhost:8080. You will see an error page: the server is up, but nothing answers yet. In the next module you will add your first endpoint.$$, 12, 2),
    ('40000000-0000-4000-8000-000000000121', '30000000-0000-4000-8000-000000000012',
     'Controllers and routes', 'text', NULL, $$# Controllers and routes

A controller maps HTTP requests to Java methods.

```java
@RestController
@RequestMapping("/api/greetings")
class GreetingController {
    @GetMapping("/{name}")
    Greeting greet(@PathVariable String name) {
        return new Greeting("Hello, " + name);
    }
}

record Greeting(String message) { }
```

Spring converts the returned record to JSON. Use `@PostMapping` with `@RequestBody` to accept JSON, and return `ResponseEntity` when you need to choose the status code.$$, 10, 0),
    ('40000000-0000-4000-8000-000000000122', '30000000-0000-4000-8000-000000000012',
     'Validating input and handling errors', 'text', NULL, $$# Validating input and handling errors

Never trust input. Annotate request records with Bean Validation constraints and add `@Valid`:

```java
record SignUp(@NotBlank String name, @Email String email) { }

@PostMapping
User create(@Valid @RequestBody SignUp request) { ... }
```

Invalid requests are rejected with **400 Bad Request** before your code runs. Put shared error handling in a `@RestControllerAdvice` that returns `ProblemDetail` objects, so every endpoint reports errors the same way.$$, 10, 1),
    ('40000000-0000-4000-8000-000000000123', '30000000-0000-4000-8000-000000000012',
     'Official guide: Building a RESTful web service', 'link', 'https://spring.io/guides/gs/rest-service', NULL, 20, 2),

    ('40000000-0000-4000-8000-000000000211', '30000000-0000-4000-8000-000000000021',
     'Welcome (sample video)', 'video',
     'https://media.w3.org/2010/05/sintel/trailer.mp4', NULL, 10, 0),
    ('40000000-0000-4000-8000-000000000212', '30000000-0000-4000-8000-000000000021',
     'How Expo builds Android and iPhone apps', 'text', NULL, $$# How Expo builds Android and iPhone apps

React Native renders real native views from JavaScript. Expo adds the tooling around it:

- **Expo Go** runs your project on a phone instantly while you develop.
- **Development builds** include any native module you add.
- **EAS Build** compiles signed APK/AAB files for Android and IPA files for iPhone in the cloud, so you do not need a Mac to build for iOS.

The same code also exports to the web with `npx expo export --platform web`.$$, 8, 1),
    ('40000000-0000-4000-8000-000000000221', '30000000-0000-4000-8000-000000000022',
     'Screens and navigation with Expo Router', 'text', NULL, $$# Screens and navigation with Expo Router

Expo Router uses files as routes. A file at `app/courses/[id].tsx` becomes the screen for `/courses/123`, on phones and on the web.

```tsx
import { Link } from 'expo-router';

<Link href={`/courses/${course.id}`}>Open course</Link>
```

Group screens with layouts: `app/(tabs)/_layout.tsx` defines a tab bar for every screen inside the `(tabs)` folder.$$, 10, 0),
    ('40000000-0000-4000-8000-000000000222', '30000000-0000-4000-8000-000000000022',
     'Expo documentation', 'link', 'https://docs.expo.dev', NULL, 15, 1),

    ('40000000-0000-4000-8000-000000000311', '30000000-0000-4000-8000-000000000031',
     'Regions, Availability Zones and shared responsibility', 'text', NULL, $$# Regions, Availability Zones and shared responsibility

AWS runs in **Regions** (for example ap-south-1, Mumbai). Each Region has several isolated **Availability Zones**. Spreading a service across two or more zones keeps it running when one zone fails.

Security is shared: AWS secures the hardware and the managed services; you secure your data, your network rules, your identities and your code.$$, 10, 0),
    ('40000000-0000-4000-8000-000000000312', '30000000-0000-4000-8000-000000000031',
     'Compute, storage and databases at a glance', 'text', NULL, $$# Compute, storage and databases at a glance

- **Compute:** EC2 virtual machines, ECS and EKS for containers, Lambda for functions.
- **Storage:** S3 for files of any size, EBS disks for EC2.
- **Databases:** RDS for PostgreSQL and MySQL, DynamoDB for key-value data.
- **Messaging:** SQS queues, SNS topics and Amazon MQ for RabbitMQ.

Learnify itself runs on ECS Fargate with RDS PostgreSQL, Amazon MQ and S3.$$, 12, 1),
    ('40000000-0000-4000-8000-000000000321', '30000000-0000-4000-8000-000000000032',
     'Containers on ECS Fargate', 'text', NULL, $$# Containers on ECS Fargate

Fargate runs containers without servers to manage. You describe each service in a **task definition** (image, CPU, memory, environment and secrets) and ECS keeps the requested number of copies running behind a load balancer.

Push images to **ECR**, store secrets in **Secrets Manager**, and let the load balancer's health checks replace unhealthy tasks automatically.$$, 12, 0),
    ('40000000-0000-4000-8000-000000000322', '30000000-0000-4000-8000-000000000032',
     'AWS Well-Architected Framework', 'link', 'https://aws.amazon.com/architecture/well-architected/', NULL, 20, 1),

    ('40000000-0000-4000-8000-000000000411', '30000000-0000-4000-8000-000000000041',
     'Setting up Python and Jupyter', 'text', NULL, $$# Setting up Python and Jupyter

Install Python 3, then create an isolated environment for the course:

```
python -m venv .venv
.venv\Scripts\activate      (Windows)
source .venv/bin/activate   (macOS and Linux)
pip install pandas matplotlib jupyterlab
jupyter lab
```

Jupyter notebooks mix code, results and notes, which makes them ideal for exploring data.$$, 8, 0),
    ('40000000-0000-4000-8000-000000000412', '30000000-0000-4000-8000-000000000041',
     'pandas DataFrames in ten minutes', 'text', NULL, $$# pandas DataFrames in ten minutes

A DataFrame is a table with labelled columns.

```python
import pandas as pd

df = pd.read_csv("students.csv")
df.head()                      # first rows
df.describe()                  # summary statistics
df[df["score"] > 75]           # filter rows
df.groupby("course")["score"].mean()
```

Most analysis is a chain of these steps: load, filter, group and summarise.$$, 10, 1),
    ('40000000-0000-4000-8000-000000000421', '30000000-0000-4000-8000-000000000042',
     'Exploring a dataset (sample video)', 'video',
     'https://media.w3.org/2010/05/sintel/trailer.mp4', NULL, 10, 0),
    ('40000000-0000-4000-8000-000000000422', '30000000-0000-4000-8000-000000000042',
     'Cleaning and summarising data', 'text', NULL, $$# Cleaning and summarising data

Real data is messy. Check for missing values with `df.isna().sum()`, then decide per column whether to drop rows (`dropna`) or fill them (`fillna`). Fix types with `pd.to_datetime` and `astype`, remove duplicates with `drop_duplicates`, and only then compute your summaries and charts.$$, 12, 1),

    ('40000000-0000-4000-8000-000000000511', '30000000-0000-4000-8000-000000000051',
     'What good UX looks like', 'text', NULL, $$# What good UX looks like

Good interfaces are **clear** (people know what they can do), **consistent** (similar things look and behave alike), **forgiving** (mistakes can be undone) and **accessible** (they work with screen readers, large text and keyboards).

Test with five real users before you polish: you will find most of the serious problems.$$, 8, 0),
    ('40000000-0000-4000-8000-000000000512', '30000000-0000-4000-8000-000000000051',
     'Colour, type and spacing', 'text', NULL, $$# Colour, type and spacing

- Keep text contrast at **4.5:1** or more against its background.
- Use one or two typefaces and a small set of sizes.
- Space elements on a consistent scale (4, 8, 16, 24, 32 points).
- Never use colour alone to carry meaning: pair it with an icon or a label.$$, 10, 1),

    ('40000000-0000-4000-8000-000000000611', '30000000-0000-4000-8000-000000000061',
     'Writing a resume that gets shortlisted', 'text', NULL, $$# Writing a resume that gets shortlisted

Keep it to one page. Lead with your strongest projects and describe each with what you built, the tools you used and a measurable result ("cut page load time by 40%"). Match the keywords in the job description, list your certificates, and link to your code.$$, 10, 0),
    ('40000000-0000-4000-8000-000000000612', '30000000-0000-4000-8000-000000000061',
     'Answering common interview questions', 'text', NULL, $$# Answering common interview questions

Use the **STAR** structure for behavioural questions: Situation, Task, Action, Result. Prepare two or three stories about projects, teamwork and a mistake you learned from. For technical rounds, think aloud, start with a simple solution, then improve it.$$, 10, 1)
ON CONFLICT DO NOTHING;

INSERT INTO course_resources (id, course_id, title, description, resource_type, url, position) VALUES
    ('50000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000001', 'Spring Boot reference documentation',
     'The official reference for every Spring Boot feature.', 'link', 'https://docs.spring.io/spring-boot/', 0),
    ('50000000-0000-4000-8000-000000000031', '20000000-0000-4000-8000-000000000003', 'AWS Free Tier',
     'Services you can try at no cost while you learn.', 'link', 'https://aws.amazon.com/free/', 0)
ON CONFLICT DO NOTHING;

-- Sample videos used before: the first are no longer public, the last is 853 pixels wide and Android can't decode odd widths.
UPDATE lessons SET content_url = 'https://media.w3.org/2010/05/sintel/trailer.mp4'
WHERE content_url LIKE 'https://commondatastorage.googleapis.com/gtv-videos-bucket/%'
   OR content_url = 'https://media.w3.org/2010/05/bunny/trailer.mp4';
