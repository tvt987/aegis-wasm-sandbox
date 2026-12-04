import type { Locale, TabId } from '../engine/types';

export interface Translations {
  brandTitle: string;
  brandSubtitle: string;
  wasiBadge: string;
  porcelainTag: string;
  tabs: Record<TabId, { num: string; label: string }>;
  kpi: {
    activeVaults: string;
    pageUnit: string;
    coldStartTarget: string;
    guardBoundary: string;
    zeroLeak: string;
  };
  vault: {
    viewportTitle: string;
    viewportCaption: string;
    cameraVault: string;
    cameraTenant: string;
    cameraTopDown: string;
    orbitPause: string;
    orbitResume: string;
    scenarioLabel: string;
    scenarioNormal: string;
    scenarioRogue: string;
    scenarioOob: string;
    rosterTitle: string;
    rosterHint: string;
    inspectorTitle: string;
    fuelRemaining: string;
    linearMemory: string;
    guardStatus: string;
    guardArmed: string;
    guardFlared: string;
    execLatency: string;
    witImports: string;
    fallbackTitle: string;
    fallbackSub: string;
    hostBusLabel: string;
    legendIsolated: string;
    legendPreempted: string;
    legendOobFlared: string;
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
    statusLabel: string;
    trapCodeLabel: string;
    instructionsLabel: string;
    fuelUsedLabel: string;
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
    copyBtn: string;
    copiedBtn: string;
    downloadBtn: string;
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
    brandSubtitle: 'WASI 0.2 Multi-Tenant Edge Sandbox & 3D Memory-Isolation Vault',
    wasiBadge: 'WASI 0.2.0 COMPONENT MODEL',
    porcelainTag: 'DENY-BY-DEFAULT · 64 KiB GUARD',
    tabs: {
      vault: { num: '01', label: '3D Isolation Vault' },
      fuel: { num: '02', label: 'Fuel & Linear Memory' },
      wit: { num: '03', label: 'WIT Capability Matrix' },
      coldstart: { num: '04', label: 'Cold-Start & Export' },
    },
    kpi: {
      activeVaults: 'ISOLATED TENANT VAULTS',
      pageUnit: 'LINEAR PAGE / GUARD',
      coldStartTarget: 'WASI 0.2 COW COLD-START',
      guardBoundary: 'STATIC GUARD RESERVATION',
      zeroLeak: 'CROSS-TENANT LEAKAGE',
    },
    vault: {
      viewportTitle: 'Multi-Tenant 3D Memory-Isolation Vault',
      viewportCaption: '8 translucent glass tenant vaults orbiting Host Runtime Bus with live cobalt fuel rings and PROT_NONE crimson guard barriers.',
      cameraVault: 'VAULT',
      cameraTenant: 'TENANT',
      cameraTopDown: 'TOP-DOWN',
      orbitPause: 'Pause Orbit',
      orbitResume: 'Resume Orbit',
      scenarioLabel: 'Fault Injection Scenario',
      scenarioNormal: 'Healthy Fleet',
      scenarioRogue: 'Inject Rogue Infinite Loop',
      scenarioOob: 'Trigger OOB Guard-Page Escape',
      rosterTitle: 'Orbital Tenant Vault Roster (8 Isolates)',
      rosterHint: 'Select any tenant vault to inspect linear memory pages and lock TENANT camera focus.',
      inspectorTitle: 'Selected Vault Telemetry',
      fuelRemaining: 'Fuel Remaining',
      linearMemory: 'Linear Memory',
      guardStatus: 'PROT_NONE Guard',
      guardArmed: 'ARMED (0 B LEAKED)',
      guardFlared: 'FLARED — OOB TRAPPED',
      execLatency: 'Execution Time',
      witImports: 'Granted WIT Imports',
      fallbackTitle: '2D Architectural Vault Projection (WebGL Unavailable)',
      fallbackSub: 'Synchronized with exact 8-tenant isolation telemetry, fuel rings, and PROT_NONE guard state.',
      hostBusLabel: 'HOST RUNTIME BUS',
      legendIsolated: 'Isolated (Cobalt Fuel)',
      legendPreempted: 'Fuel Preempted (Amber)',
      legendOobFlared: 'OOB Guard Flared (Crimson)',
    },
    fuel: {
      controlsTitle: 'Deterministic Fuel-Metering & Linear Memory Controls',
      tenantLabel: 'Target Tenant Vault',
      workloadLabel: 'Wasm Component Workload',
      fuelLimitLabel: 'Fuel Gas Ceiling (instructions)',
      epochQuantumLabel: 'Epoch Interruption Tick (us)',
      initialPagesLabel: 'Initial Linear Pages (64 KiB)',
      maxPagesLabel: 'Max Memory Ceiling (pages)',
      growDeltaLabel: 'Simulate memory.grow(delta)',
      probeOffsetLabel: 'Memory Probe Address (bytes)',
      probeSafeBtn: 'In-Bounds Heap',
      probeGuardBtn: 'Strike PROT_NONE Guard',
      probeVirtualBtn: 'Exceed 4 GiB Fence',
      growResultTitle: 'WebAssembly memory.grow() Verification',
      statusLabel: 'Execution Verdict',
      trapCodeLabel: 'Deterministic Trap Code',
      instructionsLabel: 'Instructions Executed',
      fuelUsedLabel: 'Fuel Consumed / Budget',
      memoryMapTitle: '64 KiB Linear Memory Page Layout & Hardware Guard Zone',
      memoryMapSub: 'Each cell equals one 64 KiB Wasm page. Final hatched crimson cell enforces unmapped PROT_NONE OOB trapping.',
      guardZoneTag: 'PROT_NONE 64 KiB GUARD',
      chartTitle: 'Fuel Burn vs Instruction Steps Curve',
      chartSub: 'Deterministic Cranelift basic-block gas accounting with hard preemption threshold.',
      chartXAxis: 'Execution Steps (Basic-Block Checkpoints)',
      chartYAxis: 'Cumulative Fuel Consumed',
      chartFuelCeiling: 'Fuel Limit Ceiling',
      chartPreemptMarker: 'OUT_OF_FUEL PREEMPT',
      chartOobMarker: 'PROT_NONE OOB TRAP',
      traceTableTitle: 'Execution Checkpoint Trace',
      colStep: 'Step',
      colInst: 'Instructions',
      colFuel: 'Fuel Burned',
      colRemaining: 'Remaining',
      colEvent: 'Runtime Event',
    },
    wit: {
      policyTitle: 'WASI 0.2 Component Model — Deny-by-Default Capability Matrix',
      policySub: 'Zero ambient authority. Unrequested interfaces remain unlinked; host filesystem, raw TCP sockets, syscalls, and cross-tenant IPC are hard-blocked.',
      tenantSelect: 'Policy Subject Tenant',
      presetMinimal: 'Pure Compute (0 Imports)',
      presetStandard: 'Standard Edge Plugin',
      presetHostileProbe: 'Simulate Hostile Manifest Probe',
      scoreLabel: 'Isolation Score',
      gradeLabel: 'Surface Grade',
      grantedLabel: 'Scoped Grants',
      hardBlockedLabel: 'Hard-Blocked Surfaces',
      egressTitle: 'Pinned TLS 1.3 Egress Allowlist (RFC1918 & Loopback Blocked)',
      colInterface: 'WIT Interface Identifier',
      colCategory: 'Domain',
      colRisk: 'Risk',
      colAction: 'Tenant Manifest Request',
      colVerdict: 'Linker Verdict',
      colConstraint: 'Enforced Sandbox Scope',
      btnGrant: 'Grant Import',
      btnRevoke: 'Revoke',
      btnProbeBlocked: 'Probe Escape',
      btnClearProbe: 'Clear Probe',
      auditTitle: 'Runtime WIT Canonical ABI Call Audit',
      auditEmpty: 'No capability calls audited yet.',
    },
    coldstart: {
      benchTitle: 'Cold-Start Snapshot Latency & Edge Density Benchmark',
      benchSub: 'Deterministic latency comparison across WASI 0.2 CoW Snapshot (< 0.45ms), V8 Isolate, Firecracker MicroVM (~12ms), and OCI Container (~180ms).',
      tenantsSlider: 'Concurrent Tenant Fleet',
      moduleSizeSlider: 'Wasm Component Binary Size (KiB)',
      snapshotToggle: 'Copy-on-Write Memory Snapshot',
      snapshotOn: 'ENABLED (CoW Pre-Init)',
      snapshotOff: 'DISABLED (Cold AOT)',
      speedupFirecracker: 'SPEEDUP VS FIRECRACKER',
      speedupContainer: 'SPEEDUP VS CONTAINER',
      ramSaved: 'RAM SAVED VS CONTAINER',
      sub450BadgePass: 'TARGET MET: WASI 0.2 < 0.45ms',
      sub450BadgeWarn: 'COLD AOT MODE (> 0.45ms)',
      chartTitle: 'Cold-Start P50 / P99 Latency Comparison (Log Scale, ms)',
      chartSub: 'Lower is faster. WASI 0.2 CoW snapshot boots in sub-millisecond edge budgets.',
      colRuntime: 'Isolation Runtime',
      colBoundary: 'Security Boundary',
      colP50: 'P50 (ms)',
      colP99: 'P99 (ms)',
      colMem: 'RAM / Tenant',
      colDensity: 'Max / 16 GiB Node',
      colFleetMs: 'Fleet Launch (ms)',
      exportTitle: 'WIT 0.2.0 Contract & Wasmtime Production TOML Exporter',
      exportSub: 'Deterministic configuration artifacts synchronized with your current tenant fuel, linear memory, and WIT capability grants.',
      namespaceLabel: 'WIT Package Namespace',
      shaLabel: 'Config SHA-256 Digest',
      tabWit: 'world.wit (WASI 0.2)',
      tabToml: 'wasmtime-sandbox.toml',
      copyBtn: 'Copy Source',
      copiedBtn: 'Copied',
      downloadBtn: 'Download File',
    },
    statusLabels: {
      Completed: 'COMPLETED',
      PreemptedOutOfFuel: 'FUEL PREEMPTED',
      TrappedGuardPageOob: 'OOB GUARD TRAPPED',
      TrappedCapabilityDenied: 'WIT CAP DENIED',
    },
    verdictLabels: {
      GrantedScoped: 'GRANTED SCOPED',
      DeniedByDefault: 'DENIED DEFAULT',
      HardBlockedByPolicy: 'HARD BLOCKED',
      HardBlockedViolation: 'BLOCKED VIOLATION',
      DeniedUnknownInterface: 'UNKNOWN DENIED',
    },
    footerNote: 'AegisWasm v3.0 — .NET 10 Minimal API + WASI 0.2 Deterministic Twin · Zero-Trust Edge Isolation',
    shortcuts: {
      triggerLabel: 'KEYS ?',
      title: 'STUDIO KEYBOARD SHORTCUTS',
      closeLabel: 'ESC',
      tabsDesc: 'Switch sandbox modules (01-04)',
      spaceDesc: 'Play / Pause 3D vault orbit',
      resetDesc: 'Smooth reset 3D vault camera',
      langDesc: 'Toggle EN / VI language',
      helpDesc: 'Toggle shortcut legend',
    },
  },
  vi: {
    brandTitle: 'AEGISWASM',
    brandSubtitle: 'Sandbox WASI 0.2 Đa Khách Hàng & Kho Cách Ly Bộ Nhớ 3D',
    wasiBadge: 'MÔ HÌNH THÀNH PHẦN WASI 0.2.0',
    porcelainTag: 'MẶC ĐỊNH TỪ CHỐI · TRANG BẢO VỆ 64 KiB',
    tabs: {
      vault: { num: '01', label: 'Kho Cách Ly 3D' },
      fuel: { num: '02', label: 'Nhiên Liệu & Bộ Nhớ' },
      wit: { num: '03', label: 'Ma Trận Quyền WIT' },
      coldstart: { num: '04', label: 'Khởi Động & Xuất Cấu Hình' },
    },
    kpi: {
      activeVaults: 'KHO TENANT ĐANG CÁCH LY',
      pageUnit: 'TRANG TUYẾN TÍNH / GUARD',
      coldStartTarget: 'KHỞI ĐỘNG LẠNH WASI 0.2',
      guardBoundary: 'VÙNG ĐỆM ẢO TĨNH',
      zeroLeak: 'RÒ RỈ CHÉO TENANT',
    },
    vault: {
      viewportTitle: 'Kho Cách Ly Bộ Nhớ 3D Đa Khách Hàng',
      viewportCaption: '8 kho thủy tinh mờ của tenant quay quanh Trục Runtime Máy Chủ với vòng nhiên liệu xanh coban và lá chắn bảo vệ đỏ thẫm PROT_NONE.',
      cameraVault: 'TOÀN CẢNH',
      cameraTenant: 'CẬN TENANT',
      cameraTopDown: 'TỪ TRÊN',
      orbitPause: 'Dừng Xoay',
      orbitResume: 'Tiếp Tục Xoay',
      scenarioLabel: 'Kịch Bản Tiêm Lỗi & Tấn Công',
      scenarioNormal: 'Đội Hình Ổn Định',
      scenarioRogue: 'Tiêm Vòng Lặp Vô Hạn',
      scenarioOob: 'Kích Hoạt Vượt Biên OOB',
      rosterTitle: 'Danh Sách 8 Kho Tenant Quỹ Đạo',
      rosterHint: 'Chọn bất kỳ kho tenant nào để kiểm tra trang bộ nhớ 64 KiB và khóa góc nhìn CẬN TENANT.',
      inspectorTitle: 'Thông Số Kho Đang Chọn',
      fuelRemaining: 'Nhiên Liệu Còn Lại',
      linearMemory: 'Bộ Nhớ Tuyến Tính',
      guardStatus: 'Lá Chắn PROT_NONE',
      guardArmed: 'SẴN SÀNG (0 B RÒ RỈ)',
      guardFlared: 'KÍCH HOẠT — CHẶN OOB',
      execLatency: 'Thời Gian Thực Thi',
      witImports: 'Quyền WIT Được Cấp',
      fallbackTitle: 'Sơ Đồ Kho Cách Ly 2D (WebGL Không Khả Dụng)',
      fallbackSub: 'Đồng bộ trực tiếp với thông số 8 kho tenant, vòng nhiên liệu và trạng thái lá chắn PROT_NONE.',
      hostBusLabel: 'TRỤC RUNTIME MÁY CHỦ',
      legendIsolated: 'Cách Ly An Toàn (Xanh Coban)',
      legendPreempted: 'Ngắt Hết Nhiên Liệu (Vàng Hổ Phách)',
      legendOobFlared: 'Chặn Vượt Biên OOB (Đỏ Thẫm)',
    },
    fuel: {
      controlsTitle: 'Điều Khiển Đo Nhiên Liệu & Bộ Nhớ Tuyến Tính',
      tenantLabel: 'Kho Tenant Mục Tiêu',
      workloadLabel: 'Tải Ứng Dụng Wasm Component',
      fuelLimitLabel: 'Trần Nhiên Liệu Gas (lệnh)',
      epochQuantumLabel: 'Chu Kỳ Ngắt Epoch (us)',
      initialPagesLabel: 'Số Trang Khởi Tạo (64 KiB)',
      maxPagesLabel: 'Trần Bộ Nhớ Tối Đa (trang)',
      growDeltaLabel: 'Mô Phỏng memory.grow(delta)',
      probeOffsetLabel: 'Địa Chỉ Thăm Dò Bộ Nhớ (byte)',
      probeSafeBtn: 'Vùng Heap Hợp Lệ',
      probeGuardBtn: 'Chạm Trang PROT_NONE',
      probeVirtualBtn: 'Vượt Rào 4 GiB',
      growResultTitle: 'Kiểm Chứng Lệnh WebAssembly memory.grow()',
      statusLabel: 'Kết Quả Thực Thi',
      trapCodeLabel: 'Mã Bẫy Xác Định (Trap)',
      instructionsLabel: 'Số Lệnh Đã Thực Thi',
      fuelUsedLabel: 'Nhiên Liệu Đã Dùng / Trần',
      memoryMapTitle: 'Bản Đồ Trang Bộ Nhớ Tuyến Tính 64 KiB & Vùng Bảo Vệ Phần Cứng',
      memoryMapSub: 'Mỗi ô là một trang Wasm 64 KiB. Ô sọc đỏ cuối cùng là trang PROT_NONE không ánh xạ nhằm bẫy mọi truy cập vượt biên OOB.',
      guardZoneTag: 'TRANG BẢO VỆ PROT_NONE 64 KiB',
      chartTitle: 'Đường Cong Tiêu Hao Nhiên Liệu Theo Bước Lệnh',
      chartSub: 'Hạch toán gas xác định ở từng khối cơ bản Cranelift kèm ngưỡng ngắt ưu tiên cứng.',
      chartXAxis: 'Các Bước Thực Thi (Điểm Kiểm Soát)',
      chartYAxis: 'Tổng Nhiên Liệu Tiêu Hao',
      chartFuelCeiling: 'Ngưỡng Trần Nhiên Liệu',
      chartPreemptMarker: 'NGẮT HẾT NHIÊN LIỆU',
      chartOobMarker: 'BẪY OOB PROT_NONE',
      traceTableTitle: 'Nhật Ký Điểm Kiểm Soát Thực Thi',
      colStep: 'Bước',
      colInst: 'Số Lệnh',
      colFuel: 'Đã Dùng',
      colRemaining: 'Còn Lại',
      colEvent: 'Sự Kiện Runtime',
    },
    wit: {
      policyTitle: 'Mô Hình Thành Phần WASI 0.2 — Ma Trận Quyền Mặc Định Từ Chối',
      policySub: 'Không có quyền mặc định. Giao diện không yêu cầu sẽ không được liên kết; tệp máy chủ, socket TCP thô, syscall và IPC chéo bị chặn cứng.',
      tenantSelect: 'Tenant Áp Dụng Chính Sách',
      presetMinimal: 'Thuần Tính Toán (0 Quyền)',
      presetStandard: 'Plugin Biên Chuẩn',
      presetHostileProbe: 'Mô Phỏng Manifest Xâm Nhập',
      scoreLabel: 'Điểm Cách Ly',
      gradeLabel: 'Hạng Bề Mặt',
      grantedLabel: 'Quyền Đã Cấp',
      hardBlockedLabel: 'Bề Mặt Chặn Cứng',
      egressTitle: 'Danh Sách Đích TLS 1.3 Cho Phép (Chặn RFC1918 & Loopback)',
      colInterface: 'Định Danh Giao Diện WIT',
      colCategory: 'Nhóm',
      colRisk: 'Rủi Ro',
      colAction: 'Yêu Cầu Manifest',
      colVerdict: 'Phán Quyết Linker',
      colConstraint: 'Ràng Buộc Phạm Vi Sandbox',
      btnGrant: 'Cấp Quyền',
      btnRevoke: 'Thu Hồi',
      btnProbeBlocked: 'Thử Xâm Nhập',
      btnClearProbe: 'Gỡ Thử',
      auditTitle: 'Nhật Ký Kiểm Toán Gọi ABI Chuẩn WIT',
      auditEmpty: 'Chưa có cuộc gọi quyền nào được kiểm toán.',
    },
    coldstart: {
      benchTitle: 'Đo Hiệu Năng Khởi Động Lạnh Snapshot & Mật Độ Nút Biên',
      benchSub: 'So sánh độ trễ xác định giữa WASI 0.2 CoW Snapshot (< 0.45ms), V8 Isolate, Firecracker MicroVM (~12ms) và OCI Container (~180ms).',
      tenantsSlider: 'Số Lượng Tenant Đồng Thời',
      moduleSizeSlider: 'Kích Thước Nhị Phân Wasm (KiB)',
      snapshotToggle: 'Ảnh Chụp Bộ Nhớ Copy-on-Write',
      snapshotOn: 'BẬT (CoW Khởi Tạo Sẵn)',
      snapshotOff: 'TẮT (Khởi Động AOT Lạnh)',
      speedupFirecracker: 'NHANH HƠN FIRECRACKER',
      speedupContainer: 'NHANH HƠN CONTAINER',
      ramSaved: 'TIẾT KIỆM RAM SO VỚI CONTAINER',
      sub450BadgePass: 'ĐẠT MỤC TIÊU: WASI 0.2 < 0.45ms',
      sub450BadgeWarn: 'CHẾ ĐỘ AOT LẠNH (> 0.45ms)',
      chartTitle: 'So Sánh Độ Trễ Khởi Động Lạnh P50 / P99 (Thang Log, ms)',
      chartSub: 'Thấp hơn là nhanh hơn. WASI 0.2 CoW đạt ngưỡng dưới nửa mili-giây tại biên.',
      colRuntime: 'Môi Trường Cách Ly',
      colBoundary: 'Ranh Giới Bảo Mật',
      colP50: 'P50 (ms)',
      colP99: 'P99 (ms)',
      colMem: 'RAM / Tenant',
      colDensity: 'Tối Đa / Nút 16 GiB',
      colFleetMs: 'Khởi Động Đội (ms)',
      exportTitle: 'Trình Xuất Hợp Đồng WIT 0.2.0 & Cấu Hình Wasmtime TOML',
      exportSub: 'Tạo cấu hình xác định đồng bộ trực tiếp với hạn mức nhiên liệu, trang bộ nhớ tuyến tính và ma trận quyền WIT hiện tại.',
      namespaceLabel: 'Không Gian Tên Gói WIT',
      shaLabel: 'Mã Băm SHA-256 Cấu Hình',
      tabWit: 'world.wit (WASI 0.2)',
      tabToml: 'wasmtime-sandbox.toml',
      copyBtn: 'Sao Chép Mã',
      copiedBtn: 'Đã Sao Chép',
      downloadBtn: 'Tải Tệp Về',
    },
    statusLabels: {
      Completed: 'HOÀN TẤT',
      PreemptedOutOfFuel: 'NGẮT HẾT NHIÊN LIỆU',
      TrappedGuardPageOob: 'BẪY BẢO VỆ OOB',
      TrappedCapabilityDenied: 'TỪ CHỐI QUYỀN WIT',
    },
    verdictLabels: {
      GrantedScoped: 'CẤP PHẠM VI HẸP',
      DeniedByDefault: 'MẶC ĐỊNH TỪ CHỐI',
      HardBlockedByPolicy: 'CHẶN CỨNG',
      HardBlockedViolation: 'VI PHẠM BỊ CHẶN',
      DeniedUnknownInterface: 'TỪ CHỐI LẠ',
    },
    footerNote: 'AegisWasm v3.0 — .NET 10 Minimal API + Bản Sao Xác Định WASI 0.2 · Cách Ly Biên Zero-Trust',
    shortcuts: {
      triggerLabel: 'PHÍM ?',
      title: 'PHÍM TẮT ĐIỀU KHIỂN STUDIO',
      closeLabel: 'ESC',
      tabsDesc: 'Chuyển đổi 4 phân hệ sandbox',
      spaceDesc: 'Chạy / Tạm dừng quỹ đạo 3D',
      resetDesc: 'Đặt lại góc nhìn 3D mượt',
      langDesc: 'Đổi ngôn ngữ EN / VI',
      helpDesc: 'Bật / Tắt bảng phím tắt',
    },
  },
};
