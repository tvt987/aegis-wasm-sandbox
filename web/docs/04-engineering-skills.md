# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix — AegisWasm v3.0

> **Tài liệu độc lập 04/04** | **Cấp độ minh chứng:** Solution Architect & Senior/Master Systems Engineer
> **Phạm vi đối soát:** Toàn bộ mã nguồn `aegis-wasm-sandbox` (`.NET 10` + `React 19` + `Three.js` + `CI/CD`)

---

## 1. Tổng Quan Ma Trận Năng Lực / Competency Overview

Dự án `aegis-wasm-sandbox` minh chứng thực chiến 6 trụ cột kỹ thuật ở tầm **Solution Architect / Principal Systems Engineer**, kết nối mượt mà từ thiết kế nhân cách ly cấp hệ thống (WASI 0.2, bộ nhớ tuyến tính, mật mã học, kiểm soát tài nguyên) đến kỹ nghệ đồ họa thời gian thực 3D WebGL2 và quy trình bảo đảm chất lượng tự động đầu-cuối.

| Trụ cột năng lực / Domain | Kỹ năng cụ thể áp dụng trong dự án | Minh chứng mã nguồn / Source Artifacts |
| :--- | :--- | :--- |
| **1. Kiến trúc hệ thống & An toàn cách ly** | WASI 0.2 Component Model, Object-Capability Security, 10-bit capability bitmask, ADR documentation, OpenAPI 3.1.0 | `docs/ADR-001*.md`, `docs/ADR-002*.md`, `openapi/openapi.yaml`, `WitCapabilityPolicy.cs` |
| **2. Kỹ thuật Backend .NET 10 & Song sinh xác định** | `.NET 10 Minimal API`, `TreatWarningsAsErrors`, `MidpointRounding.AwayFromZero` parity, pure SHA-256 parity, non-root Docker | `AegisWasm.Api.csproj`, `Program.cs`, `WasmSandboxRuntime.cs`, `sandboxEngine.ts`, `Dockerfile` |
| **3. Toán học, Đồ họa 3D & Custom GLSL** | WebGL2 PBR foundry (`>= 24` procedural DataTextures), 5 custom GLSL shaders, procedural HDR PMREM, articulated 3D kinematics | `glslShaderLibrary.ts`, `proceduralPbrFoundry.ts`, `proceduralPmrem.ts`, `livingHypervisorActors.ts` |
| **4. Kỹ thuật tối ưu hiệu năng 60 FPS** | Adaptive GPU/SwiftShader tiering, `WebGL2 fenceSync`, zero-alloc scratch pools, zero-rAF-setState DOM refs, `InstancedMesh`, chunk deferral | `studioStageRuntime.ts`, `HypervisorStage.tsx`, `vite.config.ts`, `obsidian.css` |
| **5. Bảo mật ứng dụng & UI/UX Architecture** | OWASP Strict CSP (0 `unsafe-eval`, 0 external CDN), zero-XSS JSX Markdown parser, EN/VI i18n parity, A4 print CSS, keyboard UX | `index.html`, `ProjectDocsDrawer.tsx`, `translations.ts`, `wave9Runtime.ts` |
| **6. Kiểm thử tự động & CI/CD Rigor** | Cross-language Golden Vectors (`C# xUnit <-> TS Vitest`), static architectural contract tests, headless Playwright visual QA, GitHub Actions | `tests/golden_vectors.json`, `GoldenVectorsParityTests.cs`, `wave11Contracts.test.ts`, `ci-and-deploy.yml` |

---

## 2. Chi Tiết Từng Nhóm Kỹ Năng / Deep-Dive Skill Breakdown

### A. Kiến Trúc Hệ Thống & Bảo Mật Cách Ly (Systems & Security Architecture)
- **Thiết kế bộ nhớ tuyến tính và rào bảo vệ phần cứng:** Hiểu sâu cơ chế trang `64 KiB` của WebAssembly, ngữ nghĩa sentinel `-1` của `memory.grow`, phân vùng `4 GiB` Cranelift static virtual reservation và bẫy phần cứng `PROT_NONE` ngăn chặn tuyệt đối đọc tràn OOB và tấn công rò rỉ bộ nhớ chéo tenant.
- **Mô hình năng lực không quyền mặc định (Object-Capability Model):** Thiết kế phép lọc bit phần cứng `grantedBitmask = requestedBitmask & 0x03F` và khóa cứng 4 bề mặt nguy hiểm `0x3C0` (`HostFS`, `RawSocket`, `HostSyscall`, `CrossTenantIPC`), kèm biện pháp giảm thiểu kênh kề Spectre (`50 us` jitter trên `monotonic-clock`).
- **Tư duy ghi chép Quyết định Kiến trúc (ADR):** Định chuẩn bài toán, phương án lựa chọn và đánh đổi hiệu năng (~4–7% chi phí đo gas đổi lấy tính công bằng CPU tuyệt đối) trong `ADR-001` và `ADR-002`.
- **Thiết kế hợp đồng cấu hình có thể kiểm chứng:** Sinh đồng bộ `world.wit`, `wasmtime-sandbox.toml`, `policy.json` đi kèm dấu vân tay `SHA-256` chống giả mạo cấu hình khi triển khai biên.

