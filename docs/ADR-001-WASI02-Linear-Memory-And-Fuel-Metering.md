# ADR-001: WASI 0.2 Linear-Memory 64 KiB Paging, Guard-Page OOB Trapping, and Deterministic Fuel Metering

- **Status:** Accepted
- **Date:** 2026-12-04
- **Authors:** Truong Van Tinh (`tvt987`)
- **Component:** `services/wasm-sandbox-dotnet` & `web/src/engine`

## Context

Multi-tenant edge compute platforms execute untrusted third-party plugins (JWT verifiers, GraphQL policy filters, media transforms, A/B routers) co-located inside the same host worker process to achieve sub-millisecond cold starts (`< 0.45ms`) and high density (`> 10,000` isolates per 16 GiB POP node).

Traditional OS-level containers (`runc`) incur `~180ms` cold start and `~64 MiB` memory overhead per tenant, while KVM MicroVMs (Firecracker) require `~12ms` and `~28 MiB`. Running plugins directly in a shared host process without deterministic bounds creates two catastrophic failure modes:

1. **Out-of-Bounds (OOB) Memory Escape / Cross-Tenant Read:** A malicious or buggy pointer arithmetic sequence reads past a tenant's linear memory heap into an adjacent tenant's secrets or host kernel structures.
2. **CPU Starvation via Infinite Spin Loops:** A rogue tenant enters `while (true)` and starves co-located tenants sharing the host worker thread pool.

## Decision

AegisWasm v3.0 adopts the **WASI 0.2 Component Model** memory and execution safety invariants with deterministic 1:1 math verified across both `.NET 10` (`AegisWasm.Api`) and the TypeScript interactive twin (`web/src/engine`):

1. **64 KiB WebAssembly Linear Memory Page Allocator:**
   - Every tenant owns an isolated contiguous linear memory address space quantized strictly in `65,536`-byte (`64 KiB`) pages (`min = 1`, `max = 256` pages / `16 MiB` hard ceiling per edge isolate).
   - `memory.grow(delta)` strictly enforces the tenant `maxPages` ceiling and WebAssembly specification semantics, returning `-1` without mutating state on negative or out-of-ceiling requests.
2. **Hardware `PROT_NONE` Guard Pages + 4 GiB Static Reservation:**
   - Each tenant's linear memory is bracketed by unmapped `64 KiB` `PROT_NONE` hardware guard pages inside a `4 GiB` Cranelift virtual reservation (`2 GiB` static guard region).
   - Any load/store straddling or exceeding `allocatedBytes` triggers an immediate synchronous `WASM_TRAP_MEMORY_OOB_GUARD` (or `WASM_TRAP_MEMORY_UNDERFLOW_GUARD` / `WASM_TRAP_VIRTUAL_BOUNDARY_OOB`) without branch misprediction leakage, terminating only the offending tenant with `0` bytes leaked.
3. **Deterministic Instruction Fuel Metering & Epoch Interruption:**
   - Every basic block and loop back-edge deducts deterministic integer fuel weights (`Arithmetic = 1`, `ControlFlow = 2`, `MemoryLoadStore = 3`, `Simd128 = 4`, `HostWitCall = 25`).
   - Exhausting `fuelLimit` triggers `WASM_TRAP_OUT_OF_FUEL` at the exact instruction boundary (`preempted = true`), neutralizing infinite loops regardless of host CPU clock speed, backed by configurable epoch interruption quanta (`50..5000 us`).

## Consequences

- **Positive:** Sub-millisecond cold start (`~0.20ms` P50 with CoW snapshots), deterministic billing and CPU fairness, and hardware-enforced zero cross-tenant memory leakage.
- **Trade-off:** Fuel instrumentation adds ~4–7% instruction throughput overhead compared to unmetered native code, which is an acceptable price for guaranteed multi-tenant edge stability and zero noisy-neighbor starvation.
