---
label: Projects · DevOps and distributed systems
url: /projects/
---

## event-driven | Event-Driven E-Commerce Architecture
Project page: /projects/6_project/. Solo course project (2025). Three independent services (inventory, payment, shipment) communicate through Redis Streams consumer groups instead of synchronous calls. A FastAPI gateway publishes order events and streams every event to a React and TypeScript UI over Server-Sent Events. Six containers with health checks under Docker Compose. Resilience demo: stop the shipment service, submit an order, restart it, and the pending event completes with no lost messages. Public repo.

## devops-pipeline | DevOps pipeline for a microservices platform
Project page: /projects/7_project/. DevOps course final project (2025). Full delivery lifecycle for a four-part e-commerce platform (React frontend, Express product and order APIs, PostgreSQL 15). Git Flow with protected branches; Jenkins pipelines per service with build, unit and integration tests, Trivy container scans, Docker Hub pushes, kubectl dry-run validation, and a manual approval gate for production; a Jenkins shared library; image tags that support rollback. Terraform with 4 modules and workspaces for dev, staging, and prod; Kubernetes (Minikube) across three environments with rolling updates and resource quotas; Prometheus and Grafana monitoring.
