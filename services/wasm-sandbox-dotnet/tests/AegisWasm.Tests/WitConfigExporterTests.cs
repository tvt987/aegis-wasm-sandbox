using AegisWasm.Api.Engine;
using AegisWasm.Api.Models;
using Xunit;

namespace AegisWasm.Tests;

public sealed class WitConfigExporterTests
{
    [Fact]
    public void Generate_DefaultRequest_ProducesValidWit02PackageAndToml()
    {
        var result = WitConfigExporter.Generate(new ExportWitRequest());

        Assert.Equal("0.2.0", result.WasiVersion);
        Assert.Equal("aegis-edge:tenant-01-auth-jwt@0.2.0", result.PackageId);
        Assert.Contains("package aegis-edge:tenant-01-auth-jwt@0.2.0;", result.WitInterfaceSource);
        Assert.Contains("world sandboxed-plugin {", result.WitInterfaceSource);
        Assert.Contains("export edge-handler;", result.WitInterfaceSource);
        Assert.Contains("wasm_component_model = true", result.WasmtimeTomlConfig);
        Assert.Contains("default_policy = \"deny\"", result.WasmtimeTomlConfig);
        Assert.Equal(64, result.ConfigSha256.Length);
    }

    [Fact]
    public void Generate_EmptyCapabilityList_ProducesPureComputeWorld()
    {
        var result = WitConfigExporter.Generate(new ExportWitRequest(
            TenantId: "tenant-pure-compute",
            RequestedCapabilities: []));

        Assert.Empty(result.ActiveImports);
        Assert.Contains("Pure compute-only world", result.WitInterfaceSource);
        Assert.Equal(WitCapabilityPolicy.Catalog.Count, result.BlockedSurfaces.Count);
    }

    [Fact]
    public void Generate_NeverExportsHardBlockedHostSurfacesAsActiveImports()
    {
        var result = WitConfigExporter.Generate(new ExportWitRequest(
            TenantId: "tenant-untrusted",
            RequestedCapabilities:
            [
                "wasi:clocks/monotonic-clock@0.2.0",
                "wasi:filesystem/preopens@0.2.0",
                "wasi:sockets/tcp@0.2.0",
                "host:proc/exec-syscall@0.0.0"
            ]));

        Assert.Single(result.ActiveImports);
        Assert.Contains("wasi:clocks/monotonic-clock@0.2.0", result.ActiveImports);
        Assert.DoesNotContain("import wasi:filesystem/preopens@0.2.0;", result.WitInterfaceSource);
        Assert.Contains("// DENIED: wasi:filesystem/preopens@0.2.0", result.WitInterfaceSource);
        Assert.Contains("allow_host_filesystem = false", result.WasmtimeTomlConfig);
        Assert.Contains("allow_raw_sockets = false", result.WasmtimeTomlConfig);
    }

    [Fact]
    public void Generate_IsDeterministicAndSha256ReactsToFuelChanges()
    {
        var req1 = new ExportWitRequest(TenantId: "tenant-det", FuelLimit: 40_000, InitialPages: 4, MaxPages: 16);
        var req2 = new ExportWitRequest(TenantId: "tenant-det", FuelLimit: 40_000, InitialPages: 4, MaxPages: 16);
        var req3 = new ExportWitRequest(TenantId: "tenant-det", FuelLimit: 45_000, InitialPages: 4, MaxPages: 16);

        var r1 = WitConfigExporter.Generate(req1);
        var r2 = WitConfigExporter.Generate(req2);
        var r3 = WitConfigExporter.Generate(req3);

        Assert.Equal(r1.ConfigSha256, r2.ConfigSha256);
        Assert.NotEqual(r1.ConfigSha256, r3.ConfigSha256);
    }

    [Fact]
    public void Generate_SanitizesUnsafeTenantAndNamespaceIdentifiers()
    {
        var result = WitConfigExporter.Generate(new ExportWitRequest(
            TenantId: "  Tenant_Alpha/../../ETC! ",
            PackageNamespace: "My Org::Edge"));

        Assert.Equal("tenant-alphaetc", result.TenantId);
        Assert.StartsWith("my-orgedge:", result.PackageId);
    }

    [Fact]
    public void Generate_EmbedsExactLinearMemoryAndGuardPageConstantsInToml()
    {
        var result = WitConfigExporter.Generate(new ExportWitRequest(
            InitialPages: 10,
            MaxPages: 40,
            EpochQuantumUs: 500));

        Assert.Contains("page_size_bytes = 65536", result.WasmtimeTomlConfig);
        Assert.Contains("initial_pages = 10", result.WasmtimeTomlConfig);
        Assert.Contains("max_pages = 40", result.WasmtimeTomlConfig);
        Assert.Contains("max_linear_bytes = 2621440", result.WasmtimeTomlConfig);
        Assert.Contains("guard_page_bytes = 65536", result.WasmtimeTomlConfig);
        Assert.Contains("epoch_tick_microseconds = 500", result.WasmtimeTomlConfig);
    }
}
