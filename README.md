# AegisWasm v3.0 — WASI 0.2 Multi-Tenant Edge Sandbox & 3D Memory-Isolation Vault

**Live Interactive Console:** [https://tvt987.github.io/aegis-wasm-sandbox/](https://tvt987.github.io/aegis-wasm-sandbox/)

AegisWasm v3.0 is a full-stack **WASI 0.2 Component Model** multi-tenant edge sandbox engine and interactive **Industrial Porcelain Daylight** 3D memory-isolation console. It pairs a zero-warning **.NET 10 Minimal API** deterministic sandbox kernel with an exact 1:1 **TypeScript + React 19 + Three.js** frontend twin, full **EN / VI** bilingual support, and automated CI/CD deployment to GitHub Pages.

## Key Capabilities

- **64 KiB Linear-Memory Page Allocator & `PROT_NONE` OOB Guard-Page Trap:**
  - Enforces WebAssembly `65,536`-byte linear pages (`memory.grow` returning `-1` sentinel on negative/over-ceiling growth) inside a `4 GiB` Cranelift static virtual reservation with `64 KiB` unmapped `PROT_NONE` guard zones.
  - Detects in-bounds access, lower underflow, guard-page straddling/OOB reads (`WASM_TRAP_MEMORY_OOB_GUARD`), and static virtual boundary escapes with zero cross-tenant leakage.
- **Deterministic Fuel-Metering Gas Accounting & Epoch Preemption:**
  - Charges integer instruction weights (`Arithmetic = 1`, `ControlFlow = 2`, `MemoryLoadStore = 3`, `Simd128 = 4`, `HostWitCall = 25`) across basic-block checkpoints.
  - Deterministically preempts rogue infinite-loop tenants (`WASM_TRAP_OUT_OF_FUEL`) at the exact fuel ceiling without starving peer vaults.
- **WIT Component Model Deny-by-Default Capability Matrix:**
  - Zero ambient authority: scoped grants for `wasi:clocks/*`, `wasi:http/outgoing-handler@0.2.0` (TLS 1.3 allowlist), `wasi:keyvalue/store@0.2.0` (`kv://{tenantId}/*`), `wasi:random`, and `wasi:logging`.
  - Immutably hard-blocks host filesystem (`wasi:filesystem/preopens@0.2.0`), raw sockets (`wasi:sockets/tcp@0.2.0`), OS syscalls (`host:proc/exec-syscall@0.0.0`), and cross-tenant IPC (`host:mem/cross-tenant-ipc@0.0.0`).
- **Sub-0.45ms Cold-Start Snapshot Benchmark & WIT/TOML Exporter:**
  - Benchmarks **WASI 0.2 CoW Snapshot (`< 0.45ms`)** against V8 Isolate, Firecracker MicroVM (`~12ms`), and OCI Linux Container (`~180ms`) across tenant fleet scaling and 16 GiB POP density.
  - Generates syntactically valid WASI `0.2.0` `world.wit` contracts and `wasmtime-sandbox.toml` configs sealed with a deterministic `SHA-256` fingerprint identical between `.NET 10` and browser.
- **Interactive 3D Multi-Tenant Isolation Vault (Three.js + OrbitControls):**
  - Renders 8 translucent glass tenant memory vaults orbiting a central Host Runtime Bus in an **Industrial Porcelain Daylight** studio palette (`#F8FAFC` / `#FFFFFF` / `#1D4ED8` / `#059669` / `#D97706` / `#DC2626`).
  - Features `VAULT`, `TENANT`, and `TOP-DOWN` camera presets, live draining cobalt fuel rings, flaring crimson `PROT_NONE` guard-page barriers on OOB attack, and a clean 2D architectural SVG fallback via `replaceChildren()`.

## Architecture & Repository Layout

```text
aegis-wasm-sandbox/
├── .github/workflows/ci-and-deploy.yml       # .NET 10 xUnit + Vitest + Vite + GitHub Pages CI
├── docker-compose.yml                        # Local containerized API runtime
├── openapi/openapi.yaml                      # OpenAPI 3.1.0 specification (5 REST endpoints)
├── docs/
│   ├── ADR-001-WASI02-Linear-Memory-And-Fuel-Metering.md
│   └── ADR-002-WIT-Capability-Sandbox-Isolation.md
├── services/wasm-sandbox-dotnet/             # .NET 10 Minimal API + 73 xUnit tests (0 warnings)
│   ├── AegisWasm.sln
│   ├── Dockerfile
│   ├── src/AegisWasm.Api/
│   └── tests/AegisWasm.Tests/
└── web/                                      # Vite 6 + React 19 + TypeScript + Three.js + 55 Vitest tests
    ├── index.html                            # Strict OWASP CSP (script-src 'self', 0 unsafe-eval)
    └── src/
```

## REST API Endpoints (`.NET 10` Minimal API)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Runtime health, WASI `0.2.0` metadata, and 8-tenant vault roster |
| `POST` | `/api/v1/execute` | Fuel-metered execution trace, `memory.grow`, and `PROT_NONE` guard verdict |
| `GET` / `POST` | `/api/v1/capabilities` | Deny-by-default WIT capability policy evaluation & isolation score |
| `GET` / `POST` | `/api/v1/coldstart-benchmark` | WASI 0.2 vs V8 vs Firecracker vs Container cold-start & density benchmark |
| `POST` | `/api/v1/export-wit` | Deterministic `world.wit` (`0.2.0`) + `wasmtime-sandbox.toml` + `SHA-256` |

## Local Development & Verification

### Backend (`.NET 10`, 73 xUnit tests)
```bash
cd services/wasm-sandbox-dotnet
dotnet test AegisWasm.sln -c Release
dotnet run --project src/AegisWasm.Api
```

### Frontend (`Vite 6 + React 19`, 55 Vitest tests)
```bash
cd web
npm ci
npm test
npm run build
npm run dev
```

## Author

Built by **Truong Van Tinh** ([github.com/tvt987](https://github.com/tvt987)) — Solution Architect & Systems Engineer.
