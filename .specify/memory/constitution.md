<!--
Sync Impact Report - Constitution Update
========================================

Version Change: [UNSET] → 1.0.0 (MAJOR - first stable release)
Principle Changes:
  - Added 5 Core Principles (Clean Code, Library-First, Test-First, Integration Testing, User Story Independence)
  - Added 3 Sections: Technology & Compliance, Development Workflow, Governance
Removed Sections: N/A (template placeholders only, no prior content)
Added Sections:
  - Technology & Compliance (stack requirements, quality standards, observability)
  - Development Workflow (specification & planning, task execution, review & validation)
  - Governance (amendment process, versioning, compliance, enforcement)
Templates Requiring Updates:
  ✅ .specify/templates/plan-template.md - Constitution Check section aligned
  ✅ .specify/templates/spec-template.md - User story independence requirements
  ✅ .specify/templates/tasks-template.md - Task organization by user story reinforced
  ⚠️ .specify/templates/commands/*.md - None exist yet, continue monitoring
Follow-up TODOs: N/A (all placeholders filled; no deferrals)
-->

## Core Principles

### I. Clean Code & Descriptive Comments (NON-NEGOTIABLE)
All code MUST be clean, readable, and well-documented. Every function, class, and module MUST have clear descriptive comments explaining its purpose, parameters, return values, and any side effects. Avoid premature optimization and unnecessary complexity; favor straightforward solutions that are easy to understand and maintain. Complexity must be explicitly justified in comments when it cannot be avoided.

Rationale: Code is read far more often than it is written. Clear, simple code reduces bugs, accelerates onboarding, and enables confident refactoring. Descriptive comments capture intent that code alone cannot express.

### II. Library-First Architecture
Every feature starts as a standalone library. Libraries MUST be self-contained, independently testable, and documented with a clear, singular purpose. No organizational or convenience-only libraries are permitted. Each library's functionality MUST be exposed via a CLI interface following the text-in/text-out protocol: stdin/args → stdout, errors → stderr. Support both JSON and human-readable formats.

Rationale: Library-first ensures modularity, testability, and reusability. CLI interfaces guarantee debuggability and automation capability. Independent libraries prevent architectural entanglement and enable parallel development.

### III. Test-First Development (NON-NEGOTIABLE)
Test-driven development (TDD) is mandatory for all implementation work. The workflow: tests written → user approved → tests fail → then implement → red-green-refactor. Tests MUST be written and verified to fail before any production code is created. All tests must be independently runnable and demonstrate clear pass/fail outcomes.

Rationale: Writing tests first forces clarity of requirements, prevents implementation bias, and ensures every feature has verifiable acceptance criteria. The red-green-refactor cycle builds confidence and prevents regression.

### IV. Integration Testing for Contracts
Integration tests are required for: new library contract tests, any contract changes, inter-service communication, and shared schema modifications. Contract tests MUST validate that interfaces remain consistent across versions. Integration tests ensure that independently developed components work correctly together.

Rationale: Unit tests alone cannot catch integration failures. Explicit contract and integration testing prevents breaking changes, validates API stability, and ensures system coherence as the codebase evolves.

### V. User Story Independence & Incremental Delivery
All user stories MUST be independently testable and deliverable as standalone MVP increments. Each story represents a vertical slice that can be implemented, tested, and deployed independently without breaking previous stories. Prioritization (P1, P2, P3) determines delivery order but never creates dependencies between stories.

Rationale: Independent user stories enable incremental value delivery, reduce risk, allow flexible scope adjustment, and support parallel development. This is fundamental to agile methodologies and continuous deployment.

## Technology & Compliance

### Technology Stack Requirements
The project's technology choices are defined by the feature specification and implementation plan. All dependencies MUST be explicitly declared in the project's dependency manifest (package.json, requirements.txt, Cargo.toml, etc.). Version pinning is required for production dependencies to ensure reproducible builds. New dependencies require justification in the implementation plan.

### Quality Standards
All code MUST pass linting checks before commit. Linting configuration is project-specific and defined in the implementation plan. Code formatters are mandatory; formatting MUST be applied before any commit. No unformatted code may be merged. Security scanning is required for all dependencies and must pass before release.

### Observability & Debugging
All libraries and services MUST provide structured logging with consistent formatting (JSON recommended). Logs MUST include correlation IDs for request tracing. All CLI tools MUST support a `--verbose` flag for detailed diagnostic output. Error messages MUST be actionable and include context for debugging.

## Development Workflow

### Specification & Planning
Every feature begins with a completed specification (spec.md) that includes prioritized user stories, measurable success criteria, and acceptance scenarios. An implementation plan (plan.md) must follow, deriving tasks from the specification. No implementation work begins without approved spec and plan artifacts.

### Task Execution
Tasks are organized by user story and MUST respect dependencies: foundation tasks block all user stories; model tasks before service tasks; service tasks before endpoint tasks. All tasks for a user story should complete before moving to the next priority story unless parallel capacity exists. Each task MUST be committed separately with clear, descriptive messages.

### Review & Validation
All code changes require peer review. Reviewers MUST verify: (1) compliance with this constitution, (2) test coverage meets spec requirements, (3) documentation is complete, (4) no unnecessary complexity introduced. PRs must include validation steps demonstrating that user stories work independently. The constitution's principles are the primary quality gate; violations require explicit justification in the PR.

### Complexity Justification
When a proposed solution violates simplicity principles or introduces architectural complexity, the implementer MUST document: (1) the simpler alternatives considered, (2) why they were rejected, (3) the specific problem the complexity solves. This justification appears in the PR and may be challenged by reviewers. Unjustified complexity MUST be refactored.

## Governance

The constitution is the supreme governing document for all development practices within this project. It supersedes any conflicting conventions, templates, or informal practices.

**Amendment Process**: Constitution changes require a new PR that updates `.specify/memory/constitution.md` and specifies the changes in a Sync Impact Report (as HTML comment). The PR must: (1) document the rationale, (2) show the before/after comparison, (3) update all dependent templates (`.specify/templates/*.md`) to remain consistent, (4) include version bump justification. Amendments require at least one approving review and must maintain backward compatibility with existing spec/plan/task artifacts unless a MAJOR version bump is explicitly declared.

**Versioning**: Constitution follows semantic versioning (MAJOR.MINOR.PATCH). MAJOR bumps indicate backward-incompatible changes (principle removal/redefinition, removed sections). MINOR bumps indicate added principles or materially expanded guidance. PATCH bumps are for clarifications, wording improvements, typo fixes without semantic change.

**Compliance Review**: All implementation PRs must include a "Constitution Check" section (from plan-template.md) that explicitly verifies compliance with each relevant principle. Reviewers are responsible for ensuring this check is accurate and complete. Non-compliance blocks merge until justified and approved.

**Enforcement**: The constitution's principles are non-negotiable unless explicitly marked as guidelines. Words "MUST", "REQUIRED", "SHALL" indicate mandatory rules. "SHOULD" indicates recommended practice that may be deviated from with justification. All principle violations must be documented and approved in PR reviews.

**Version**: 1.0.0 | **Ratified**: 2026-03-05 | **Last Amended**: 2026-03-05
