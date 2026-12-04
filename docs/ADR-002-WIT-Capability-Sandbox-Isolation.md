# ADR-002: WIT Component Model Deny-by-Default Capability Sandbox Isolation

- **Status:** Accepted
- **Date:** 2026-12-04
- **Authors:** Truong Van Tinh (`tvt987`)
- **Component:** `WitCapabilityPolicy.cs`, `WitConfigExporter.cs`, `TabWitCapabilities.tsx`

## Context

Memory safety alone is insufficient if a sandboxed WebAssembly plugin inherits ambient authority to read host files, open raw TCP sockets to internal cloud metadata endpoints (`169.254.169.254`), spawn OS subprocesses, or exchange raw shared memory pointers with sibling tenants.

In legacy container deployments, ambient POSIX permissions require complex seccomp/AppArmor profiles that are error-prone and frequently misconfigured.

## Decision

AegisWasm v3.0 implements **Capability-Based Security (Object-Capability Model)** over the **WASI 0.2 WebAssembly Interface Types (WIT)** Component Model:

1. **Deny-by-Default Linker Policy (`DenyByDefault-WASI02`):**
   - A plugin world (`world sandboxed-plugin`) starts with **zero ambient imports** (`Isolation Score = 100`, Grade `A+`).
   - Only explicitly approved WASI 0.2 virtualized interfaces may be linked at instantiation:
     - `wasi:clocks/monotonic-clock@0.2.0` (with `50 us` Spectre-mitigation timing jitter)
     - `wasi:clocks/wall-clock@0.2.0` (UTC coarse epoch)
     - `wasi:http/outgoing-handler@0.2.0` (TLS 1.3 mediated egress pinned strictly to tenant allowlist; RFC1918 and loopback blocked)
     - `wasi:keyvalue/store@0.2.0` (strictly namespace-prefixed to `kv://{tenantId}/*` with 4 MiB quota)
     - `wasi:random/random@0.2.0` (rate-limited CSPRNG)
     - `wasi:logging/logging@0.2.0` (16 KiB ANSI-stripped ring buffer)
2. **Hard-Blocked Host Surfaces:**
   - `wasi:filesystem/preopens@0.2.0`, `wasi:sockets/tcp@0.2.0`, `host:proc/exec-syscall@0.0.0`, and `host:mem/cross-tenant-ipc@0.0.0` are immutably blocked in the multi-tenant edge profile. Requesting them never grants access and records a `HardBlockedViolation` audit penalty.
   - Any unrecognized custom WIT interface is automatically rejected with `DeniedUnknownInterface`.
3. **Deterministic Contract & Runtime Config Export:**
   - Every policy configuration deterministically generates a syntactically valid `world.wit` (`0.2.0`) contract and matching `wasmtime-sandbox.toml` configuration sealed by a canonical `SHA-256` digest identical across `.NET 10` and browser verification.

## Consequences

- **Positive:** Eliminates entire classes of SSRF, lateral movement, container breakout, and supply-chain filesystem exfiltration by construction — unlinked imports simply do not exist in the component's ABI table.
- **Trade-off:** Plugins requiring direct POSIX file APIs or raw TCP protocols must be refactored to use `wasi:keyvalue/store@0.2.0` and `wasi:http/outgoing-handler@0.2.0` mediated interfaces.
