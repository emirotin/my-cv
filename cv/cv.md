# Eugene Mirotin
 
**Staff Software Engineer**
Tallinn, Estonia · Remote · [github.com/emirotin](https://github.com/emirotin)
 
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
**Practices:** System design, data migrations, streaming architectures, API design, OAuth, code review culture, feature flags, CI/CD
 
---
 
## Experience
 
### Senior Software Engineer · Speechify · 2024 – Present
 
*AI-powered text-to-speech platform, now also building AI agents for business. Moved across four teams in under three years, each time brought in to raise technical quality and unblock delivery.*
 
**Maui: Autonomous AI Agents (Sep 2026 – Present)**
 
*AI coworkers for businesses, each with its own cloud computer, browser, and permissions.*
 
- Designed and co-built the browser agent, from spike to working feature in about a week: a vision-based computer-use loop driving a cloud browser, with live view, human takeover, and hand-back on web and phone.
- Made browser tasks durable Temporal workflows that can wait hours for a person and hand work in progress to the new version on deploy.
- Built human-in-the-loop controls for consequential actions: purchases, sends, and form submissions pause for approval, and each approval covers only the exact step shown.
- Designed credential handling that keeps passwords and one-time codes away from the model: an encrypted vault, server-side form filling, Google sign-in, and website accounts owned by the agent itself.
- Designed and built agentic inboxes: every agent gets its own email address, so it can complete sign-ups on its own, with codes and links masked from the model. Now extending them into a work channel, where owners email a task to their agent and get the answer by reply, with sender verification guarding against spoofed requests.
- Designed and built an autonomous bug-fixing loop for the team's coding agents: one agent confirms and prioritizes bugs, an assigner dispatches them, and others fix and review. People keep the final merge. Hundreds of tickets completed in the first two months.

**Platform Team (Oct 2025 – Sep 2026)**
 
- Led the AI slides agent: a specialist subagent that writes, validates, and exports presentations, with a custom HTML-to-PowerPoint converter and a template library.
- Built an internal benchmark that scores generated decks with a three-model LLM judge panel, calibrated against published scores, and used it to iterate on the agent's skill prompts.
- Hardened the AI assistant's harness: shared compute budgets across subagents, blocks on irreversible tools in unattended runs, compaction for long conversations, and data-exfiltration defenses.
- Optimized AI podcast generation pipeline from 60+ seconds to 15–25 seconds by orchestrating parallel streaming: Gemini script generation streams into TTS, which streams audio chunks through Redis-backed presigned URLs to the client, with concurrent Deepgram transcription for speech marks.
- Led the design and delivery of a persistent memory service for AI assistants, turning user activity into context for personalized text and voice conversations, served via MCP.
- Built a queue-aware autoscaler and versioned, drain-aware deployments for Temporal workers, scaling background jobs with demand and keeping long-running workflows alive across releases.

**AI Studio Team (Oct 2024 – Oct 2025)**
 
- Led the ground-up rebuild of Voice Over Studio v2, an in-browser timeline editor for mixing TTS audio, music, video, and images. A relative-positioning data model and signals eliminated cascading recalculations and database write storms.
- Migrated 20M+ records from Firestore to PostgreSQL with zero downtime, using double writes, feature-flagged cutover, and a custom backpressured pipeline that cut runtime from projected days to under two hours.
- Prototyped the AI Podcast feature end-to-end, from deep research and voice casting to script, TTS synthesis, and export.
- Introduced Temporal with an adapter that exposes NestJS services as activities, and raised review standards by personally reviewing ~30% of the team's pull requests.

**AI API Team (Apr 2024 – Oct 2024)**
 
- Designed and implemented an OAuth token flow alongside standard API keys, so customers can call TTS directly from client apps with short-lived tokens instead of exposing a key. Built the backend token issuance, a reference Node.js relay implementation for customers, and an automatic token refresh manager in the JavaScript SDK.
- Led a full redesign of the developer dashboard and built a shared design system (React, Tailwind, Storybook, Chromatic) that was later adopted by the AI Studio team as the foundation for the Voice Over Studio v2 redesign.
- Created a streaming audio delivery system using presigned URLs and PostgreSQL LISTEN/NOTIFY, allowing HTML audio elements to consume TTS output in near real-time without authentication headers.
---
 
### Tech Lead / Principal Engineer · Moon Rocket · 2023 – 2024
 
*Online entertainment platform. Owned the full technical stack end-to-end as the primary individual contributor and team lead (1–3 direct reports).*
 
- Introduced Payload CMS and built the integration layer pulling content from headless CMS, external game catalogs, and SEO metadata into a Next.js frontend.
- Managed cross-functional coordination between marketing, SEO, and game catalog teams, designing systems that gave each group autonomous control over their domain.
---
 
### Principal Full-Stack Engineer · Cosuno · 2022 – 2023
 
*German construction-tech company digitizing standards compliance, bills of material, and procurement workflows.*
 
- Replaced a third-party PDF export service (€2–3K/month) with an in-house Headless Chromium solution, eliminating page-count limits and reducing export times from minutes to seconds.
- Worked on a complex spreadsheet-like Bill of Materials component with nested groups, validations, formulas, and Excel/PDF exports as part of a six-engineer team.
---
 
### Software Engineer · Play North · 2018 – 2022
 
*Online entertainment platform. Full-stack development with TypeScript, React, and Next.js. Launched and maintained multiple products over a 3.5-year tenure.*
 
---
 
### Full-Stack Engineer · Botpress · 2017 – 2018
 
*Open-source chatbot creation platform—the "WordPress for chatbots." Visual flow editor with NLP skills, deployment to cloud, and analytics.*
 
- Designed and built the Ghost File System: a versioning layer that tracks configuration file edits made in the cloud, detects drift from the git-managed codebase, and provides a CLI sync command that pulls changes back as clean, reviewable diffs.
- Solved the fundamental tension between non-technical users needing to make quick edits in production and developers needing those changes in version control.
---
 
### Full-Stack Engineer · Resin.io (now Balena) · 2014 – 2017
 
*IoT deployment platform—"Heroku for connected devices." Push code to git, receive Docker-based OTA updates on ARM devices (Raspberry Pi, BeagleBone).*
 
- Built the device management dashboard and introduced stable SSH tunnels into deployed containers via Node.js and HAProxy, with an in-browser terminal for remote diagnostics.
- Refactored the Resin SDK from a Node.js-only library to a universal JavaScript SDK by abstracting transport and authentication into injectable factories. Delivered in one week; the team dogfooded it immediately in the dashboard. Presented the architecture at DevClub.EU ("Creating Universal (Isomorphic) JavaScript Libraries," 2017).
- Rebuilt the marketing website using a static site generator (Wintersmith), delivering near-instant page loads.
---
 
### Full-Stack Engineer · Like and Pay · 2012 – 2014
 
*Micropayment platform for content creators. Embeddable donation button for independent media, similar to Facebook's Like button but transferring real money to journalists and publishers.*
 
- First production experience with Node.js. Built the full-stack payment and widget integration system.
---
 
### Senior / Lead Software Engineer · EPAM Systems · 2011 – 2012
 
*Maintained and modernized a reusable web component library serving Viacom properties (MTV, VH1, CMT, GameTrailers). Introduced jQuery templating and SCSS preprocessing to improve developer productivity.*
 
---
 
### Engineering Manager / Technical Lead · BuildSite LLC · 2009 – 2011
 
*Construction document management platform for contractors and subcontractors.*
 
- Prototyped an in-browser PDF annotation and page-selection tool in 2009, years before comparable solutions existed. Built a cross-browser vector editor (SVG + VML for IE6) on top of a Python/Django/ImageMagick/Inkscape pipeline that split PDFs into images, overlaid annotations, and reassembled annotated pages into new PDFs.
- The feature shipped as a core product differentiator and remains in use (with iterations) today.
---
 
### Business Analyst / Technical Writer · Various (Red Graphic, EPAM, Oxagile, VicMan) · 2004 – 2009
 
*Documentation, interactive HTML prototyping, and UX design across multiple outsourcing and product companies. These roles built foundational skills in understanding user needs, writing clear specifications, and bridging the gap between business and engineering.*
 
---
 
## Side Projects
 
- **[@emirotin/zerp](https://github.com/emirotin/zerp)** — Zero-config presentation engine, published to npm. Slides authored in Markdown or HTML build into a single self-contained deck that presents fully offline. Built-in contrast, font-size, and layout checks with machine-readable output give a tight verification loop, making it a natural fit for LLM-assisted authoring.
- **avm** — Agentic virtual machine orchestrator for a private cloud or a single VPS. Provisions isolated, disposable workspaces where AI agents work autonomously at full speed — without ever putting the host or your data at risk. Closed source.
- **avc** — The missing version control and snapshot layer for agentic development. Every agent action becomes a checkpointed, reviewable, instantly reversible step — making autonomous coding safe to trust. Closed source, in active development.
- **AI Content Factory** — Unified content production platform where humans and AI agents collaborate as one team — shared workflows, shared accountability, continuous output. Closed source. Includes:
  - **kaban** — Lean, fast, local-first kanban board designed for mixed human/agent teams — the shared task surface both work from.
  - **akb** — Self-learning knowledge base and skills repository. Agents distill experience from every task into durable, versioned skills, making the whole system smarter over time.
 
---
 
## Speaking & Teaching
 
- **"SUCH LARGE MUCH WOW: How LLMs Actually Work"** — Guest school lecture, 2026. From "Can machines think?" through perceptrons to modern LLMs, for a young audience. [Slides](/sls-llms/).
- **Extracurricular teaching** — Regular instructor at educational schools in Serbia and Estonia, teaching math, algorithms, programming, and software engineering to students.
- **"Signals: the 'New' State Management Primitive in JS, and Why You Should Care"** — Digit.dev, 2025. Why signals stand apart from the churn of JS state management libraries: a fundamental idea (traceable to the 1960s) converging across frameworks, heading toward a TC39 proposal, and semantically closer to normal variables than external stores.
- **"Evolution of JavaScript"** — DevClub.EU, March 2023. Language history, design mistakes, the standardization process, and significant modern changes.
- **"Recruiting and Tech Interviews: The Good, the Bad and the Ugly"** — DevClub.EU, April 2022. What's broken in hiring and technical interviews, and how to do better.
- **"Working with Asynchrony in JS, Staying Sane and Influencing People"** — DevClub.EU, June 2021. Why asynchrony is unavoidable, how to handle it, and common pitfalls to avoid.
---
 
## Education
 
**BSc in Applied Mathematics & Computer Science** — Belarusian State University, Minsk, 2007

**MSc in Statistics** — Belarusian State University, Minsk, 2008
 
---
 
**Location:** Based in Tallinn, Estonia. Available for remote B2B engagements.
