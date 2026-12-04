using AegisWasm.Api.Engine;
using Xunit;

namespace AegisWasm.Tests;

public sealed class WitCapabilityPolicyTests
{
    [Fact]
    public void Evaluate_EmptyRequestedCapabilities_DeniesEverythingAndScoresPerfect100()
    {
        var eval = WitCapabilityPolicy.Evaluate("tenant-zero", [], null);

        Assert.Equal("DenyByDefault-WASI02", eval.PolicyMode);
        Assert.Equal(100, eval.IsolationScore);
        Assert.Equal("A+", eval.AttackSurfaceGrade);
        Assert.Equal(0, eval.GrantedCount);
        Assert.Equal(WitCapabilityPolicy.Catalog.Count, eval.DeniedCount);
        Assert.Equal(4, eval.HardBlockedCount);
    }

    [Fact]
    public void Evaluate_DefaultSafeCapabilities_GrantsSixAndBlocksFourHostSurfaces()
    {
        var eval = WitCapabilityPolicy.Evaluate("tenant-01-auth-jwt", null, null);

        Assert.Equal(6, eval.GrantedCount);
        Assert.Equal(4, eval.DeniedCount);
        Assert.Equal(4, eval.HardBlockedCount);
        Assert.Equal(90, eval.IsolationScore);
        Assert.Equal("A", eval.AttackSurfaceGrade);
    }

    [Fact]
    public void Evaluate_ReplacesTenantPlaceholderInKeyValueScopeConstraint()
    {
        var eval = WitCapabilityPolicy.Evaluate("tenant-kv-edge", ["wasi:keyvalue/store@0.2.0"], null);
        var kv = eval.Capabilities.Single(c => c.InterfaceId == "wasi:keyvalue/store@0.2.0");

        Assert.True(kv.Granted);
        Assert.Contains("kv://tenant-kv-edge/*", kv.ScopeConstraint);
    }

    [Theory]
    [InlineData("wasi:filesystem/preopens@0.2.0")]
    [InlineData("wasi:sockets/tcp@0.2.0")]
    [InlineData("host:proc/exec-syscall@0.0.0")]
    [InlineData("host:mem/cross-tenant-ipc@0.0.0")]
    public void Evaluate_HardBlockedHostSurfaces_AreNeverGrantedEvenWhenRequested(string forbiddenInterface)
    {
        var eval = WitCapabilityPolicy.Evaluate("tenant-probe", [forbiddenInterface], null);
        var item = eval.Capabilities.Single(c => c.InterfaceId == forbiddenInterface);

        Assert.True(item.Requested);
        Assert.False(item.Granted);
        Assert.True(item.HardBlocked);
        Assert.Equal("HardBlockedViolation", item.Verdict);
    }

    [Fact]
    public void Evaluate_UnknownInterface_IsRejectedByDenyByDefaultLinker()
    {
        var eval = WitCapabilityPolicy.Evaluate("tenant-x", ["evil:kernel/raw-dma@9.9.9"], null);
        var item = eval.Capabilities.Single(c => c.InterfaceId == "evil:kernel/raw-dma@9.9.9");

        Assert.False(item.Granted);
        Assert.True(item.HardBlocked);
        Assert.Equal("DeniedUnknownInterface", item.Verdict);
        Assert.Equal(92, eval.IsolationScore);
    }

    [Fact]
    public void Evaluate_MultipleHostEscapeRequests_DropsIsolationScoreAndGrade()
    {
        var requested = new[]
        {
            "wasi:http/outgoing-handler@0.2.0",
            "wasi:filesystem/preopens@0.2.0",
            "wasi:sockets/tcp@0.2.0",
            "host:proc/exec-syscall@0.0.0",
            "host:mem/cross-tenant-ipc@0.0.0",
            "unknown:backdoor/pwn@0.1.0"
        };
        var eval = WitCapabilityPolicy.Evaluate("tenant-hostile", requested, null);

        Assert.Equal(1, eval.GrantedCount);
        Assert.True(eval.IsolationScore < 70);
        Assert.Equal("C", eval.AttackSurfaceGrade);
    }

    [Fact]
    public void Evaluate_CustomEgressAllowlist_SanitizesAndDeduplicates()
    {
        var eval = WitCapabilityPolicy.Evaluate(
            "tenant-egress",
            ["wasi:http/outgoing-handler@0.2.0"],
            [" https://a.example:443 ", "", "https://a.example:443", "https://b.example:443"]);

        Assert.Equal(2, eval.EgressAllowlist.Count);
        Assert.Contains("https://a.example:443", eval.EgressAllowlist);
        Assert.Contains("https://b.example:443", eval.EgressAllowlist);
    }

    [Fact]
    public void AuditWorkloadCalls_MarksMissingRequiredCapabilityAsDenied()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("graphql-query-filter");
        var policy = WitCapabilityPolicy.Evaluate("tenant-gql", ["wasi:logging/logging@0.2.0"], null);
        var audits = WitCapabilityPolicy.AuditWorkloadCalls(workload, policy);

        Assert.All(audits, a => Assert.Equal("Denied", a.Verdict));
    }

    [Fact]
    public void AuditWorkloadCalls_OobWorkloadLogsCrossTenantIpcBlock()
    {
        var workload = FuelMeteringEngine.ResolveWorkload("oob-buffer-escape");
        var policy = WitCapabilityPolicy.Evaluate("tenant-oob", ["wasi:logging/logging@0.2.0"], null);
        var audits = WitCapabilityPolicy.AuditWorkloadCalls(workload, policy);

        Assert.Contains(audits, a => a.InterfaceId == "host:mem/cross-tenant-ipc@0.0.0" && a.Verdict == "Denied");
    }
}
