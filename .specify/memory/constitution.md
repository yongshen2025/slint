<!--
Sync Impact Report
- Version change: none → 1.0.0
- Modified principles: (added) Library-First & Reuse; Simplicity & Minimal API; Test-First (NON-NEGOTIABLE); Fast Iteration; Stability & Versioning
- Added sections: Constraints & Technology; Development Workflow (explicit)
- Removed sections: none
- Templates updated:
  - .specify/templates/plan-template.md ✅ updated
  - .specify/templates/spec-template.md ✅ updated
  - .specify/templates/tasks-template.md ✅ updated
- Follow-up TODOs:
  - Review agent-specific scripts referencing "CLAUDE" and other agent defaults for generic wording (file: .specify/scripts/bash/update-agent-context.sh) ⚠ pending
  - Consider adding an automated "Constitution Check" validator in CI (design task)
-->

# Slint Constitution

## Core Principles

### I. Library-First & Reuse
All new functionality MUST start as a reusable library, component, or module. Code reuse is a priority: prefer composing existing components or adapting them over creating new ones. New modules MUST be documented, independently testable, and have a clear purpose — avoid organizational-only or single-use libraries.

### II. Simplicity & Minimal API
Design MUST favour simplicity and minimal surface area. APIs and components MUST expose only necessary functionality. Apply YAGNI: avoid premature abstraction and over-engineering. Complexity is allowed only with clear cost/benefit justification recorded in the feature plan.

### III. Test-First (NON-NEGOTIABLE)
Tests MUST be written prior to implementation. Unit tests are required for libraries and components; integration tests are required for cross-component behaviour and public API changes. Tests MUST be deterministic, automatable by CI, and included in the PR that implements the feature.

### IV. Fast Iteration & MVP-First
Iterate in small, demonstrable increments. Feature work MUST aim for an MVP that delivers user value early and enables rapid feedback (e.g., live preview, example apps, short-lived branches). Merge small, reviewed changes frequently rather than large, long-lived branches.

### V. Stability, Versioning & Breaking Changes
Public APIs MUST follow semantic versioning for consumers. Any breaking change MUST include a documented migration plan and an explicit version-impact statement (MAJOR/MINOR/PATCH) in the plan. Maintain backward compatibility where practical and provide deprecation periods for APIs.

## Constraints & Technology
- Supported targets: Embedded, Desktop, Web (WASM). Primary language bindings: Rust, C++, JavaScript/Node, Python. Renderers: `femtovg`, `skia`, `software`.
- Licensing: Offerings include Royalty-free, GPLv3, and Paid licenses as documented in `LICENSES/` and `README.md`.
- Dependency policy: Prefer reuse of in-repo components and widely-used, well-maintained external libraries. New dependencies MUST be justified in the plan and evaluated for footprint, maintenance, security, and license compatibility.

## Development Workflow
- Feature work MUST follow the templates in `.specify/templates/` (plan → spec → tasks). The plan MUST include a completed "Constitution Check" (see templates).
- Pull requests MUST include: link to the plan/spec, tests that exercise the change, CI status green, at least one approver, and a clear changelog entry describing user-visible effects.
- Code review MUST focus on adherence to Core Principles: reuse, simplicity, tests, and minimal public API impact.
- CI gates: `cargo build` (or equivalent) MUST pass before `cargo test` runs; tests MUST pass in CI for merges. For UI/runtime changes, include example apps or screenshot tests where applicable.

## Governance
- Amendments: Changes to this Constitution MUST be proposed via PR, include a migration plan if necessary, and be approved by the maintainers team (or a majority of core maintainers). Substantive changes MUST document the version bump rationale.
- Versioning policy:
  - MAJOR bump: Backward-incompatible redefinition or removal of principles, or equivalent governance changes.
  - MINOR bump: Addition of new principle or materially expanded guidance.
  - PATCH bump: Clarifications, wording fixes, or non-semantic refinements.
- Compliance: All plans and specs MUST record how they satisfy the Constitution. Non-compliant changes MUST be explicitly justified and require maintainer approval.

**Version**: 1.0.0 | **Ratified**: 2026-02-08 | **Last Amended**: 2026-02-08

