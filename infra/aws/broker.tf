# RabbitMQ on Amazon MQ carries the domain events (topic exchange learnify.events). The services declare their
# own exchanges and queues on start, exactly as against the local broker, and connect with AMQPS on 5671.

resource "random_password" "mq" {
  length  = 32
  special = false # Amazon MQ forbids commas, colons and equals signs in passwords
}

resource "aws_mq_broker" "this" {
  broker_name        = local.name
  engine_type        = "RabbitMQ"
  engine_version     = var.mq_engine_version
  host_instance_type = var.mq_instance_type
  deployment_mode    = var.mq_deployment_mode

  publicly_accessible = false
  subnet_ids          = var.mq_deployment_mode == "SINGLE_INSTANCE" ? [aws_subnet.private[0].id] : aws_subnet.private[*].id
  security_groups     = [aws_security_group.broker.id]

  auto_minor_version_upgrade = true

  user {
    username = "learnify"
    password = random_password.mq.result
  }

  maintenance_window_start_time {
    day_of_week = "SUNDAY"
    time_of_day = "22:00"
    time_zone   = "UTC"
  }

  tags = { Name = local.name }
}

locals {
  # The endpoint looks like amqps://b-1234.mq.ap-south-1.on.aws:5671; the services want the host alone.
  mq_host = regex("^amqps://([^:/]+)", aws_mq_broker.this.instances[0].endpoints[0])[0]
}
