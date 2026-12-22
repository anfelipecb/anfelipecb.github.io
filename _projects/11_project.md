---
layout: page
title: Nexo, AI-Assisted Tools for Bogotá's Public Employment Agency
description: Three React/Supabase apps with an evaluated LLM bias check, plus a Chrome extension that hands records to a legacy government system with no API
img: assets/img/Nexo.png
importance: 1
category: work
tags: [software, ml]
year: 2026
---

*Client engagement through Iteranova. The code is private; details and a walkthrough are available on request.*

## Overview

**Nexo** helps job counselors (orientadores) and employer liaisons (gestores) at Bogotá's public employment agency (Agencia Distrital de Empleo, ADE) capture better job-seeker profiles and write bias-free vacancies, then move them into SISE, the legacy national employment system, without retyping. Internal test rounds ran in October and November 2026, and a pilot with agency job counselors is in preparation.

## What It Does

- **Vacante Clara**: guided vacancy creation for employers and gestores, with bias alerts, a review tray, and PDF export of the posting
- **Perfil Claro**: a step-by-step job-seeker profile wizard with pitch drafting and a counselor tray
- **Consola ADE**: role-based landing page for agency staff
- **ADE SISE Bridge**: a Manifest V3 Chrome extension that fills SISE's forms from Nexo records, so staff stop copying data by hand

{% include figure.html path="assets/img/Nexo_PerfilClaro.png" class="img-fluid rounded z-depth-1" alt="Perfil Claro job-seeker profile wizard" %}
<div class="caption">Perfil Claro: the 9-step job-seeker profile wizard, starting with consent under Colombia's data-protection law.</div>

## Architecture

- **Monorepo** (npm workspaces) with three Vite + React apps and shared packages for the official CUOC 2025 occupation catalog, LLM assistance, and the SISE bridge
- **Supabase Postgres** with 17 migrations and row-level security keyed to Clerk JWTs; staff roles managed in a dedicated authorization table
- **Edge Functions (Deno)** for LLM assistance and the SISE handoff
- **Legacy integration without an API**: "Send to SISE" issues a one-use token valid for 5 minutes; the extension navigates SISE's ASP.NET WebForms and fills the five CV sections, or creates a vacancy draft for the employer. It never creates employers or skips verification steps, and a person always clicks Save.

## LLM Layer, Measured Before Trusted

- Server-side Groq model (`gpt-oss-20b`), chosen by benchmark over smaller alternatives, behind an explicit "Suggest with AI" button
- Tasks: bias analysis, posting and pitch drafting, and classifying skills and occupations onto closed official catalogs (DANE/CUOC), validated against those lists
- Bias detection is **rules first**, with the LLM covering semantic gaps the rules miss
- Evaluated on **154 synthetic cases** (human reviewed) with an offline LLM judge: the production model detected **89% of implicit bias** (rules alone: 0%) and cut false alarms from **17% to 2%**, with a median latency of 717 ms

## Engineering Practices

- GitHub Actions CI: lint, tests, and builds for every workspace, plus a golden-set LLM job that catches prompt regressions before merge
- About 30 test files (Vitest and pytest), roughly 187 test cases; field mappings for SISE kept in two copies with parity tests
- Husky and lint-staged, CODEOWNERS, PR templates, and a `feature → develop → main` flow
- **Privacy by design**: append-only consent log under Ley 1581/2012 that stores a SHA-256 hash of the exact policy text shown, row-level security by owner and role, and telemetry with no personal data

## Stack

React 18, Vite 6, jsPDF · Supabase (Postgres, RLS, Edge Functions on Deno) · Clerk · Groq · Chrome Extension MV3 · Vercel, GitHub Actions, Vitest, pytest

## My Role

Founder of Iteranova, technical lead, and main developer (about 170 of 213 commits). I designed the architecture, the legacy-system bridge, and the LLM evaluation, working with agency counselors on what the tools needed to do. A second developer built most of the gestor tray UI.
