# One PostgreSQL instance and one database ("learnify"). Each service owns a schema in it (users, courses,
# enrollments, assessments, payments, communications, placements, ai) and never reads another's: the same
# separation as the eight databases in docker-compose.yml, without a setup step on AWS. Connections use TLS (sslmode=require).

resource "random_password" "db" {
  length  = 32
  special = false # letters and digits only: RDS forbids some symbols and none need escaping in a JDBC URL
}

resource "aws_db_subnet_group" "this" {
  name       = local.name
  subnet_ids = aws_subnet.private[*].id

  tags = { Name = local.name }
}

resource "aws_db_instance" "this" {
  identifier     = local.name
  engine         = "postgres"
  engine_version = var.db_engine_version
  instance_class = var.db_instance_class

  db_name  = "learnify"
  username = "learnify"
  password = random_password.db.result

  allocated_storage     = var.db_allocated_storage
  max_allocated_storage = var.db_max_allocated_storage
  storage_type          = "gp3"
  storage_encrypted     = true

  db_subnet_group_name   = aws_db_subnet_group.this.name
  vpc_security_group_ids = [aws_security_group.database.id]
  publicly_accessible    = false
  multi_az               = var.db_multi_az

  backup_retention_period    = var.db_backup_retention_days
  backup_window              = "20:00-21:00"         # UTC, 01:30-02:30 in India
  maintenance_window         = "sun:21:30-sun:22:30" # UTC
  auto_minor_version_upgrade = true
  copy_tags_to_snapshot      = true

  deletion_protection       = var.db_deletion_protection
  skip_final_snapshot       = false
  final_snapshot_identifier = "${local.name}-final-${random_id.suffix.hex}"

  tags = { Name = local.name }
}
