# Project context and working instructions

Use these documents as project context before planning or changing code:

1. [Project overview](docs/PROJECT_OVERVIEW.md): purpose, requirements, and a
   concise implementation status.
2. [Architecture](docs/ARCHITECTURE.md): how the current application is
   organized and how its main parts work together.
3. [Implementation phases](docs/IMPLEMENTATION_PHASES.md): progress, acceptance
   status, and next steps.

## Working approach

- Keep implementations small and simple. Add only what the agreed step needs;
  avoid extra files, helpers, options, or future features without a clear need.
- Use simple words in documentation and chat explanations. Explain new technical
  terms briefly and show how the parts work together, one step at a time.
- Before implementation, read the context documents, explain the proposed plan
  or overall approach, and wait for the user's approval. Give the user a chance
  to change scope, behavior, or design before editing application code.
- If an approved approach needs a material change, discuss it before proceeding.
  Do not treat roadmap entries as permission to implement them.
- Implement one agreed step at a time. Do not implement an entire future phase
  because it appears in the roadmap.
- Follow the agreed UI-first sequence and implementation phases.
- Distinguish implemented code from planned architecture and pending verification.
  An installed dependency is not an implemented feature.
- Preserve the confirmed behavior, deliberate exceptions, and decisions
  documented in the project overview and architecture.
- Discuss unresolved edge cases before implementation rather than reopening
  settled policies.

## Repository conventions

- Use React and TypeScript, MUI components, and plain CSS. Keep application
  styles inside `@layer app`, ordered after MUI's `mui` layer.
- Use named exports; do not use default exports.
- Keep component styles beside their components. Put reusable UI in
  `src/components`; put route-level pages and their styles in `src/pages`.
  Store shared types in `src/types`, constants in `src/constants`, assets in
  `src/assets`, and reusable hooks or context in `src/hooks` and `src/context`.
- Use React Router's `BrowserRouter` with `/products`, `/cart`, `/admin`, and
  `/account`. `/` redirects to `/products`; unknown URLs show Page not found.
  Use `Link`/`NavLink` for navigation and `useNavigate` for programmatic
  redirects. Derive menu selection from the URL and keep drawer state local.
- Production hosting must serve `index.html` for app paths while preserving
  normal handling for asset requests.
- Follow existing patterns and the repository's `eslint.config.js`.
- Never store passwords or real secrets in source code or browser storage.

## Verification and documentation

- Use `npm run lint` and `npm run build` for implementation changes, selecting
  smaller checks when sufficient. `npm run dev` starts development;
  `npm run preview` serves the production build.
- Run the configured test command when one is available; do not add a framework without a need.
- Verify responsive and interactive behavior in a browser; build success alone
  is not evidence that layouts, focus, or drawer cleanup work.
- Documentation-only edits do not require a build. Check local links and accuracy.
- Update the relevant phase checkboxes after implementation and verification.
  Keep unresolved decisions and temporarily deferred requirements explicit.
- Update architecture decisions when boundaries change. Keep the README as an
  overview of purpose, progress, and run commands, with links to detailed docs.
- Keep AGENTS.md focused on working instructions. Record requirements,
  implementation context, and decisions in the linked project documents,
  not only in chat history.
  Document responsive intent and breakpoint roles rather than copying mutable
  CSS dimensions. Current source code is the authority for exact styling values.
