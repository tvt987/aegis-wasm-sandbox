using System.Security.Cryptography;
using System.Text;
using AegisWasm.Api.Models;

namespace AegisWasm.Api.Engine;

public static class WitConfigExporter
{
    public static ExportWitResponse Generate(ExportWitRequest request)
    {
        var tenantId = SanitizeIdentifier(request.TenantId, "tenant-01-auth-jwt");
        var ns = SanitizeIdentifier(request.PackageNamespace, "aegis-edge");
        var fuelLimit = Math.Clamp(request.FuelLimit ?? 50_000L, WasmSandboxConstants.MinFuelLimit, WasmSandboxConstants.MaxFuelLimit);
        var epochUs = Math.Clamp(request.EpochQuantumUs ?? 250, WasmSandboxConstants.MinEpochQuantumUs, WasmSandboxConstants.MaxEpochQuantumUs);
        var initialPages = LinearMemoryAllocator.ClampInitialPages(request.InitialPages ?? 8);
        var maxPages = LinearMemoryAllocator.ClampMaxPages(request.MaxPages ?? 32, initialPages);

        var eval = WitCapabilityPolicy.Evaluate(tenantId, request.RequestedCapabilities, request.EgressAllowlist);
        var activeImports = eval.Capabilities
            .Where(c => c.Granted)
            .Select(c => c.InterfaceId)
            .ToList();

        var blockedSurfaces = eval.Capabilities
            .Where(c => !c.Granted)
            .Select(c => c.InterfaceId)
            .ToList();

        var packageId = $"{ns}:{tenantId}@0.2.0";

        var witLines = new List<string>
        {
            $"// AegisWasm v{WasmSandboxConstants.RuntimeVersion} — WASI 0.2 Component Model Contract",
            $"// Tenant: {tenantId} | Isolation Grade: {eval.AttackSurfaceGrade} ({eval.IsolationScore}/100)",
            $"package {packageId};",
            "",
            $"interface edge-handler {{",
            $"  record request-ctx {{",
            $"    trace-id: string,",
            $"    tenant-id: string,",
            $"    payload: list<u8>,",
            $"  }}",
            "",
            $"  record response-ctx {{",
            $"    status: u16,",
            $"    body: list<u8>,",
            $"    fuel-remaining: u64,",
            $"  }}",
            "",
            $"  handle: func(req: request-ctx) -> result<response-ctx, string>;",
            $"}}",
            "",
            $"world sandboxed-plugin {{"
        };

        if (activeImports.Count == 0)
        {
            witLines.Add("  // Pure compute-only world: zero WASI host imports granted");
        }
        else
        {
            foreach (var imp in activeImports)
            {
                witLines.Add($"  import {imp};");
            }
        }

        witLines.Add("");
        witLines.Add("  // Deny-by-default omitted / hard-blocked host surfaces:");
        foreach (var blk in blockedSurfaces)
        {
            witLines.Add($"  // DENIED: {blk}");
        }

        witLines.Add("");
        witLines.Add("  export edge-handler;");
        witLines.Add("}");

        var witSource = string.Join("\n", witLines) + "\n";

        var allowlistToml = string.Join(", ", eval.EgressAllowlist.Select(u => $"\"{EscapeToml(u)}\""));
        var importsToml = string.Join(", ", activeImports.Select(i => $"\"{EscapeToml(i)}\""));
        var blockedToml = string.Join(", ", blockedSurfaces.Select(b => $"\"{EscapeToml(b)}\""));

        var tomlLines = new List<string>
        {
            $"# AegisWasm v{WasmSandboxConstants.RuntimeVersion} — Wasmtime Production Sandbox Configuration",
            $"# Generated deterministically for WASI 0.2 Component Model isolation",
            "",
            "[tenant]",
            $"id = \"{EscapeToml(tenantId)}\"",
            $"package = \"{EscapeToml(packageId)}\"",
            $"policy_mode = \"{eval.PolicyMode}\"",
            $"isolation_score = {eval.IsolationScore}",
            "",
            "[runtime]",
            "wasm_component_model = true",
            "wasi_preview = \"0.2.0\"",
            "cranelift_opt_level = \"speed\"",
            "cow_memory_snapshot = true",
            "async_support = true",
            "",
            "[fuel_metering]",
            "consume_fuel = true",
            $"initial_fuel_limit = {fuelLimit}",
            "epoch_interruption = true",
            $"epoch_tick_microseconds = {epochUs}",
            "deterministic_preemption = true",
            "",
            "[linear_memory]",
            $"page_size_bytes = {WasmSandboxConstants.PageSizeBytes}",
            $"initial_pages = {initialPages}",
            $"max_pages = {maxPages}",
            $"max_linear_bytes = {LinearMemoryAllocator.PagesToBytes(maxPages)}",
            $"guard_page_bytes = {WasmSandboxConstants.GuardPageBytes}",
            $"static_memory_maximum_size = {WasmSandboxConstants.StaticReservationBytes}",
            $"static_memory_guard_size = {WasmSandboxConstants.StaticGuardSizeBytes}",
            "memory_init_cow = true",
            "",
            "[capabilities]",
            "default_policy = \"deny\"",
            $"granted_imports = [{importsToml}]",
            $"blocked_surfaces = [{blockedToml}]",
            "allow_host_filesystem = false",
            "allow_raw_sockets = false",
            "allow_cross_tenant_ipc = false",
            "",
            "[egress]",
            $"allowlist = [{allowlistToml}]",
            "block_rfc1918_and_loopback = true",
            "require_tls13 = true"
        };

        var tomlSource = string.Join("\n", tomlLines) + "\n";

        var canonicalPayload = witSource + "\n---\n" + tomlSource;
        var hashBytes = SHA256.HashData(Encoding.UTF8.GetBytes(canonicalPayload));
        var sha256Hex = Convert.ToHexString(hashBytes).ToLowerInvariant();

        return new ExportWitResponse(
            TenantId: tenantId,
            PackageId: packageId,
            WasiVersion: WasmSandboxConstants.WasiSpecVersion,
            ConfigSha256: sha256Hex,
            WitInterfaceSource: witSource,
            WasmtimeTomlConfig: tomlSource,
            ActiveImports: activeImports,
            BlockedSurfaces: blockedSurfaces);
    }

    private static string SanitizeIdentifier(string? raw, string fallback)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return fallback;
        }

        var sb = new StringBuilder(raw.Length);
        foreach (var ch in raw.Trim().ToLowerInvariant())
        {
            if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-')
            {
                sb.Append(ch);
            }
            else if (ch == '_' || ch == ' ')
            {
                sb.Append('-');
            }
        }

        var result = sb.ToString().Trim('-');
        return string.IsNullOrEmpty(result) ? fallback : result;
    }

    private static string EscapeToml(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("\"", "\\\"", StringComparison.Ordinal);
}
