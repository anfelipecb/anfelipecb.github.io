---
layout: page
title: Colombian Justice System Data Infrastructure
description: Railway fleet of up to 40 workers that collected 14M+ court and prosecutor case files, linked to 2.46M arrests to re-estimate PRiSMA (AUC 0.79)
img: assets/img/RailwayWorkers_card.png
importance: 0
category: work
tags: [data-eng, ml, research]
year: 2026
---

*Built under Iteranova. The repositories are private; details are available on request.*

## Overview

Colombia's arrest records, prosecutor case files, and court dockets live in separate systems with no bulk access. This project links them at the person level to re-estimate [PRiSMA]({{ '/projects/10_project/' | relative_url }}), the pretrial recidivism risk tool I built at the Attorney General's Office, and to ask whether prosecutor and judge decisions track predicted risk.

## Data Engineering: a Scraping Fleet on Railway

{% include figure.html path="assets/img/RailwayWorkers.png" class="img-fluid rounded z-depth-1" alt="Railway project canvas showing worker services, a metrics API and Postgres, all online" %}
<div class="caption">One campaign on Railway: independent worker services, each with its own volume, a metrics API, and the Postgres work queue.</div>

- **Integrating with the portals' backend APIs, no browser automation**: replaced a Selenium pipeline (about 27 days per year of data per worker) with `httpx` clients. For the court portal I documented its undocumented JSON API, including the flag needed for historical records; the prosecutor portal returns SOAP/XML, handled with an async client
- **Postgres work queue** claimed in batches with `FOR UPDATE SKIP LOCKED`, so many workers pull jobs without collisions
- **N separate Railway services, not replicas**, so each worker gets its own egress IP: 15 to 40 workers per court campaign, 20 per prosecutor run
- **Adaptive rate limiting**: per-IP blocks trigger 60 → 120 → 300 s cooldowns and halve the request rate to a floor; retries only on server errors; a 20-second timeout for the 2–3% of requests that hang. Fleet canaries showed higher concurrency stalled workers, so it was locked at 1 (about 5,250 lookups per minute across the fleet)
- **Infrastructure as code**: every campaign is an isolated Railway project (Postgres, S3-compatible buckets or volumes, a metrics API) defined in `railway.toml` variants, Dockerfiles, and about 980 lines of SQL migrations, then torn down after
- **Runbooks**: canary of 1K jobs → worker ramp → wait and close out → consolidate. Monitoring through TypeScript dashboards on Vercel fed by worker heartbeats
- **Search-space ML**: for years where case numbers had to be discovered, a LightGBM model ranked number ranges to probe (2.26M probes, 180K hits)
- **Recovery**: a first managed-database attempt ran out of disk I/O; the data was recovered without re-scraping

## Integration and Modeling

- Analytics store in **Parquet + DuckDB** (Postgres was only the scrape queue), with Polars and PyArrow
- **Deterministic joins** documented in SQL (case number formats across agencies, person = ID type + number), no fuzzy matching
- Pipeline: cleaning → procedural milestones and history with no post-decision data → XGBoost alongside a logit baseline → papers generated from result files
- 28 run configurations, rolling-origin validation, isotonic calibration, and a sealed 2023–2024 holdout

## Scale and Results

- About **16.5M lookups** against government portals: ~2.7M court cases with ~11M docket entries, ~11.6M prosecutor case files with ~81M actions, linked to **2.46M police arrests**; about 92M event rows in total
- Holdout **AUC 0.787** for rearrest and 0.773 for new charges, versus 0.778 and 0.763 for the logit
- Prosecutors request a pretrial measure in 77% of eligible cases, almost the same at every risk level, and judges grant 93%. These are descriptive, not causal, estimates, reported in the PRiSMA v3 working paper (EN/ES, PRiSMA v3 Team, not peer reviewed)

## Engineering Practices

- About 530 tests across the three repositories (pytest, synthetic data), GitHub Actions CI, protected main branch with CODEOWNERS
- Tests that check no future information leaks into predictors; a decision log and agent runbooks as project memory
- Privacy: raw data never leaves the local environment, case text is never logged, and only aggregates with cells of at least 100 are published

## Stack

Python 3.13, uv, httpx, lxml · Railway (Docker, Postgres, Buckets, Volumes), boto3, Typer · Polars, PyArrow, DuckDB, psycopg3, Pydantic · XGBoost, LightGBM, scikit-learn · TypeScript/Vite dashboards on Vercel · GitHub Actions

## My Role

Lead and primary engineer (about 230 of 235 commits across the three repositories) and PR review lead for a small research-assistant team. I designed the fleet, the queue, the runbooks, the integration pipeline, and the models.
