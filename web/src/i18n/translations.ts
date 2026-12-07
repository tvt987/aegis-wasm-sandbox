import type { CameraPreset, LightingAtmosphere, Locale, TabId } from '../engine/types';
import type { HypervisorActivityPhaseId } from '../engine/hypervisorActivityDirector';

export interface Translations {
  brandTitle: string;
  brandSubtitle: string;
  wasiBadge: string;
  runtimeModeBadge: string;
  tabs: Record<TabId, { num: string; label: string }>;
  masthead: {
    isolates: string;
    zeroLeak: string;
    coldStart: string;
  };
  stage: {
    cameraLabels: Record<'corridor' | 'macro' | 'bus' | 'topdown', string>;
    lightingLabels: Record<LightingAtmosphere, string>;
    cutawayOn: string;
    cutawayOff: string;
    orbitPause: string;
    orbitResume: string;
    zoomIn: string;
    zoomOut: string;
    zoomReset: string;
    zoomHint: string;
    tourIdle: string;
    tourActivePrefix: string;
    tourAriaLabel: string;
    tourBannerPrefix: string;
    soundOn: string;
    soundOff: string;
    soundAriaLabel: string;
    scenarioHealthy: string;
    scenarioRogue: string;
    scenarioOob: string;
    hudReady: string;
    livingOps: {
      barLabel: string;
      ariaLabel: string;
      autoOn: string;
      autoOff: string;
      phases: Record<HypervisorActivityPhaseId, string>;
      readouts: Record<HypervisorActivityPhaseId, string>;
    };
  };
  inspector: {
    title: string;
    leftBank: string;
    rightBank: string;
    btnGrow: string;
    btnRogue: string;
    btnOob: string;
    btnReset: string;
    linearMem: string;
    fuelBudget: string;
    guardFence: string;
    guardArmed: string;
    guardTrapped: string;
    witBitmap: string;
    execLatency: string;
    jumpWorkbench: string;
    bankTitle: string;
  };
  workbench: {
    eyebrow: string;
    title: string;
    sub: string;
    panelFuel: string;
    panelWit: string;
    panelColdStart: string;
    panelExport: string;
    loading: string;
  };
  fuel: {
    controlsTitle: string;
    tenantLabel: string;
    workloadLabel: string;
    fuelLimitLabel: string;
    epochQuantumLabel: string;
    initialPagesLabel: string;
    maxPagesLabel: string;
    growDeltaLabel: string;
    probeOffsetLabel: string;
    probeSafeBtn: string;
    probeGuardBtn: string;
    probeVirtualBtn: string;
    growResultTitle: string;
    trapCodeLabel: string;
    instructionsLabel: string;
    fuelUsedLabel: string;
    guardStatus: string;
    memoryMapTitle: string;
    memoryMapSub: string;
    guardZoneTag: string;
    chartTitle: string;
    chartSub: string;
    chartXAxis: string;
    chartYAxis: string;
    chartFuelCeiling: string;
    chartPreemptMarker: string;
    chartOobMarker: string;
    traceTableTitle: string;
    colStep: string;
    colInst: string;
    colFuel: string;
    colRemaining: string;
    colEvent: string;
  };
  wit: {
    policyTitle: string;
    policySub: string;
    tenantSelect: string;
    presetMinimal: string;
    presetStandard: string;
    presetHostileProbe: string;
    scoreLabel: string;
    gradeLabel: string;
    grantedLabel: string;
    hardBlockedLabel: string;
    bitmapTitle: string;
    bitmapSafeMask: string;
    bitmapBlockedMask: string;
    bitmapInvariant: string;
    egressTitle: string;
    colInterface: string;
    colCategory: string;
    colRisk: string;
    colAction: string;
    colVerdict: string;
    colConstraint: string;
    btnGrant: string;
    btnRevoke: string;
    btnProbeBlocked: string;
    btnClearProbe: string;
    auditTitle: string;
    auditEmpty: string;
  };
  coldstart: {
    benchTitle: string;
    benchSub: string;
    tenantsSlider: string;
    moduleSizeSlider: string;
    snapshotToggle: string;
    snapshotOn: string;
    snapshotOff: string;
    speedupFirecracker: string;
    speedupContainer: string;
    ramSaved: string;
    sub450BadgePass: string;
    sub450BadgeWarn: string;
    chartTitle: string;
    chartSub: string;
    colRuntime: string;
    colBoundary: string;
    colP50: string;
    colP99: string;
    colMem: string;
    colDensity: string;
    colFleetMs: string;
    exportTitle: string;
    exportSub: string;
    namespaceLabel: string;
    shaLabel: string;
    tabWit: string;
    tabToml: string;
    tabJson: string;
    copyBtn: string;
    copiedBtn: string;
    downloadBtn: string;
    printAuditBtn: string;
  };
  statusLabels: Record<string, string>;
  verdictLabels: Record<string, string>;
  footerNote: string;
  shortcuts: {
    triggerLabel: string;
    title: string;
    closeLabel: string;
    tabsDesc: string;
    spaceDesc: string;
    resetDesc: string;
    langDesc: string;
    helpDesc: string;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    brandTitle: 'AEGISWASM',
    brandSubtitle: 'WASI 0.2 Multi-Tenant Micro-VM Isolation Corridor',
    wasiBadge: 'WASI 0.2.0',
    runtimeModeBadge: 'DETERMINISTIC TWIN',
    tabs: {
      vault: { num: '01', label: 'Corridor 3D' },
      fuel: { num: '02', label: 'Fuel & Memory' },
      wit: { num: '03', label: 'WIT Matrix' },
      coldstart: { num: '04', label: 'Cold-Start & Export' },
    },
    masthead: {
      isolates: '8/8 ISOLATES',
      zeroLeak: '0 B LEAKED',
      coldStart: 'CoW',
    },
    stage: {
      cameraLabels: {
        corridor: 'Corridor Hero',
        macro: 'Chamber Macro',
        bus: 'WIT Bus',
        topdown: 'Top-Down',
      },
      lightingLabels: {
        obsidian: 'Obsidian Lab',
        cleanroom: 'Cleanroom Noon',
        thermal: 'Thermal Audit',
      },
      cutawayOn: 'Cutaway ON',
      cutawayOff: 'Cutaway',
      orbitPause: 'Pause',
      orbitResume: 'Resume',
      zoomIn: '+',
      zoomOut: '-',
      zoomReset: 'Reset',
      zoomHint: 'Drag 360° · Right-Drag Pan · Ctrl+Scroll Zoom',
      tourIdle: 'Tour',
      tourActivePrefix: 'Tour',
      tourAriaLabel: 'Guided 3D tour and procedural foley audio',
      tourBannerPrefix: 'TOUR',
      soundOn: 'Sound: ON',
      soundOff: 'Sound: OFF',
      soundAriaLabel: 'Toggle procedural Wasm hypervisor audio foley',
      scenarioHealthy: 'Healthy Fleet',
      scenarioRogue: 'Rogue Spin-Loop',
      scenarioOob: 'OOB Escape Probe',
      hudReady: 'WASI 0.2 ISOLATION ACTIVE',
      livingOps: {
        barLabel: 'LIVE OPS',
        ariaLabel: 'Wasm Hypervisor Living Ops Director',
        autoOn: 'Auto: ON',
        autoOff: 'Auto: OFF',
        phases: {
          'cold-start': 'Cold Start',
          'rogue-intercept': 'Rogue Intercept',
          'fuel-throttle': 'Fuel Throttle',
          'zero-escape': 'Zero-Escape',
        },
        readouts: {
          'cold-start': '0.4ms CoW · DRONE PATROL ARMED',
          'rogue-intercept': 'DRONE CAGE ON T08 · 0 B ESCAPE',
          'fuel-throttle': 'T08 CAGED · T07 FUEL CLAMP 0%',
          'zero-escape': 'ZERO-ESCAPE · WASI SCAN SIGNED',
        },
      },
    },
    inspector: {
      title: 'Chamber Telemetry',
      leftBank: 'Left Bank (T01-T04)',
      rightBank: 'Right Bank (T05-T08)',
      btnGrow: '+2p Grow',
      btnRogue: 'Rogue Loop',
      btnOob: 'OOB Probe',
      btnReset: 'Reset Cell',
      linearMem: 'Linear Memory',
      fuelBudget: 'Fuel Budget',
      guardFence: 'PROT_NONE Guard',
      guardArmed: 'ARMED · 0 B LEAK',
      guardTrapped: 'TRAPPED · 0 B LEAK',
      witBitmap: 'WIT Cap Bitmap',
      execLatency: 'Exec Time',
      jumpWorkbench: 'Deep Workbench',
      bankTitle: '2x4 Isolation Bay Rack',
    },
    workbench: {
      eyebrow: 'WASI PREVIEW 2 · .NET 10 PARITY ENGINE',
      title: 'Hypervisor Diagnostics & Verification Workbench',
      sub: 'Live 64 KiB linear memory pages, deterministic fuel-gas preemption, 10-bit WIT capability bitmap enforcement, and CoW snapshot packing benchmarks.',
      panelFuel: 'Fuel & Linear Memory',
      panelWit: 'WIT Capability Matrix',
      panelColdStart: 'Cold-Start Benchmark',
      panelExport: 'WIT / TOML & A4 Audit',
      loading: 'LOADING WORKBENCH...',
    },
    fuel: {
      controlsTitle: 'Fuel-Metering & Linear Memory Debugger',
      tenantLabel: 'Target Chamber',
      workloadLabel: 'Wasm Workload Profile',
      fuelLimitLabel: 'Fuel Gas Ceiling (instructions)',
      epochQuantumLabel: 'Epoch Interruption Tick (us)',
      initialPagesLabel: 'Initial Linear Pages (64 KiB)',
      maxPagesLabel: 'Max Ceiling (pages)',
      growDeltaLabel: 'Simulate memory.grow(delta)',
      probeOffsetLabel: 'Memory Probe Offset (bytes)',
      probeSafeBtn: 'In-Bounds Heap',
      probeGuardBtn: 'Strike PROT_NONE',
      probeVirtualBtn: 'Exceed 4 GiB',
      growResultTitle: 'memory.grow() Sentinel Verification',
      trapCodeLabel: 'Trap Code',
      instructionsLabel: 'Instructions',
      fuelUsedLabel: 'Fuel Burned',
      guardStatus: 'Guard Verdict',
      memoryMapTitle: '64 KiB Linear Memory Map & PROT_NONE Guard',
      memoryMapSub: 'Each block equals 65,536 bytes. Hatched crimson tail page enforces zero-leak hardware OOB trapping.',
      guardZoneTag: 'PROT_NONE 64 KiB GUARD',
      chartTitle: 'Fuel Burn vs Instruction Steps',
      chartSub: 'Deterministic Cranelift basic-block fuel metering with hard preemption ceiling.',
      chartXAxis: 'Execution Steps',
      chartYAxis: 'Cumulative Fuel',
      chartFuelCeiling: 'Fuel Ceiling',
      chartPreemptMarker: 'OUT_OF_FUEL PREEMPT',
      chartOobMarker: 'PROT_NONE OOB TRAP',
      traceTableTitle: 'Execution Checkpoint Trace',
      colStep: 'Step',
      colInst: 'Instructions',
      colFuel: 'Burned',
      colRemaining: 'Remaining',
      colEvent: 'Event',
    },
    wit: {
      policyTitle: 'Deny-by-Default WIT Capability Matrix',
      policySub: 'Zero ambient authority. Critical host surfaces (FS, raw TCP, exec-syscall, cross-tenant IPC) are masked out by hardware policy.',
      tenantSelect: 'Subject Tenant',
      presetMinimal: 'Pure Compute (0)',
      presetStandard: 'Standard Edge (6)',
      presetHostileProbe: 'Hostile Probe',
      scoreLabel: 'Isolation Score',
      gradeLabel: 'Grade',
      grantedLabel: 'Granted',
      hardBlockedLabel: 'Blocked',
      bitmapTitle: '10-Bit Least-Privilege Capability Bitmap',
      bitmapSafeMask: 'Safe Mask 0x03F',
      bitmapBlockedMask: 'Blocked Mask 0x3C0',
      bitmapInvariant: 'ZERO CRITICAL LEAKAGE',
      egressTitle: 'Pinned TLS 1.3 Egress Allowlist',
      colInterface: 'WIT Interface',
      colCategory: 'Domain',
      colRisk: 'Risk',
      colAction: 'Manifest Toggle',
      colVerdict: 'Linker Verdict',
      colConstraint: 'Enforced Scope',
      btnGrant: 'Grant',
      btnRevoke: 'Revoke',
      btnProbeBlocked: 'Probe Escape',
      btnClearProbe: 'Clear Probe',
      auditTitle: 'Canonical ABI Call Audit',
      auditEmpty: 'No capability calls audited yet.',
    },
    coldstart: {
      benchTitle: 'CoW Cold-Start & 16 GiB Packing Benchmark',
      benchSub: 'Deterministic latency and memory-density comparison across WASI 0.2 CoW Snapshot, V8 Isolate, Firecracker MicroVM, and OCI Container.',
      tenantsSlider: 'Concurrent Tenants',
      moduleSizeSlider: 'Wasm Binary Size (KiB)',
      snapshotToggle: 'CoW Memory Snapshot',
      snapshotOn: 'ENABLED (CoW)',
      snapshotOff: 'DISABLED (Cold AOT)',
      speedupFirecracker: 'VS FIRECRACKER',
      speedupContainer: 'VS OCI CONTAINER',
      ramSaved: 'RAM SAVED VS OCI',
      sub450BadgePass: 'TARGET MET < 0.45ms',
      sub450BadgeWarn: 'COLD AOT MODE',
      chartTitle: 'Cold-Start P50 / P99 Latency (Log Scale, ms)',
      chartSub: 'Lower is faster. Sub-millisecond WASI 0.2 CoW edge isolation.',
      colRuntime: 'Runtime',
      colBoundary: 'Isolation Boundary',
      colP50: 'P50 (ms)',
      colP99: 'P99 (ms)',
      colMem: 'RAM / Tenant',
      colDensity: 'Max / 16 GiB',
      colFleetMs: 'Fleet Launch (ms)',
      exportTitle: 'WIT IDL, Wasmtime TOML, JSON Policy & A4 Audit',
      exportSub: 'Deterministic deployment manifests synchronized with live chamber fuel, linear pages, and WIT bitmap grants.',
      namespaceLabel: 'WIT Namespace',
      shaLabel: 'Config SHA-256 Digest',
      tabWit: 'world.wit',
      tabToml: 'wasmtime.toml',
      tabJson: 'policy.json',
      copyBtn: 'Copy',
      copiedBtn: 'Copied',
      downloadBtn: 'Download',
      printAuditBtn: 'A4 Audit PDF',
    },
    statusLabels: {
      Completed: 'ISOLATED',
      PreemptedOutOfFuel: 'FUEL PREEMPT',
      TrappedGuardPageOob: 'OOB TRAPPED',
      TrappedCapabilityDenied: 'WIT DENIED',
    },
    verdictLabels: {
      GrantedScoped: 'GRANTED',
      DeniedByDefault: 'DENIED',
      HardBlockedByPolicy: 'HARD BLOCKED',
      HardBlockedViolation: 'BLOCKED PROBE',
      DeniedUnknownInterface: 'UNKNOWN DENIED',
    },
    footerNote: 'AegisWasm — WASI 0.2 Multi-Tenant Edge Sandbox · .NET 10 Parity Engine · 0 B Cross-Tenant Leakage',
    shortcuts: {
      triggerLabel: 'KEYS ?',
      title: 'STUDIO SHORTCUTS',
      closeLabel: 'ESC',
      tabsDesc: 'Switch workbench labs (1-4)',
      spaceDesc: 'Pause / Resume 3D motion',
      resetDesc: 'Reset 3D corridor camera',
      langDesc: 'Switch EN / VI locale',
      helpDesc: 'Toggle shortcut legend',
    },
  },
  vi: {
    brandTitle: 'AEGISWASM',
    brandSubtitle: 'Hành Lang Cách Ly Micro-VM Đa Khách Hàng WASI 0.2',
    wasiBadge: 'WASI 0.2.0',
    runtimeModeBadge: 'BẢN SAO XÁC ĐỊNH',
    tabs: {
      vault: { num: '01', label: 'Hành Lang 3D' },
      fuel: { num: '02', label: 'Nhiên Liệu & RAM' },
      wit: { num: '03', label: 'Ma Trận WIT' },
      coldstart: { num: '04', label: 'Khởi Động & Xuất' },
    },
    masthead: {
      isolates: '8/8 BUỒNG',
      zeroLeak: '0 B RÒ RỈ',
      coldStart: 'CoW',
    },
    stage: {
      cameraLabels: {
        corridor: 'Hành Lang',
        macro: 'Cận Buồng',
        bus: 'Trục WIT',
        topdown: 'Từ Trên',
      },
      lightingLabels: {
        obsidian: 'Lab Tối',
        cleanroom: 'Phòng Sạch',
        thermal: 'Nhiệt Ánh',
      },
      cutawayOn: 'Mặt Cắt BẬT',
      cutawayOff: 'Mặt Cắt',
      orbitPause: 'Dừng',
      orbitResume: 'Chạy',
      zoomIn: '+',
      zoomOut: '-',
      zoomReset: 'Đặt Lại',
      zoomHint: 'Kéo 360° · Chuột phải Di chuyển · Ctrl+Cuộn Phóng',
      tourIdle: 'Tour 3D',
      tourActivePrefix: 'Tour',
      tourAriaLabel: 'Tham quan 3D có hướng dẫn và âm thanh mô phỏng',
      tourBannerPrefix: 'TOUR',
      soundOn: 'Âm Thanh: BẬT',
      soundOff: 'Âm Thanh: TẮT',
      soundAriaLabel: 'Bật hoặc tắt âm thanh mô phỏng hypervisor Wasm',
      scenarioHealthy: 'Đội Ổn Định',
      scenarioRogue: 'Vòng Lặp Vô Hạn',
      scenarioOob: 'Thử Vượt Biên OOB',
      hudReady: 'CÁCH LY WASI 0.2 HOẠT ĐỘNG',
      livingOps: {
        barLabel: 'VẬN HÀNH',
        ariaLabel: 'Bảng Điều Khiển Kịch Bản Hypervisor',
        autoOn: 'Tự Động: BẬT',
        autoOff: 'Tự Động: TẮT',
        phases: {
          'cold-start': 'Khởi Động 0.4ms',
          'rogue-intercept': 'Bắt Gọn Payload Độc',
          'fuel-throttle': 'Cắt Nhiên Liệu CPU',
          'zero-escape': 'Cách Ly Tuyệt Đối',
        },
        readouts: {
          'cold-start': '0.4ms CoW · DRONE TUẦN TRA SẴN SÀNG',
          'rogue-intercept': 'KHÓA LỒNG TỪ T08 · 0 B THOÁT',
          'fuel-throttle': 'GIỮ BẪY T08 · CẮT GAS T07 0%',
          'zero-escape': 'CÁCH LY TUYỆT ĐỐI · ĐÃ QUÉT WASI',
        },
      },
    },
    inspector: {
      title: 'Thông Số Buồng',
      leftBank: 'Dãy Trái (T01-T04)',
      rightBank: 'Dãy Phải (T05-T08)',
      btnGrow: '+2 Trang',
      btnRogue: 'Vòng Lặp',
      btnOob: 'Bẫy OOB',
      btnReset: 'Khôi Phục',
      linearMem: 'Bộ Nhớ 64 KiB',
      fuelBudget: 'Nhiên Liệu',
      guardFence: 'Rào PROT_NONE',
      guardArmed: 'SẴN SÀNG · 0 B',
      guardTrapped: 'ĐÃ BẪY · 0 B',
      witBitmap: 'Mặt Nạ Quyền',
      execLatency: 'Thời Gian',
      jumpWorkbench: 'Bàn Kỹ Thuật',
      bankTitle: 'Khung 2x4 Buồng Cách Ly',
    },
    workbench: {
      eyebrow: 'WASI PREVIEW 2 · ĐỐI SOÁT .NET 10',
      title: 'Bàn Kiểm Chứng & Chẩn Đoán Hypervisor',
      sub: 'Kiểm tra trang bộ nhớ 64 KiB, ngắt hết nhiên liệu xác định, mặt nạ bit quyền WIT 10-bit và đo mật độ khởi động lạnh CoW.',
      panelFuel: 'Nhiên Liệu & Bộ Nhớ',
      panelWit: 'Ma Trận Quyền WIT',
      panelColdStart: 'Đo Khởi Động Lạnh',
      panelExport: 'Xuất WIT / A4 PDF',
      loading: 'ĐANG TẢI BÀN KỸ THUẬT...',
    },
    fuel: {
      controlsTitle: 'Điều Khiển Nhiên Liệu & Bộ Nhớ Tuyến Tính',
      tenantLabel: 'Buồng Mục Tiêu',
      workloadLabel: 'Hồ Sơ Tải Wasm',
      fuelLimitLabel: 'Trần Nhiên Liệu (lệnh)',
      epochQuantumLabel: 'Chu Kỳ Ngắt Epoch (us)',
      initialPagesLabel: 'Trang Khởi Tạo (64 KiB)',
      maxPagesLabel: 'Trần Trang Tối Đa',
      growDeltaLabel: 'Mô Phỏng memory.grow',
      probeOffsetLabel: 'Địa Chỉ Thăm Dò (byte)',
      probeSafeBtn: 'Heap Hợp Lệ',
      probeGuardBtn: 'Chạm PROT_NONE',
      probeVirtualBtn: 'Vượt 4 GiB',
      growResultTitle: 'Kiểm Chứng memory.grow()',
      trapCodeLabel: 'Mã Bẫy',
      instructionsLabel: 'Số Lệnh',
      fuelUsedLabel: 'Đã Dùng',
      guardStatus: 'Phán Quyết',
      memoryMapTitle: 'Bản Đồ Trang 64 KiB & Rào PROT_NONE',
      memoryMapSub: 'Mỗi ô tương ứng 65.536 byte. Ô sọc đỏ cuối cùng bẫy cứng mọi truy cập vượt biên OOB với 0 byte rò rỉ.',
      guardZoneTag: 'RÀO PROT_NONE 64 KiB',
      chartTitle: 'Đường Cong Tiêu Hao Nhiên Liệu',
      chartSub: 'Hạch toán gas xác định ở từng khối Cranelift với ngưỡng ngắt cứng.',
      chartXAxis: 'Bước Thực Thi',
      chartYAxis: 'Nhiên Liệu Tích Lũy',
      chartFuelCeiling: 'Trần Gas',
      chartPreemptMarker: 'NGẮT HẾT GAS',
      chartOobMarker: 'BẪY OOB PROT_NONE',
      traceTableTitle: 'Nhật Ký Điểm Kiểm Soát',
      colStep: 'Bước',
      colInst: 'Số Lệnh',
      colFuel: 'Đã Dùng',
      colRemaining: 'Còn Lại',
      colEvent: 'Sự Kiện',
    },
    wit: {
      policyTitle: 'Ma Trận Quyền WIT Mặc Định Từ Chối',
      policySub: 'Không quyền mặc định. Bề mặt máy chủ (tệp, TCP thô, syscall, IPC chéo) bị mặt nạ phần cứng chặn tuyệt đối.',
      tenantSelect: 'Tenant Áp Dụng',
      presetMinimal: 'Thuần Tính (0)',
      presetStandard: 'Biên Chuẩn (6)',
      presetHostileProbe: 'Thử Xâm Nhập',
      scoreLabel: 'Điểm Cách Ly',
      gradeLabel: 'Hạng',
      grantedLabel: 'Đã Cấp',
      hardBlockedLabel: 'Chặn Cứng',
      bitmapTitle: 'Mặt Nạ Bit Quyền Tối Thiểu 10-Bit',
      bitmapSafeMask: 'Mặt Nạ An Toàn 0x03F',
      bitmapBlockedMask: 'Mặt Nạ Chặn 0x3C0',
      bitmapInvariant: '0 BIT NGUY HIỂM LỌT QUA',
      egressTitle: 'Danh Sách Đích TLS 1.3 Cho Phép',
      colInterface: 'Giao Diện WIT',
      colCategory: 'Nhóm',
      colRisk: 'Mức Rủi Ro',
      colAction: 'Yêu Cầu Manifest',
      colVerdict: 'Phán Quyết',
      colConstraint: 'Phạm Vi Sandbox',
      btnGrant: 'Cấp',
      btnRevoke: 'Thu Hồi',
      btnProbeBlocked: 'Thử Vượt',
      btnClearProbe: 'Gỡ Thử',
      auditTitle: 'Kiểm Toán Gọi ABI Chuẩn WIT',
      auditEmpty: 'Chưa có cuộc gọi nào.',
    },
    coldstart: {
      benchTitle: 'Đo Khởi Động Lạnh CoW & Mật Độ 16 GiB',
      benchSub: 'So sánh độ trễ và mật độ RAM giữa WASI 0.2 CoW Snapshot, V8 Isolate, Firecracker MicroVM và OCI Container.',
      tenantsSlider: 'Số Tenant Đồng Thời',
      moduleSizeSlider: 'Cỡ Nhị Phân Wasm (KiB)',
      snapshotToggle: 'Ảnh Chụp Bộ Nhớ CoW',
      snapshotOn: 'BẬT (CoW)',
      snapshotOff: 'TẮT (AOT Lạnh)',
      speedupFirecracker: 'SO VỚI FIRECRACKER',
      speedupContainer: 'SO VỚI CONTAINER',
      ramSaved: 'RAM TIẾT KIỆM',
      sub450BadgePass: 'ĐẠT < 0.45ms',
      sub450BadgeWarn: 'CHẾ ĐỘ AOT LẠNH',
      chartTitle: 'So Sánh Độ Trễ P50 / P99 (Thang Log, ms)',
      chartSub: 'Thấp hơn là nhanh hơn. WASI 0.2 CoW đạt ngưỡng dưới nửa mili-giây.',
      colRuntime: 'Môi Trường',
      colBoundary: 'Ranh Giới Cách Ly',
      colP50: 'P50 (ms)',
      colP99: 'P99 (ms)',
      colMem: 'RAM / Tenant',
      colDensity: 'Tối Đa / 16 GiB',
      colFleetMs: 'Khởi Động Đội (ms)',
      exportTitle: 'Xuất WIT IDL, Wasmtime TOML, JSON & Báo Cáo A4',
      exportSub: 'Cấu hình triển khai xác định đồng bộ với hạn mức nhiên liệu, bộ nhớ và mặt nạ quyền WIT.',
      namespaceLabel: 'Không Gian Tên WIT',
      shaLabel: 'Mã Băm SHA-256',
      tabWit: 'world.wit',
      tabToml: 'wasmtime.toml',
      tabJson: 'policy.json',
      copyBtn: 'Sao Chép',
      copiedBtn: 'Đã Chép',
      downloadBtn: 'Tải Về',
      printAuditBtn: 'Báo Cáo A4 PDF',
    },
    statusLabels: {
      Completed: 'CÁCH LY',
      PreemptedOutOfFuel: 'NGẮT GAS',
      TrappedGuardPageOob: 'BẪY OOB',
      TrappedCapabilityDenied: 'TỪ CHỐI WIT',
    },
    verdictLabels: {
      GrantedScoped: 'ĐÃ CẤP',
      DeniedByDefault: 'TỪ CHỐI',
      HardBlockedByPolicy: 'CHẶN CỨNG',
      HardBlockedViolation: 'CHẶN XÂM NHẬP',
      DeniedUnknownInterface: 'CHẶN LẠ',
    },
    footerNote: 'AegisWasm — Sandbox Biên Đa Khách Hàng WASI 0.2 · Đối Soát .NET 10 · 0 B Rò Rỉ Chéo',
    shortcuts: {
      triggerLabel: 'PHÍM ?',
      title: 'PHÍM TẮT STUDIO',
      closeLabel: 'ESC',
      tabsDesc: 'Đổi phân hệ kiểm chứng (1-4)',
      spaceDesc: 'Dừng / Chạy chuyển động 3D',
      resetDesc: 'Đặt lại góc nhìn hành lang 3D',
      langDesc: 'Đổi ngôn ngữ EN / VI',
      helpDesc: 'Bật / Tắt bảng phím tắt',
    },
  },
};

export type PrimaryCameraPreset = Extract<CameraPreset, 'corridor' | 'macro' | 'bus' | 'topdown'>;
