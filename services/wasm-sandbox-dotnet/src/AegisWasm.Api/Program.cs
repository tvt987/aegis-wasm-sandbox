using AegisWasm.Api.Engine;
using AegisWasm.Api.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AegisFrontend", policy =>
    {
        policy
            .WithOrigins(
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "https://tvt987.github.io")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();
app.UseCors("AegisFrontend");

var api = app.MapGroup("/api/v1");

api.MapGet("/health", () => Results.Ok(WasmSandboxRuntime.GetHealth()))
    .WithName("GetHealth");

api.MapPost("/execute", (ExecuteSandboxRequest? request) =>
{
    var payload = request ?? new ExecuteSandboxRequest();
    var result = WasmSandboxRuntime.Execute(payload);
    return Results.Ok(result);
}).WithName("ExecuteSandbox");

api.MapGet("/capabilities", (string? tenantId) =>
{
    var result = WitCapabilityPolicy.Evaluate(tenantId, null, null);
    return Results.Ok(result);
}).WithName("GetCapabilities");

api.MapPost("/capabilities", (CapabilityEvaluationRequest? request) =>
{
    var payload = request ?? new CapabilityEvaluationRequest();
    var result = WitCapabilityPolicy.Evaluate(
        payload.TenantId,
        payload.RequestedCapabilities,
        payload.EgressAllowlist);
    return Results.Ok(result);
}).WithName("EvaluateCapabilities");

api.MapGet("/coldstart-benchmark", (int? tenantCount, int? moduleSizeKiB, bool? snapshotEnabled) =>
{
    var result = ColdStartBenchmarker.Run(
        tenantCount ?? 64,
        moduleSizeKiB ?? 256,
        snapshotEnabled ?? true);
    return Results.Ok(result);
}).WithName("GetColdStartBenchmark");

api.MapPost("/coldstart-benchmark", (ColdStartBenchmarkRequest? request) =>
{
    var payload = request ?? new ColdStartBenchmarkRequest();
    var result = ColdStartBenchmarker.Run(
        payload.TenantCount ?? 64,
        payload.ModuleSizeKiB ?? 256,
        payload.SnapshotEnabled ?? true);
    return Results.Ok(result);
}).WithName("PostColdStartBenchmark");

api.MapPost("/export-wit", (ExportWitRequest? request) =>
{
    var payload = request ?? new ExportWitRequest();
    var result = WitConfigExporter.Generate(payload);
    return Results.Ok(result);
}).WithName("ExportWitConfig");

app.Run();

public partial class Program;
