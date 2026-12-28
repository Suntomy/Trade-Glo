terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}
provider "aws" {
  region = var.region
}
data "aws_availability_zones" "available" {
  state = "available"
}
resource "aws_vpc" "platform" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true
  tags = {
    Name        = "${var.name}-vpc"
    Environment = var.environment
  }
}
resource "aws_subnet" "private" {
  count                   = 2
  vpc_id                  = aws_vpc.platform.id
  cidr_block              = cidrsubnet(var.vpc_cidr, 4, count.index + 1)
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = false
  tags = {
    Name = "${var.name}-private-${count.index}"
    "kubernetes.io/role/internal-elb" = "1"
  }
}
resource "aws_eks_cluster" "platform" {
  name     = "${var.name}-${var.environment}"
  role_arn = var.eks_cluster_role_arn
  vpc_config {
    subnet_ids              = aws_subnet.private[*].id
    endpoint_private_access = true
    endpoint_public_access  = false
  }
  enabled_cluster_log_types = ["api", "audit", "authenticator"]
}
variable "name" {
  type    = string
  default = "gpt"
}
variable "environment" {
  type = string
}
variable "region" {
  type = string
}
variable "vpc_cidr" {
  type    = string
  default = "10.40.0.0/16"
}
variable "eks_cluster_role_arn" {
  type        = string
  description = "Pre-created least-privilege EKS cluster role ARN"
}
output "vpc_id" {
  value = aws_vpc.platform.id
}
output "cluster_name" {
  value = aws_eks_cluster.platform.name
}
