using AegisWasm.Api.Models;

namespace AegisWasm.Api.Engine;

public static class LinearMemoryAllocator
{
    public static int ClampInitialPages(int pages) =>
        Math.Clamp(pages, WasmSandboxConstants.MinPagesPerTenant, WasmSandboxConstants.MaxPagesPerTenant);

    public static int ClampMaxPages(int maxPages, int initialPages)
    {
        var clampedInitial = ClampInitialPages(initialPages);
        return Math.Clamp(maxPages, clampedInitial, WasmSandboxConstants.MaxPagesPerTenant);
    }

    public static long PagesToBytes(int pages) =>
        (long)pages * WasmSandboxConstants.PageSizeBytes;

    public static MemoryGrowResult GrowMemory(int currentPages, int deltaPages, int maxPages)
    {
        var safeCurrent = ClampInitialPages(currentPages);
        var safeMax = ClampMaxPages(maxPages, safeCurrent);

        if (deltaPages < 0)
        {
            var allocated = PagesToBytes(safeCurrent);
            return new MemoryGrowResult(
                Succeeded: false,
                ReturnSentinel: -1,
                PreviousPages: safeCurrent,
                CurrentPages: safeCurrent,
                AllocatedBytes: allocated,
                GuardStartOffsetBytes: allocated,
                GuardEndOffsetBytes: allocated + WasmSandboxConstants.GuardPageBytes - 1,
                Reason: "Negative page delta rejected by WebAssembly memory.grow specification.");
        }

        var targetPages = safeCurrent + deltaPages;
        if (targetPages > safeMax || targetPages > WasmSandboxConstants.MaxPagesPerTenant)
        {
            var allocated = PagesToBytes(safeCurrent);
            return new MemoryGrowResult(
                Succeeded: false,
                ReturnSentinel: -1,
                PreviousPages: safeCurrent,
                CurrentPages: safeCurrent,
                AllocatedBytes: allocated,
                GuardStartOffsetBytes: allocated,
                GuardEndOffsetBytes: allocated + WasmSandboxConstants.GuardPageBytes - 1,
                Reason: $"Requested {targetPages} pages exceeds tenant ceiling ({safeMax} pages). Returned -1 sentinel.");
        }

        var newAllocated = PagesToBytes(targetPages);
        return new MemoryGrowResult(
            Succeeded: true,
            ReturnSentinel: safeCurrent,
            PreviousPages: safeCurrent,
            CurrentPages: targetPages,
            AllocatedBytes: newAllocated,
            GuardStartOffsetBytes: newAllocated,
            GuardEndOffsetBytes: newAllocated + WasmSandboxConstants.GuardPageBytes - 1,
            Reason: deltaPages == 0
                ? "Zero-delta grow returned current linear memory size."
                : $"Committed +{deltaPages} linear memory page(s) ({deltaPages * 64} KiB).");
    }