### B. Kỹ Thuật Backend `.NET 10` & Đối Soát Song Ngữ (Dual-Runtime Parity)
- **`.NET 10` hiện đại, không cảnh báo:** Sử dụng Minimal API (`MapGroup("/api/v1")`), immutable C# records, bật `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` và `<AnalysisLevel>latest</AnalysisLevel>`.
- **Độ chính xác toán học xuyên ngôn ngữ (Cross-Language Determinism):** Khắc phục triệt để sai khác giữa `Math.Round` của C# và `Math.round` của JavaScript bằng hàm `roundAwayFromZero()`, đồng thời tự triển khai chuẩn SHA-256 (FIPS 180-4) bằng `Uint32Array` và `DataView` trong TypeScript để khớp từng ký tự hex với `System.Security.Cryptography.SHA256`.
- **Đóng gói sản xuất an toàn:** Multi-stage `Dockerfile` tách biệt giai đoạn `sdk:10.0` (chạy `dotnet test -c Release` ngay trong lúc build image) và runtime `aspnet:10.0` chạy bằng non-root user `aegisuser` kèm `healthcheck` trong `docker-compose.yml`.

### C. Toán Học 3D, Shaders GLSL & Kỹ Thuật Diễn Hoạt (3D Math & Procedural Graphics)
- **Viết Shader GLSL tùy biến:** Xây dựng 5 shader vật lý và hiệu ứng quang học độc lập: khoảng cách lưới lục giác `hexEdge` + hiệu ứng Fresnel + sóng xung kích Gauss (`AirlockGateShockwaveGLSL`), plasma nhiên liệu (`FuelPlasmaGaugeGLSL`), cắt mặt phẳng không gian bằng tích vô hướng và `discard` (`SectionCutawayGLSL`), dòng chảy thể tích (`VolumetricFieldGLSL`), và vòm khí quyển (`CorridorAtmosphereGLSL`).
- **Tổng hợp PBR & HDR IBL bằng toán học thuần túy:** Tạo `>= 24` bản đồ Albedo / Normal / Roughness / Metalness bằng `DataTexture` và 3 bản đồ phản xạ HDR `PMREMGenerator` từ cảnh softbox ảo (`proceduralPmrem.ts`) mà không tốn một byte tài nguyên ảnh tĩnh ngoài nào.
- **Động học robot đa trục và điều phối trạng thái (Deterministic Robotics Kinematics):** Thiết kế hệ trục phân cấp robot (`scannerBaseGroup -> scannerYawPivot -> scannerLowerPivot -> scannerForearmPivot -> scannerHeadGroup` cùng `interceptorGroup` và van chắn `PROT_NONE` 6 hàm) và bộ nội suy mượt `smoothstep` + `dampValue` (`1 - exp(-k * dt)`) trong `hypervisorActivityDirector.ts` giúp 4 pha chuyển tiếp tự nhiên, không phụ thuộc tốc độ khung hình (chứng minh hội tụ khớp `< 1e-6` giữa `60 Hz` và `120 Hz` trong `wave9Smoothness.test.ts`).

### D. Kỹ Nghệ Hiệu Năng 60 FPS & Quản Lý Tài Nguyên GPU (Performance Engineering)
- **Phân tầng thích ứng GPU thực và SwiftShader:** Xử lý triệt để điểm nghẽn trình kết xuất phần mềm headless bằng `WebGL2 fenceSync`, `setTimeout` pacing, `shadowMap.autoUpdate = false` và cơ chế tự hạ bậc DPR (`hwDprScale`) khi GPU tích hợp bị quá tải khung hình.
- **Kỷ luật bộ nhớ GPU không rò rỉ (Zero WebGL Leak):** Quản lý vòng đời tập trung qua `DisposableRegistry` + `scene.traverse()` dọn sạch toàn bộ geometry, array material, 7 khe PBR texture (`map`, `normalMap`, `roughnessMap`, `metalnessMap`, `bumpMap`, `emissiveMap`, `aoMap`) và WebGL context khi đóng component.
- **Tối ưu đường dẫn render trình duyệt:** Triệt tiêu React reconciliation khỏi vòng lặp `rAF`, loại bỏ hoàn toàn `backdrop-filter` đắt đỏ trên lớp phủ WebGL, hoãn tải chunk `workbench-deep` và `ProjectDocsDrawer` để khung Hero hiển thị tức thì, và dừng hoàn toàn vòng lặp WebGL qua sự kiện `tvt:pause-bg-webgl` khi người dùng mở hộp thoại đọc tài liệu.

### E. Kiểm Thử Kiến Trúc, Bảo Mật & CI/CD (Quality Rigor & Automation)
- **Kiểm thử đối soát bằng Golden Vectors (`tests/golden_vectors.json`):** Một nguồn sự thật duy nhất kiểm chứng đồng thời `AegisWasm.Tests` (`.NET 10` xUnit — 73 tests) và `goldenVectors.test.ts` (Vitest — 39 tests) trên toàn bộ bài toán `memory.grow`, bẫy `PROT_NONE`, đốt gas, mặt nạ bit WIT, khởi động lạnh CoW và mã băm SHA-256.
- **Kiểm thử hợp đồng tĩnh (Architectural Fitness Functions):** Các bài test tự động đọc trực tiếp mã nguồn (`wave11Contracts.test.ts`, `wave9Smoothness.test.ts`, `hypervisorActivityDirector.test.ts`, `projectDocs.test.ts`) để bảo vệ bất biến kiến trúc: `0 PointLight`, `0 backdrop-filter`, `0 unsafe-eval`, `0 UI emoji`, `0 rAF setState`, `overflow-x: clip`, và bảo toàn 4 tài liệu kỹ thuật không chứa mã HTML tiêm nhiễm.
- **CI/CD hai luồng & Kiểm định hình ảnh tự động:** GitHub Actions chạy song song kiểm thử `.NET 10 Release` và `Vitest + Vite build` trước khi triển khai GitHub Pages, kết hợp kiểm định thực tế bằng Playwright trên cả khung hình desktop (`1440x900`) và di động (`390x844`) đảm bảo `0px` tràn ngang và `0` lỗi console.
