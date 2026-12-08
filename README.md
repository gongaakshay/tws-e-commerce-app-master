# EasyShop | End-to-End DevSecOps & GitOps on AWS EKS

![AWS EKS](https://img.shields.io/badge/AWS-EKS-FF9900?logo=amazonwebservices&logoColor=white)
![Terraform](https://img.shields.io/badge/IaC-Terraform-844FBA?logo=terraform&logoColor=white)
![Jenkins](https://img.shields.io/badge/CI-Jenkins-D24939?logo=jenkins&logoColor=white)
![Argo CD](https://img.shields.io/badge/GitOps-Argo%20CD-EF7B4D?logo=argo&logoColor=white)
![Kubernetes](https://img.shields.io/badge/Kubernetes-Deployment-326CE5?logo=kubernetes&logoColor=white)
![Docker](https://img.shields.io/badge/Containers-Docker-2496ED?logo=docker&logoColor=white)
![Trivy](https://img.shields.io/badge/Security-Trivy-1904DA?logo=trivy&logoColor=white)
![Prometheus](https://img.shields.io/badge/Monitoring-Prometheus-E6522C?logo=prometheus&logoColor=white)
![Grafana](https://img.shields.io/badge/Dashboards-Grafana-F46800?logo=grafana&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow)

EasyShop is a hands-on DevSecOps project that establishes an automated, secure and observable software delivery workflow for a full-stack e-commerce application on AWS EKS.

The project integrates Terraform, Jenkins, Docker, Kubernetes, Argo CD, Trivy, Prometheus and Grafana. It demonstrates how code changes move from GitHub through CI and security checks to versioned container images and GitOps-based Kubernetes deployments.

<br>

<h1 align="center">🚀 EasyShop</h1>

<h3 align="center">
End-to-End DevSecOps & GitOps Platform on AWS
</h3>

<p align="center">
  <a href="https://easyshop-gonga-akshay.vercel.app">
    <img src="https://img.shields.io/badge/EXPLORE_LIVE_APPLICATION-00C853?style=for-the-badge&logo=vercel&logoColor=white" height="45" alt="Live Demo"/>
  </a>
</p>

<p align="center">
  <a href="https://easyshop-gonga-akshay.vercel.app">
    <b>easyshop-gonga-akshay.vercel.app</b>
  </a>
</p>

<p align="center">
  <i>Live demo hosted on Vercel with MongoDB Atlas</i>
</p>

<hr>

<br>

**DevOps implementation and application customization:** [Akshay Gonga](https://github.com/gongaakshay)  
**Reusable Jenkins library:** [jenkins-shared-library](https://github.com/gongaakshay/jenkins-shared-library)

![EasyShop application preview](docs/screenshots/01-application.png)

## Contents

[Results](#verified-project-outcomes) · [Architecture](#architecture) · [Technology stack](#technology-stack) · [CI/CD](#cicd-workflow) · [Infrastructure](#infrastructure-and-kubernetes) · [Observability](#monitoring-and-alerting) · [Troubleshooting](#troubleshooting-and-engineering-decisions) · [Testing](#automated-testing) · [Screenshots](#project-screenshots) · [Setup](#run-and-verify)

## Verified project outcomes

Validation snapshot: **8 December 2026**. These are recorded lab results, not a live status or uptime guarantee.

| Verification | Observed result |
|---|---|
| Jenkins delivery pipeline | Build #20 completed successfully |
| Argo CD reconciliation | Synced / Healthy |
| Kubernetes application replicas | 2/2 running, zero restarts at verification |
| MongoDB | Running with 516 seeded products |
| Local Playwright regression suite | 17/17 passed (52.6 seconds) |
| EKS Playwright smoke suite | 14/14 passed (1.5 minutes) |
| Public HTTPS demo | Homepage HTTP 200; product API returned 516 total products |
| Latest validated application image | `gongaakshay71/easyshop-app:ci-20-9fe29a653319` |
| Validated GitOps commit | [`a13150e`](https://github.com/gongaakshay/tws-e-commerce-app-master/commit/a13150e) |

The public demo used a temporary Cloudflare Quick Tunnel. Its URL is session-dependent, so this repository does not advertise a permanent live endpoint.

## Architecture

```mermaid
flowchart TD
    DEV[Developer] -->|Push to main| GH[GitHub application repository]
    GH -->|Signed webhook via ngrok| CI[Jenkins on local WSL Ubuntu]
    LIB[Reusable Jenkins shared library] --> CI
    CI --> SCAN[Build validation, npm audit and Trivy]
    SCAN -->|Publish versioned images| HUB[Docker Hub]
    CI -->|Commit updated image tag| GH
    TF[Terraform] -->|Provision VPC, EKS, node groups and EBS CSI| EKS
    GH -->|Desired state| ARGO[Argo CD]
    ARGO -->|Reconcile manifests| EKS
    HUB -->|Pull application image| APP1
    HUB -->|Pull application image| APP2
    USER[Demo browser] -->|HTTPS| CF[Cloudflare Quick Tunnel]
    CF --> PF[Local kubectl port-forward]
    PF -->|Selects one service-backed pod| SVC
    subgraph EKS[AWS EKS - ap-southeast-2]
        SVC[EasyShop ClusterIP service]
        SVC --> APP1[Application replica 1]
        SVC --> APP2[Application replica 2]
        APP1 --> DB[MongoDB StatefulSet]
        APP2 --> DB
        DB --> PVC[PersistentVolumeClaim]
        PVC --> EBS[Encrypted gp3 EBS volume]
        PROM[Prometheus] -->|Scrape cluster and container metrics| APP1
        PROM -->|Scrape cluster and container metrics| APP2
        PROM -->|Evaluate alert rules| AM[Alertmanager]
        GRAF[Grafana] -->|Query metrics| PROM
    end
```

The application combines the frontend and backend in a Next.js container. MongoDB runs separately with persistent storage. The AWS cluster hosts the application, GitOps controller and monitoring stack; Jenkins runs on a local Ubuntu/WSL machine. The temporary public access path also depends on that local machine. A normal in-cluster Service distributes traffic to eligible endpoints, but `kubectl port-forward` selects a single pod and is not a public load balancer.

## Technology stack

| Area | Tools / technologies |
|---|---|
| Application | Next.js, React, TypeScript, Redux, MongoDB, Mongoose |
| Containers | Docker, multi-stage Dockerfiles, Docker Compose |
| CI | Jenkins Pipeline, Groovy shared library, GitHub webhooks |
| Security checks | Trivy filesystem and image scanning, npm audit |
| Registry | Docker Hub |
| Infrastructure | Terraform, AWS VPC, EKS, EC2 managed node groups, IAM |
| Orchestration | Kubernetes, Kustomize, StatefulSet, Deployment, Services, EBS CSI |
| Continuous delivery | Argo CD automated synchronization and self-healing |
| Observability | Helm, kube-prometheus-stack, Prometheus, Grafana, Alertmanager |
| Quality assurance | Playwright, Chromium, API and browser regression tests |
| Demo access | Cloudflare Quick Tunnel, kubectl port-forward |

## CI/CD workflow

1. A code change is pushed to the `main` branch. GitHub can trigger Jenkins through a webhook restricted to the webhook endpoint and protected by signature verification.
2. Jenkins checks out the application and loads the `easyshop-shared` library from its separate repository.
3. The pipeline performs filesystem secret scanning, application build validation and a production dependency audit.
4. It builds application and migration images and scans them for high/critical vulnerabilities and secrets using Trivy. A failed security gate blocks publication.
5. It publishes versioned Docker images using a tag of the form `ci-<build-number>-<short-commit>`.
6. Jenkins updates the application image reference in `kubernetes/08-easyshop-deployment.yaml` and commits that desired state back to GitHub. A stale-branch check protects against overwriting newer commits.
7. Argo CD observes the change and reconciles the EKS deployment. Kubernetes performs a rolling rollout with startup, readiness and liveness probes.

The pipeline detects manifest-only image-publication commits and skips rebuilding them, preventing a recursive CI/GitOps trigger loop. This behavior was verified in a webhook-triggered run. Jenkins does not directly deploy to Kubernetes or execute the database migration on each release.

The Playwright regression suite is maintained in the application repository and was executed separately as release QA; it is not currently a Jenkins pipeline stage.

## Infrastructure and Kubernetes

Terraform provisions the VPC, EKS cluster and managed node groups in `ap-southeast-2` (Sydney). The final demonstrated configuration used two workers: one Spot worker and one On-Demand worker, with the latter restricted to the availability zone required by the database's existing EBS volume.

| Resource | Implementation |
|---|---|
| EKS cluster | `tws-eks-cluster` |
| Application namespace | `easyshop` |
| Application workload | Deployment with 2 replicas |
| Database workload | MongoDB StatefulSet with 1 replica |
| Database persistence | 5 GiB encrypted gp3 EBS volume via PVC and EBS CSI |
| Application and database networking | Internal ClusterIP Services |
| Configuration | ConfigMap for non-sensitive values; Kubernetes Secrets for credentials |
| Seed data | Separate migration image and one-time Kubernetes Job |
| GitOps source | `main` branch, `kubernetes/` directory, Kustomize |

The EBS StorageClass uses `WaitForFirstConsumer` and the `Retain` reclaim policy. The database volume is intentionally retained across PVC deletion and requires explicit cleanup. Two application replicas improve application-level redundancy; the single MongoDB replica is not highly available.

## Monitoring and alerting

The `kube-prometheus-stack` Helm chart provides Prometheus, Grafana and Alertmanager in the `monitoring` namespace. The custom Grafana dashboard includes:

- Running application and database pods
- Available application replicas
- CPU utilization by pod
- Memory consumption by pod
- Container restart count

Custom Prometheus rules cover unavailable application replicas, high CPU relative to requests, high memory relative to limits, and container restarts. Alert firing and recovery were verified using a temporary simulated replica-threshold rule and Alertmanager's API. No external notification receiver was configured or tested.

The monitoring configuration, alert rules and exported dashboard are stored in `monitoring/`. Monitoring was installed separately with Helm; it is not part of the application's Argo CD reconciliation scope. Grafana persistence is disabled in the lab, so dashboard exports are retained in Git.

## Troubleshooting and engineering decisions

| Problem | Investigation and resolution |
|---|---|
| Database pod Pending after worker replacement | Inspected pod scheduling events and persistent-volume node affinity. An existing EBS volume required a zone with no available worker. Added an On-Demand node group in the required zone and verified database and application recovery. |
| Unnecessary infrastructure cost | Removed unused NAT gateways and their associated routing resources after reviewing dependencies. Reduced worker capacity while maintaining the database's required zone coverage. |
| Repeated builds after automated manifest commits | Added commit-message and changed-file checks to skip image-publication-only commits; verified webhook-triggered loop prevention. |
| Trivy database download failure | Refreshed the scanner database using an alternate supported registry, then reran the pipeline without disabling the security gate. |
| Incorrect cart identity and quantities | Traced multiple cart entries sharing an undefined product ID to a mismatch between MongoDB string IDs and the Mongoose schema. Aligned the model with seeded IDs and fixed quantity persistence. |
| Checkout total mismatch | Recomputed totals server-side from catalog prices, including the demo's fixed shipping and tax charges; verified submitted prices could not override catalog prices. |
| Navigation and filtering defects | Fixed a router loop, aligned frontend query parameters with API contracts, and corrected numeric price-range comparisons. |

## Automated testing

The Playwright suite covers product identity, homepage and category navigation, product details, cart quantities and persistence, wishlist behavior, authentication, search, sorting, filtering, pagination, mobile navigation, order creation, server-calculated totals, and checkout UI.

All 17 tests passed against the local Docker environment. A 14-test subset passed against EKS through port forwarding. Registration and order-creation tests were deliberately excluded from the EKS smoke run to avoid creating test records in the deployed database. These checks are not load testing, a complete security audit or exhaustive browser compatibility testing.

## Project screenshots

Implementation evidence captured on 8 December 2026. The application preview is shown at the top of this README; the remaining screenshots document the delivery pipeline, infrastructure, observability and testing.

### CI/CD and container delivery

| Jenkins pipeline | Successful Jenkins build |
| :---: | :---: |
| [![Jenkins pipeline](docs/screenshots/02-jenkins-pipeline.png)](docs/screenshots/02-jenkins-pipeline.png) | [![Successful build](docs/screenshots/03-jenkins-success.png)](docs/screenshots/03-jenkins-success.png) |

**Docker Hub — versioned container images**

[![Docker Hub images](docs/screenshots/04-dockerhub.png)](docs/screenshots/04-dockerhub.png)

### AWS infrastructure and GitOps

**Argo CD — Synced / Healthy**

[![Argo CD application status](docs/screenshots/05-argocd.png)](docs/screenshots/05-argocd.png)

| AWS EKS cluster | Kubernetes resources and persistent storage |
| :---: | :---: |
| [![AWS EKS cluster](docs/screenshots/06-eks-cluster.png)](docs/screenshots/06-eks-cluster.png) | [![Kubernetes resources](docs/screenshots/10-kubernetes.png)](docs/screenshots/10-kubernetes.png) |

### Monitoring and alerting

**Grafana — application and infrastructure monitoring**

[![Grafana monitoring dashboard](docs/screenshots/07-grafana.png)](docs/screenshots/07-grafana.png)

| Prometheus — custom alert rules | Alertmanager |
| :---: | :---: |
| [![Prometheus alert rules](docs/screenshots/08-prometheus.png)](docs/screenshots/08-prometheus.png) | [![Alertmanager](docs/screenshots/09-alertmanager.png)](docs/screenshots/09-alertmanager.png) |

### Automated testing

| Local regression — 17/17 passed | EKS smoke tests — 14/14 passed |
| :---: | :---: |
| [![Local regression tests](docs/screenshots/11-local-testing.png)](docs/screenshots/11-local-testing.png) | [![EKS smoke tests](docs/screenshots/12-eks-testing.png)](docs/screenshots/12-eks-testing.png) |

Click a screenshot to view it at full size.

## Repository structure

```text
.
├── Dockerfile                     # Multi-stage application image
├── docker-compose.yml             # Local application and database
├── Jenkinsfile                    # CI and GitOps publication pipeline
├── scripts/                       # Seed migration and migration image
├── terraform/                     # VPC, EKS, IAM and EBS CSI infrastructure
├── kubernetes/
│   ├── kustomization.yaml         # Argo CD-managed application resources
│   ├── jobs/                     # Separate database migration job
│   └── optional/                 # Optional resources, not deployed in the lab
├── monitoring/
│   ├── values.yaml               # Helm configuration
│   ├── alert-rules.yaml           # Custom Prometheus rules
│   └── dashboards/               # Exported Grafana dashboard
├── docs/
│   └── screenshots/               # Project implementation evidence
├── qa/                            # Playwright configuration and test suite
├── src/                           # Application source
└── LICENSE                        # Original MIT license
```

## Run and verify

### Local environment

Prerequisites: Docker with Compose, Git, Node.js and npm for the test runner. Clone the repository and review `.env.example` and `docker-compose.yml`. Create an ignored `.env.local` with your own locally generated secrets; do not reuse credentials from old examples. The Compose database uses an external named volume, so create it if it does not already exist.

```bash
git clone https://github.com/gongaakshay/tws-e-commerce-app-master.git
cd tws-e-commerce-app-master
docker volume create easyshop-local-data
docker compose config --services
```

Review the configured image references and migration profile before launching. To test source changes, build the application locally and use a Compose override for the `app` image. Initialize a fresh database using the migration profile before running tests. Do not rerun the migration against an existing seeded database.

```bash
docker compose up -d
curl -fsS http://localhost:3000/api/products?limit=1
```

Once the application is running with the expected seeded catalog:

```bash
cd qa
npm ci
npx playwright install --with-deps chromium
npx playwright test
npx playwright show-report
```

The committed Playwright configuration targets `http://localhost:3000`. For EKS smoke tests, use a separate local copy of the configuration targeting port `3001` and select only the tests that do not create test users or orders.

### AWS deployment and operational checks

For a new environment, configure authorized AWS credentials, review the Terraform configuration, initialize Terraform and inspect its plan before provisioning. EKS, EC2 and EBS incur charges. Existing infrastructure must always be managed from the Terraform backend/state that originally provisioned it; do not initialize a second independent state to manage the same resources.

```bash
aws eks update-kubeconfig --region ap-southeast-2 --name tws-eks-cluster
kubectl get nodes
kubectl get application easyshop -n argocd
kubectl get pods -n easyshop -o wide
kubectl rollout status deployment/easyshop -n easyshop --timeout=300s
kubectl get pods -n monitoring
```

A fresh cluster also requires EBS CSI, the application namespace, newly generated MongoDB and application Secrets, the seed migration Job, Argo CD and the monitoring stack. Secrets are intentionally not included in this repository. Existing MongoDB volumes must retain their matching database credentials. These commands are operational checks for the demonstrated environment, not a complete fresh-cluster bootstrap script.

Access the application privately through port forwarding:

```bash
kubectl port-forward -n easyshop svc/easyshop-service 3001:80
```

In a separate terminal:

```bash
curl -fsS http://localhost:3001/api/products?limit=1
```

For a short-lived HTTPS demonstration, with the port-forward running and `cloudflared` installed:

```bash
cloudflared tunnel --url http://localhost:3001
```

Only the application should be exposed, not administrative interfaces or MongoDB. Use dummy data, stop the tunnel after the demonstration, and do not treat this as a production ingress or permanent resume URL.

## Security, cost and scope

- Credentials are stored outside Git and supplied through Jenkins Credentials or Kubernetes Secrets. The application uses JWT authentication, role checks and server-side request validation.
- The demonstrated pipeline enforces high/critical image vulnerability and secret scanning gates. Passing scans do not guarantee the absence of vulnerabilities; scanner coverage and database freshness matter.
- Argo CD uses automated sync and self-healing; automatic pruning was disabled in this lab to reduce accidental resource deletion risk.
- No dedicated public AWS load balancer, purchased domain or NAT gateway was retained for the final demo. EKS control-plane charges, worker instances, EBS and other applicable AWS charges still accrue while resources exist.
- The demo is not a fully hardened production environment: no database HA, permanent ingress, external alert delivery, production load test or automated Playwright CI gate was implemented.
- Review the actual Terraform state and retained EBS volumes before teardown. Preserve any required data, and verify resource deletion and billing afterward.

## Credits and license

**Akshay Gonga**: [GitHub](https://github.com/gongaakshay) <br>
EasyShop is an adaptation of an existing open-source e-commerce project. The original application and its contributors retain their attribution under the [MIT license](LICENSE). This repository focuses on Akshay Gonga's DevOps implementation, infrastructure configuration, CI/CD and GitOps workflow, observability, application fixes and automated testing. The original application is not claimed as entirely original work.
