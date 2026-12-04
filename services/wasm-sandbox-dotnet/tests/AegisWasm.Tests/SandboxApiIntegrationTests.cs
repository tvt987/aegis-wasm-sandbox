using System.Net;
using System.Net.Http.Json;
using AegisWasm.Api.Models;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace AegisWasm.Tests;

public sealed class SandboxApiIntegrationTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly HttpClient _client;

    public SandboxApiIntegrationTests(WebApplicationFactory<Program> factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task GetHealth_Returns200WithEightVaultTenants()
    {
        var response = await _client.GetAsync("/api/v1/health");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<HealthResponse>();
        Assert.NotNull(body);
        Assert.Equal("aegis-wasm-sandbox", body.Service);
        Assert.Equal("0.2.0", body.WasiSpec);
        Assert.Equal(8, body.TenantVaultCount);
    }

    [Fact]
    public async Task PostExecute_NormalWorkload_Returns200Completed()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/execute", new ExecuteSandboxRequest(
            TenantId: "tenant-01-auth-jwt",
            WorkloadProfile: "jwt-edge-verify",
            FuelLimit: 40_000,
            InitialPages: 4,
            MaxPages: 16));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ExecuteSandboxResponse>();
        Assert.NotNull(body);
        Assert.Equal("Completed", body.Status);
        Assert.NotEmpty(body.FuelTrace);
    }

    [Fact]
    public async Task PostExecute_RogueInfiniteLoop_ReturnsPreemptedOutOfFuel()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/execute", new ExecuteSandboxRequest(
            TenantId: "tenant-07-rogue-cpu",
            WorkloadProfile: "rogue-infinite-loop",
            FuelLimit: 35_000));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ExecuteSandboxResponse>();
        Assert.NotNull(body);
        Assert.Equal("PreemptedOutOfFuel", body.Status);
        Assert.True(body.Preempted);
        Assert.Equal(35_000L, body.FuelConsumed);
    }

    [Fact]
    public async Task PostExecute_OobEscape_FlaresGuardPageBarrier()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/execute", new ExecuteSandboxRequest(
            TenantId: "tenant-08-oob-probe",
            WorkloadProfile: "oob-buffer-escape",
            InitialPages: 4));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ExecuteSandboxResponse>();
        Assert.NotNull(body);
        Assert.Equal("TrappedGuardPageOob", body.Status);
        Assert.True(body.MemoryReport.GuardBarrierFlared);
    }

    [Fact]
    public async Task GetCapabilities_ReturnsDefaultDenyByDefaultPolicy()
    {
        var response = await _client.GetAsync("/api/v1/capabilities?tenantId=tenant-02-webp-img");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<CapabilityEvaluationResponse>();
        Assert.NotNull(body);
        Assert.Equal("tenant-02-webp-img", body.TenantId);
        Assert.Equal("DenyByDefault-WASI02", body.PolicyMode);
        Assert.Equal(4, body.HardBlockedCount);
    }

    [Fact]
    public async Task PostCapabilities_BlocksHostFilesystemAndRawTcpSockets()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/capabilities", new CapabilityEvaluationRequest(
            TenantId: "tenant-audit",
            RequestedCapabilities:
            [
                "wasi:http/outgoing-handler@0.2.0",
                "wasi:filesystem/preopens@0.2.0",
                "wasi:sockets/tcp@0.2.0"
            ]));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<CapabilityEvaluationResponse>();
        Assert.NotNull(body);
        Assert.Equal(1, body.GrantedCount);
        Assert.False(body.Capabilities.Single(c => c.InterfaceId == "wasi:filesystem/preopens@0.2.0").Granted);
        Assert.False(body.Capabilities.Single(c => c.InterfaceId == "wasi:sockets/tcp@0.2.0").Granted);
    }

    [Fact]
    public async Task GetColdStartBenchmark_ReturnsSub450UsWasiTarget()
    {
        var response = await _client.GetAsync("/api/v1/coldstart-benchmark?tenantCount=64&moduleSizeKiB=256&snapshotEnabled=true");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<ColdStartBenchmarkResponse>();
        Assert.NotNull(body);
        Assert.True(body.WasiSub450UsTargetMet);
        Assert.Equal(4, body.Runtimes.Count);
    }

    [Fact]
    public async Task PostColdStartBenchmark_AcceptsJsonPayloadAndComputesSpeedups()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/coldstart-benchmark", new ColdStartBenchmarkRequest(
            TenantCount: 128,
            ModuleSizeKiB: 512,
            SnapshotEnabled: true));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ColdStartBenchmarkResponse>();
        Assert.NotNull(body);
        Assert.Equal(128, body.TenantCount);
        Assert.True(body.WasiSpeedupVsContainer > 500);
    }

    [Fact]
    public async Task PostExportWit_ReturnsValidWitAndWasmtimeTomlWithSha256()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/export-wit", new ExportWitRequest(
            TenantId: "tenant-03-gql-waf",
            FuelLimit: 60_000,
            InitialPages: 8,
            MaxPages: 32,
            RequestedCapabilities:
            [
                "wasi:http/outgoing-handler@0.2.0",
                "wasi:keyvalue/store@0.2.0"
            ]));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ExportWitResponse>();
        Assert.NotNull(body);
        Assert.Contains("world sandboxed-plugin", body.WitInterfaceSource);
        Assert.Contains("[fuel_metering]", body.WasmtimeTomlConfig);
        Assert.Equal(64, body.ConfigSha256.Length);
    }

    [Fact]
    public async Task CorsPreflight_AllowsGitHubPagesOrigin()
    {
        using var req = new HttpRequestMessage(HttpMethod.Options, "/api/v1/health");
        req.Headers.Add("Origin", "https://tvt987.github.io");
        req.Headers.Add("Access-Control-Request-Method", "GET");

        var response = await _client.SendAsync(req);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values));
        Assert.Contains("https://tvt987.github.io", values);
    }
}
