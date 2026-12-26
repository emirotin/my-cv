# Eugene Mirotin
 
**Staff Software Engineer** · Tallinn, Estonia · Remote

[emirotin@gmail.com](mailto:emirotin@gmail.com) · [cv.mirotin.online](https://cv.mirotin.online) · [github.com/emirotin](https://github.com/emirotin)
 
---
 
## Profile
 
Applied AI and full-stack engineer building autonomous agents and the systems that make them safe and dependable: agent harnesses, computer use, human-in-the-loop controls, evals, and durable execution. Backed by 22 years in the software industry and 14+ years of hands-on engineering, from business analysis to architecture, infrastructure, and technical leadership. Known for taking ambiguous, hard problems—where the desired outcome is clear but no implementation path exists—and shipping production solutions that become core product differentiators. Deep experience with Node.js/TypeScript, React, PostgreSQL, and cloud infrastructure. Comfortable leading small teams, mentoring engineers, and making pragmatic architectural decisions at scale-up pace.
 
---
 
## Core Skills
 
**AI / LLM:** Agent harnesses, subagents, computer use, human-in-the-loop, LLM evals, agent memory, MCP, prompt-injection defense, TTS/STT pipelines; Claude Code, Codex, Vercel AI SDK, Vertex AI
**Languages:** TypeScript, JavaScript, HTML, CSS
**Frontend:** React, Next.js, Signals, SVG
**Backend:** Node.js, NestJS, Temporal
**Data:** PostgreSQL, Firestore, BigQuery, Redis
**Infrastructure:** AWS, GCP, Docker, Headless Chromium
**Practices:** System design, data migrations, streaming architectures, API design, OAuth, CI/CD
 
---
 
## Experience
 
### Senior Software Engineer · Speechify · 2024 – Present
 
*AI-powered text-to-speech platform, now also building AI agents for business. Moved across four teams in under three years, each time brought in to raise technical quality and unblock delivery.*
 
- **Maui, autonomous AI agents (Sep 2026 – Present):** Designed and co-built the browser agent: a vision-based computer-use loop on a cloud browser with human takeover, step-level approvals, and secrets the model never sees. Its tasks run as durable Temporal workflows that can wait hours for a person and survive deploys.
- Designed and built agentic inboxes: each agent has its own email address to complete sign-ups on its own; now extending them so owners can assign work by email.
- Designed and built an autonomous bug-fixing loop in which coding agents confirm, prioritize, fix, and review bugs, and people keep the final merge.
- **Platform (Oct 2025 – Sep 2026):** Led the AI slides agent (specialist subagent, HTML-to-PowerPoint converter) and built its benchmark with a three-model LLM judge panel. Hardened the assistant's harness: subagent budgets, tool restrictions, and data-exfiltration defenses.
- Led the design and delivery of a persistent memory service for AI assistants, served via MCP. Cut AI podcast generation from 60s to 15–25s with parallel script, TTS, and transcription streaming.
- **AI Studio (Oct 2024 – Oct 2025):** Led the ground-up rebuild of Voice Over Studio v2, an in-browser timeline editor for audio, video, and images. Migrated 20M+ records from Firestore to PostgreSQL with zero downtime, cutting projected runtime from days to under two hours.
- **AI API (Apr – Oct 2024):** Added an OAuth token flow alongside standard API keys for secure client-side TTS, and led the developer dashboard redesign, with a shared design system later adopted across teams.
---
 
### Tech Lead / Principal Engineer · Moon Rocket · 2023 – 2024
 
*Online entertainment platform. Owned the full technical stack end-to-end as primary IC and team lead (1–3 direct reports).*
 
- Introduced Payload CMS and built the integration layer pulling content from CMS, external game catalogs, and SEO metadata into a Next.js frontend — giving marketing, SEO, and catalog teams autonomous control over their domains.
---
 
### Principal Full-Stack Engineer · Cosuno · 2022 – 2023
 
*German construction-tech company digitizing standards compliance, bills of material, and procurement workflows.*
 
- Replaced third-party PDF export service (€2–3K/mo) with in-house Headless Chromium solution — eliminated page-count limits, reduced export times from minutes to seconds.
- Built a spreadsheet-like Bill of Materials component (nested groups, validations, formulas, Excel/PDF exports) on a six-engineer team.
---
 
### Software Engineer · Play North · 2018 – 2022
 
*Online entertainment platform. Full-stack development with TypeScript, React, and Next.js. Launched and maintained multiple products over a 3.5-year tenure.*
 
---
 
### Full-Stack Engineer · Botpress · 2017 – 2018
 
*Open-source chatbot platform — "WordPress for chatbots." Visual flow editor with NLP skills, deployment to cloud, and analytics.*
 
- Designed the Ghost File System: a versioning layer tracking cloud config edits, detecting drift from git, and providing a CLI sync that pulls changes back as clean, reviewable diffs.
---
 
### Full-Stack Engineer · Resin.io (now Balena) · 2014 – 2017
 
*IoT deployment platform — "Heroku for connected devices." Push code to git, receive Docker-based OTA updates on ARM devices.*
 
- Built device management dashboard and stable SSH tunnels into deployed containers. Refactored the SDK from Node.js-only to universal JavaScript in one week — team dogfooded it immediately. Presented architecture at DevClub.EU.
---
 
*Earlier: Like and Pay — Node.js micropayment platform (2012–14) · EPAM Systems — Viacom web component library (2011–12) · BuildSite LLC — in-browser PDF annotation tool in 2009 using cross-browser SVG+VML vector editor; shipped as core differentiator, still in use (2009–11) · BA / Tech Writer roles across multiple companies (2004–09)*
 
---
 
## Education & Speaking
 
**BSc in Applied Mathematics & Computer Science** + **MSc in Statistics** — Belarusian State University
 
Regular speaker at DevClub.EU and Digit.dev on JavaScript evolution, signals, async patterns, and hiring practices. Instructor at educational schools in Serbia and Estonia (math, algorithms, programming). Published **@emirotin/zerp** — zero-config presentation engine with machine-readable checks, built for LLM-assisted authoring.
 
**Side projects:** a closed-source suite of agentic infrastructure — VM orchestration for autonomous agents, agentic version control/snapshots, and a human–AI content production platform.
 
---
 
**Location:** Based in Tallinn, Estonia. Available for remote B2B engagements.