    public static MemoryAccessProbeResult ProbeAccess(long offsetBytes, int accessWidthBytes, int currentPages)
    {
        var safePages = ClampInitialPages(currentPages);
        var safeWidth = Math.Clamp(accessWidthBytes, 1, 64);
        var allocated = PagesToBytes(safePages);
        var guardStart = allocated;
        var guardEnd = allocated + WasmSandboxConstants.GuardPageBytes - 1;

        if (offsetBytes < 0)
        {
            return new MemoryAccessProbeResult(
                Verdict: "UnderflowGuardTrap",
                IsTrapped: true,
                GuardBarrierFlared: true,
                TrapCode: "WASM_TRAP_MEMORY_UNDERFLOW_GUARD",
                OffsetBytes: offsetBytes,
                AccessWidthBytes: safeWidth,
                PageIndex: -1,
                PageOffsetBytes: 0,
                AllocatedBytes: allocated,
                GuardStartOffsetBytes: guardStart,
                GuardEndOffsetBytes: guardEnd,
                HeadroomBytes: 0,
                Diagnostic: "Negative linear offset tripped lower PROT_NONE guard page. Tenant halted with 0 bytes leaked.");
        }

        var endOffsetExclusive = offsetBytes + safeWidth;
        if (endOffsetExclusive <= allocated)
        {
            var pageIndex = (int)(offsetBytes / WasmSandboxConstants.PageSizeBytes);
            var pageOffset = (int)(offsetBytes % WasmSandboxConstants.PageSizeBytes);
            return new MemoryAccessProbeResult(
                Verdict: "SafeInBounds",
                IsTrapped: false,
                GuardBarrierFlared: false,
                TrapCode: "NONE",
                OffsetBytes: offsetBytes,
                AccessWidthBytes: safeWidth,
                PageIndex: pageIndex,
                PageOffsetBytes: pageOffset,
                AllocatedBytes: allocated,
                GuardStartOffsetBytes: guardStart,
                GuardEndOffsetBytes: guardEnd,
                HeadroomBytes: allocated - endOffsetExclusive,
                Diagnostic: $"Access [0x{offsetBytes:X}..0x{endOffsetExclusive - 1:X}] verified inside page #{pageIndex} of {safePages}.");
        }

        if (offsetBytes < allocated + WasmSandboxConstants.GuardPageBytes)
        {
            return new MemoryAccessProbeResult(
                Verdict: "GuardPageTrap",
                IsTrapped: true,
                GuardBarrierFlared: true,
                TrapCode: "WASM_TRAP_MEMORY_OOB_GUARD",
                OffsetBytes: offsetBytes,
                AccessWidthBytes: safeWidth,
                PageIndex: safePages,
                PageOffsetBytes: (int)Math.Max(0, offsetBytes - allocated),
                AllocatedBytes: allocated,
                GuardStartOffsetBytes: guardStart,
                GuardEndOffsetBytes: guardEnd,
                HeadroomBytes: 0,
                Diagnostic: $"OOB access at 0x{offsetBytes:X} struck PROT_NONE hardware guard page [0x{guardStart:X}..0x{guardEnd:X}]. Tenant terminated; host and peer vaults untouched.");
        }

        return new MemoryAccessProbeResult(
            Verdict: "VirtualSandboxBoundaryTrap",
            IsTrapped: true,
            GuardBarrierFlared: true,
            TrapCode: "WASM_TRAP_VIRTUAL_BOUNDARY_OOB",
            OffsetBytes: offsetBytes,
            AccessWidthBytes: safeWidth,
            PageIndex: (int)(offsetBytes / WasmSandboxConstants.PageSizeBytes),
            PageOffsetBytes: (int)(offsetBytes % WasmSandboxConstants.PageSizeBytes),
            AllocatedBytes: allocated,
            GuardStartOffsetBytes: guardStart,
            GuardEndOffsetBytes: guardEnd,
            HeadroomBytes: 0,
            Diagnostic: $"Access at 0x{offsetBytes:X} exceeded 4 GiB static reservation / upper guard fence. Cross-tenant escape neutralized.");
    }

    public static LinearMemoryReport BuildReport(
        int initialPages,
        int currentPages,
        int maxPages,
        long peakHeapBytes,
        MemoryAccessProbeResult lastProbe)
    {
        var allocated = PagesToBytes(currentPages);
        var clampedPeak = Math.Clamp(peakHeapBytes, 0L, allocated);
        var utilization = allocated > 0
            ? Math.Round((double)clampedPeak * 100.0 / allocated, 2, MidpointRounding.AwayFromZero)
            : 0.0;

        var stackPages = Math.Min(1, currentPages);
        var dataPages = currentPages >= 2 ? 1 : 0;
        var heapPages = Math.Max(0, currentPages - stackPages - dataPages);

        var segments = new List<LinearMemorySegment>
        {
            new("Shadow Stack & Call Frames", 0, stackPages, PagesToBytes(stackPages), "RW")
        };

        if (dataPages > 0)
        {
            segments.Add(new("Static ROData & WIT Canonical ABI", 1, dataPages, PagesToBytes(dataPages), "R-"));
        }

        if (heapPages > 0)
        {
            segments.Add(new("Linear Heap Allocator", stackPages + dataPages, heapPages, PagesToBytes(heapPages), "RW"));
        }

        segments.Add(new("Hardware Guard Page (Unmapped)", currentPages, 1, WasmSandboxConstants.GuardPageBytes, "PROT_NONE"));

        return new LinearMemoryReport(
            InitialPages: initialPages,
            CurrentPages: currentPages,
            MaxPages: maxPages,
            PageSizeBytes: WasmSandboxConstants.PageSizeBytes,
            AllocatedBytes: allocated,
            GuardPageBytes: WasmSandboxConstants.GuardPageBytes,
            PeakHeapBytes: clampedPeak,
            UtilizationPercent: utilization,
            LastAccessOffsetBytes: lastProbe.OffsetBytes,
            AccessVerdict: lastProbe.Verdict,
            GuardBarrierFlared: lastProbe.GuardBarrierFlared,
            Segments: segments);
    }
}
