-- One database per service (database-per-service pattern). On AWS these live on one RDS PostgreSQL instance.
CREATE DATABASE users_db;
CREATE DATABASE courses_db;
CREATE DATABASE enrollments_db;
CREATE DATABASE assessments_db;
CREATE DATABASE payments_db;
