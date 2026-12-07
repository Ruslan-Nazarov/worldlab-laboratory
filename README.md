# LAboratoRY — WorldLab (Лаборатория миров)

> **A local-first desktop multi-disciplinary modeling environment with 6 interconnected laboratories, deterministic world branching, and strict epistemic labeling.**

---

## 1. Product Purpose

**LAboratoRY (WorldLab `v1.1.0`)** is a desktop research and educational modeling studio designed to let learners, educators, and researchers build, fork, compare, and export deterministic world simulations across six interconnected disciplines—without conflating empirical facts, mathematical models, and speculative AI hypotheses.

---

## 2. Problem Statement

In most educational and simulation software, historical facts, mathematical equations, and speculative AI-generated explanations are presented in the same visual layer without provenance. Users cannot easily distinguish what is empirically verified from what is a synthetic model parameter or an unverified AI hypothesis.

LAboratoRY solves this by enforcing **strict epistemic boundaries (`ADR-005`)** inside a unified `WorkspaceShell`, where every model, historical card, and AI output carries an explicit epistemic status and deterministic seed lineage.

---

## 3. Concept & Architecture

```mermaid
flowchart TB
    UI["WorkspaceShell (React 18 + TypeScript + Vite 7)"]
    IPC["Electron 45 Preload / IPC Bridge"]
    Sim["SimulationOrchestrator (SeededPRNG + Snapshot/Fork/Compare)"]
    Math["Safe AST ExpressionEngine (Zero eval/Function)"]
    Phys["Symplectic Verlet Integrator"]
    AI["Autonomous Symbolic Student (studentEngine.ts) + Optional llmBridge.ts"]
    DB["Persistence (node:sqlite + VACUUM INTO + Hardened .worldlab ZIP via fflate)"]

    UI --> IPC
    UI --> Sim
    Sim --> Math
    Sim --> Phys
    Sim --> AI
    IPC --> DB
```

- **Desktop & UI Stack:** Electron 45, React 18, TypeScript, Vite 7.
- **Persistence (`ADR-001`):** Node.js built-in `node:sqlite` with `VACUUM INTO` atomic snapshots and portable `.worldlab` ZIP archives (`fflate`, hardened against Zip Slip, path traversal, and XSS).
- **Safe Math Engine (`ADR-003`):** Custom AST-based `ExpressionEngine` with zero `eval` or `new Function` execution.
- **Physics & Systems (`ADR-004`):** Symplectic Verlet integrator for energy-conserving mechanical simulations and Kirchhoff/Ohm electrical circuits.
- **AI Integration:** Offline autonomous symbolic learner (`studentEngine.ts`) plus optional `llmBridge.ts` (requires explicit per-origin user consent; API keys stored via Electron `safeStorage`).

For deeper architectural details, see [ARCHITECTURE.md](ARCHITECTURE.md), [MODEL_CATALOG.md](MODEL_CATALOG.md), and [SOURCES_AND_LICENSES.md](SOURCES_AND_LICENSES.md).

---

## 4. Key Features & Six Laboratories

1. **Living City («Живой город»):** Closed-balance urban resource, population, and infrastructure dynamics (`Δ = 0` monetary balance invariant).
2. **Patterns («Закономерности»):** Data modeling, CSV import, Markov chains, Bayesian updates, SIR models, and cellular automata.
3. **Physics Theater («Физический театр»):** Interactive symplectic pendulum, elastic collisions, Ohm/Kirchhoff circuits, and total internal reflection.
4. **Epoch Machine («Машина эпох»):** Historical scenarios (1900, 1950, 1980, 2000, 2001) grounded in documented bibliographic sources (`SOURCES_AND_LICENSES.md`).
5. **Atlas of Thought («Атлас мысли»):** Conceptual lineage graph across economics, probability, and epistemology with Markdown/SVG export.
6. **AI School («Школа ИИ»):** Observing, testing, and correcting an autonomous symbolic AI student on physical and statistical laws.

Cross-lab workflows allow branching a world (`fork`), running paired experiments, and passing `CrossLabPacket` artifacts between laboratories.

---

## 5. Screenshots

### Six-Laboratory Workspace & Cross-Lab Scenarios
![LAboratoRY Workspace Shell](docs/screenshots/laboratory_workspace.png)

### Physics Theater & Scenario Branch Comparison
![LAboratoRY Physics Theater Simulation](docs/screenshots/laboratory_simulation.png)

---

## 6. Installation & Minimal Reproducible Run

### Prerequisites
- Node.js `>=24.15.0`

### Install, Test & Build
```bash
npm ci
npm test
npm run build
```

### Launch Web Preview or Desktop App
```bash
# Vite web preview
npm run dev

# Build and launch Electron desktop app
npm run electron:dev
```

### Package for Windows x64
```bash
npm run package:win
```

---

## 7. Test Results & Verification

- **Automated Test Suite (`npm test`):** `25/25` Vitest unit and integration tests across 5 suites (`archive-security`, `core-simulation`, `cross-lab`, `modules-math`, `world-research`) verifying deterministic PRNG/forking, AST safety, energy/balance invariants, Zip Slip prevention, and SQLite persistence.
- **Desktop Packaging & Smoke Tests (`v1.1.0`):** Verified `npm run build`, Windows x64 NSIS/portable packaging (`electron-builder`), `app.asar` byte-for-byte integrity, and Playwright smoke tests on the packaged Windows executable (`TEST_REPORT.md`).

---

## 8. Limitations & Readiness Stage

- **Readiness Stage:** `v1.1.0` completed desktop release (source-ready; `package.json` retains `"private": true` to prevent accidental npm registry publishing).
- **Limitations:**
  - External paid LLM APIs (`llmBridge.ts`), clean-VM NSIS installation/uninstallation, screen-reader accessibility, and longitudinal classroom learning outcomes have not been evaluated.
  - Primary UI and user documentation (`USER_GUIDE.md`) are in Russian.
  - Windows executables are unsigned developer builds.

---

## 9. Author Role & AI-Agent Attribution

- **Author (Ruslan Nazarov — AI Product Architect & Researcher):** Conceived the 6-laboratory architecture, defined the epistemic status model (`ADR-001`–`ADR-005`), curated historical source requirements (`SOURCES_AND_LICENSES.md`), and directed `v1.0.0`/`v1.1.0` QA acceptance.
- **AI Coding Agents:** TypeScript/React implementation, AST `ExpressionEngine`, symplectic Verlet integrator, SQLite/ZIP persistence, and Vitest/Playwright test suites were implemented by AI coding agents under author specifications.

---

## License

MIT License — see [LICENSE.txt](LICENSE.txt) and [SOURCES_AND_LICENSES.md](SOURCES_AND_LICENSES.md) for third-party BOM and historical source citations.
