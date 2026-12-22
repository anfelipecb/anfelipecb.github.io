---
# UNPUBLISHED on purpose: confirm with the Office of the First Deputy Mayor that this
# work can appear on the personal site before setting `published: true`.
# Per the CV rule, it names no products and links no sites.
layout: page
title: Public Data Tools for New York City Hall
description: Web tools that bring 13.9M 311 requests, resident surveys, testimony, and performance indicators for 45+ agencies into one view for policy staff
importance: 13
published: false
category: work
tags: [data-viz, data-eng]
year: 2026
---

*Built as a Data Scientist on the Efficiency and Innovation Team, Office of the First Deputy Mayor, City of New York (October 2026 to present). Figures below come from public data and are framed as questions, not official City conclusions.*

## Overview

Senior City Hall staff need to see what New Yorkers ask of the City next to what the City measures. I build web tools that put resident demand, survey responses, hearing testimony, and agency performance indicators in one view, with every number traceable to its source.

## What It Does

- Connects resident problems to evidence cards, each linking to the view that shows its number
- Compares agency spending with outcomes and overtime with budget across fiscal years
- Maps adopted budgets against actual spending and performance targets against results

## Data

13.9M 311 service requests (FY2023 to FY2026), 311 information calls and satisfaction surveys, a 120-question resident survey, community board budget requests, council casework, participatory budgeting, web usage, Mayor's Management Report indicators (47 agencies, 3,032 indicators), budget files, and public hearing testimony.

## Architecture

- **Pipelines** in Python (pandas, DuckDB, pyarrow, scikit-learn), with build checks that refuse to publish a figure that does not match its source file
- **Supabase Postgres** with row-level security for public reads
- **Semantic linking**: 31,000+ passages of testimony and survey text embedded locally, searched with pgvector hybrid search, and every link reviewed so staff see only verified, cited figures
- **Frontend** in TypeScript and D3, tested with Playwright at phone, laptop, and wide-screen sizes

## Delivery

17 tagged releases in under two weeks after four rounds of leadership feedback, each going to a preview deploy first and to production only after approval, with a changelog per release.

## Stack

Python, DuckDB, PostgreSQL (Supabase, pgvector), TypeScript, D3, Vite, Playwright, Vercel
