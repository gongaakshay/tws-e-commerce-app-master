module "eks" {

  source  = "terraform-aws-modules/eks/aws"
  version = "19.15.1"

  cluster_name                   = local.name
  cluster_endpoint_public_access = true

  cluster_addons = {
    coredns = {
      addon_version = "v1.14.7-eksbuild.35"
      most_recent   = false
    }
    kube-proxy = {
      addon_version = "v1.37.0-eksbuild.39"
      most_recent   = false
    }
    vpc-cni = {
      addon_version = "v1.23.3-eksbuild.2"
      most_recent   = false
    }
  }

  vpc_id                   = module.vpc.vpc_id
  subnet_ids               = module.vpc.public_subnets
  control_plane_subnet_ids = module.vpc.intra_subnets

  # EKS Managed Node Group(s)

  eks_managed_node_group_defaults = {

    instance_types = ["m7i-flex.large"]

    attach_cluster_primary_security_group = true

  }


  eks_managed_node_groups = {
    easyshop-db-ng = {
      min_size     = 1
      max_size     = 1
      desired_size = 1

      subnet_ids = [module.vpc.public_subnets[1]]

      instance_types = ["m7i-flex.large"]
      capacity_type  = "ON_DEMAND"

      disk_size                  = 35
      use_custom_launch_template = false

      tags = {
        Name        = "easyshop-db-ng"
        Environment = "dev"
        ExtraTag    = "e-commerce-app"
      }
    }

    tws-demo-ng = {
      min_size     = 1
      max_size     = 2
      desired_size = 1

      instance_types = ["m7i-flex.large"]
      capacity_type  = "SPOT"

      disk_size                  = 35
      use_custom_launch_template = false # Important to apply disk size!

      tags = {
        Name        = "tws-demo-ng"
        Environment = "dev"
        ExtraTag    = "e-commerce-app"
      }
    }
  }

  tags = local.tags


}

data "aws_instances" "eks_nodes" {
  instance_tags = {
    "eks:cluster-name" = module.eks.cluster_name
  }

  filter {
    name   = "instance-state-name"
    values = ["running"]
  }

  depends_on = [module.eks]
}
