# 03. Công Nghệ Bên Trong / Tech Stack & Architecture — AegisWasm v3.0

> **Tài liệu độc lập 03/04** | **Kiến trúc:** Song sinh xác định `.NET 10` + `React 19 / TypeScript / Three.js`
> **Tham chiếu ADR:** `docs/ADR-001-WASI02-Linear-Memory-And-Fuel-Metering.md` và `docs/ADR-002-WIT-Capability-Sandbox-Isolation.md`

---

## 1. Hệ Sinh Thái Công Nghệ Chính Xác / Exact Tech Stack Versions

### Frontend (`web/package.json`)
| Thành phần / Package | Phiên bản thực tế | Vai trò kiến trúc / Architectural Role |
| :--- | :--- | :--- |
| `react` / `react-dom` | `^19.0.0` | Giao diện reactive tách biệt hoàn toàn khỏi vòng lặp `rAF` 3D |
| `three` | `^0.170.0` | Engine đồ họa WebGL2, PBR, PMREM, `InstancedMesh`, custom GLSL shaders |
| `typescript` | `^5.7.2` | Strict mode (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) |
| `vite` / `@vitejs/plugin-react` | `^6.0.6` / `^4.3.4` | Build ES2022 với manual chunking và `base: './'` cho GitHub Pages |
| `vitest` | `^2.1.8` (runtime `2.1.9`) | Suite kiểm thử đơn vị, golden vectors và hợp đồng đồ họa/bảo mật |

### Backend & DevOps (`services/wasm-sandbox-dotnet` & Root)
| Thành phần / Component | Phiên bản / Thông số thực tế | Vai trò kiến trúc / Architectural Role |
| :--- | :--- | :--- |
| `.NET 10 Minimal API` | `net10.0`, `TreatWarningsAsErrors: true`, `AnalysisLevel: latest` | Nhân sandbox xác định hiệu năng cao, 0 cảnh báo biên dịch |
| `xUnit` + `Mvc.Testing` | `xunit 2.9.3`, `Microsoft.AspNetCore.Mvc.Testing 10.0.0` | 73 bài test đơn vị, tích hợp API và đối soát `golden_vectors.json` |
| `OpenAPI` | `3.1.0` (`openapi/openapi.yaml`) | Hợp đồng REST chuẩn hóa cho 5 endpoint `/api/v1/*` |
| `Docker` / `Compose` | `mcr.microsoft.com/dotnet/sdk:10.0` -> `aspnet:10.0` | Multi-stage build, chạy bằng user non-root `aegisuser` trên cổng `5087` |
| `GitHub Actions` | `.github/workflows/ci-and-deploy.yml` | Pipeline song song `.NET 10 Release` + `Node 22 Vitest/Vite` -> GitHub Pages |

---

## 2. Kiến Trúc Mô-Đun Toàn Hệ Thống / Modular System Architecture

```text
+-------------------------------------------------------------------------+
|                    AegisWasm v3.0 Full-Stack Twin                       |
+------------------------------------+------------------------------------+
|  Backend: .NET 10 Minimal API      |  Frontend: React 19 + Three.js     |
|  services/wasm-sandbox-dotnet/     |  web/src/                          |
|  - Program.cs (/api/v1/*)          |  - App.tsx (A4 Split Hero + State) |
|  - Engine/                         |  - engine/                         |
|    * LinearMemoryAllocator.cs      |    * sandboxEngine.ts (1:1 Twin)   |
|    * FuelMeteringEngine.cs         |    * hypervisorActivityDirector.ts |
|    * WitCapabilityPolicy.cs        |    * wave9Runtime.ts               |
|    * ColdStartBenchmarker.cs       |  - graphics/                       |
|    * WitConfigExporter.cs          |    * studioStageRuntime.ts         |
|    * WasmSandboxRuntime.cs         |    * hypervisorCorridorScene.ts    |
|  - tests/AegisWasm.Tests/ (73)     |    * livingHypervisorActors.ts     |
+------------------+-----------------+    * glslShaderLibrary.ts (5 GLSL) |
                   |                 |    * proceduralPbrFoundry.ts (>=24)|
                   |                 |    * proceduralPmrem.ts (3 HDR)    |
                   v                 +------------------+-----------------+
         tests/golden_vectors.json                      |
         (Cross-Language Parity Contract) <-------------+
```

### Danh sách 5 REST API Endpoints (`.NET 10 Minimal API`)
- `GET /api/v1/health`: Trả về phiên bản WASI `0.2.0`, kích thước trang `65,536 B`, danh sách 8 buồng tenant mặc định.
- `POST /api/v1/execute`: Chạy vòng lặp hạch toán nhiên liệu, `memory.grow`, thăm dò rào `PROT_NONE` và kiểm toán Canonical ABI.
- `GET / POST /api/v1/capabilities`: Đánh giá chính sách `DenyByDefault-WASI02`, tính `IsolationScore` và hạng bề mặt tấn công.
- `GET / POST /api/v1/coldstart-benchmark`: So sánh P50/P99, RAM và mật độ nút `16 GiB` giữa WASI 0.2 CoW, V8, Firecracker và OCI.
- `POST /api/v1/export-wit`: Sinh `world.wit` (`0.2.0`), `wasmtime-sandbox.toml` và mã băm `SHA-256` đồng nhất.

---

## 3. Nhân Tính Toán Xác Định & Đối Soát Song Ngữ / Deterministic Engines

Để đảm bảo phiên bản chạy trực tiếp trên GitHub Pages (không phụ thuộc máy chủ ngoài) cho kết quả **khớp 100% từng chữ số và từng byte băm** với backend `.NET 10`, `web/src/engine/sandboxEngine.ts` triển khai đầy đủ 5 phân hệ:

1. **Làm tròn và băm chuẩn xác giữa C# và TypeScript:**
   - Hàm `roundAwayFromZero(value, decimals)` tái tạo chính xác quy tắc `MidpointRounding.AwayFromZero` của `System.Math.Round` trong `.NET 10`.
   - Hàm `sha256Hex(input)` thuần TypeScript (không phụ thuộc `crypto.subtle` bất đồng bộ) cho chuỗi hex khớp từng byte với `System.Security.Cryptography.SHA256`.
2. **Bộ cấp phát trang 64 KiB & Rào `PROT_NONE`:**
   - Hằng số chuẩn: `pageSizeBytes = 65,536`, `guardPageBytes = 65,536`, `staticReservationBytes = 4,294,967,296` (`4 GiB`), `staticGuardSizeBytes = 2,147,483,648` (`2 GiB`), `minPagesPerTenant = 1`, `maxPagesPerTenant = 256`.
   - `growMemory()` tuân thủ đúng đặc tả WebAssembly: trả về `previousPages` khi thành công, hoặc sentinel `-1` khi delta âm / vượt `maxPages` mà không thay đổi trạng thái.
   - `probeMemoryAccess()` phân loại chính xác 4 miền địa chỉ: `< 0` (`UnderflowGuardTrap`), `[0..allocated-1]` (`SafeInBounds`), `[allocated..allocated+65535]` (`GuardPageTrap` / `WASM_TRAP_MEMORY_OOB_GUARD`), và vượt vùng guard (`VirtualSandboxBoundaryTrap`).
3. **Hạch toán Gas & Ngắt Epoch (`FuelMeteringEngine`):**
   - Trọng số nguyên cố định: `Arithmetic = 1`, `ControlFlow = 2`, `MemoryLoadStore = 3`, `Simd128 = 4`, `HostWitCall = 25`.
   - Vòng lặp đánh dấu bước xác định dùng công thức sóng tuần hoàn `waveFactor = 1.0 + 0.14 * Math.sin(step * 0.65)` và gia tốc `spinAcceleration = 1.0 + step * 0.22` cho tải vô hạn, đảm bảo cắt cứng đúng tại `fuelLimit` (`WASM_TRAP_OUT_OF_FUEL`).
4. **Mặt nạ Bit Quyền WIT 10-Bit (`WitCapabilityPolicy`):**
   - `CAPABILITY_ALLOWED_SAFE_MASK = 0x03F` (bits `0..5`: `monotonic-clock`, `wall-clock`, `http/outgoing-handler`, `keyvalue/store`, `random`, `logging`).
   - `CAPABILITY_HARD_BLOCKED_MASK = 0x3C0` (bits `6..9`: `filesystem/preopens`, `sockets/tcp`, `proc/exec-syscall`, `mem/cross-tenant-ipc`).
   - Thực thi phép toán bit `grantedBitmask = requestedBitmask & 0x03F` và khẳng định bất biến `(grantedBitmask & 0x3C0) === 0`.
5. **Mô hình Khởi động lạnh CoW (`ColdStartBenchmarker`):**
   - Tính toán mật độ trên nút `16,384 MiB` trừ `1,536 MiB` cho hệ điều hành (`14,848 MiB` khả dụng) với hệ số khởi chạy song song (`concurrencyFactor`: WASI `16.0`, V8 `8.0`, Firecracker `4.0`, OCI `4.0`).

---

## 4. Kiến Trúc Đồ Họa 3D WebGL2, Custom GLSL & 0 PointLights

Toàn bộ tầng đồ họa nằm trong `web/src/graphics/` được thiết kế theo chuẩn Studio AAA nhưng siêu nhẹ cho cả GPU tích hợp và trình kết xuất phần mềm:

- **Tuyệt đối 0 PointLights (Zero PointLights Policy):**
  - Cảnh 3D chỉ sử dụng đúng **1 `HemisphereLight`** + **2 `DirectionalLight` (Key + Fill)** kết hợp với **3 môi trường HDR PMREM sinh bằng thủ tục** (`ObsidianLabPMREM`, `ClinicalDaylightPMREM`, `AtelierSoftboxPMREM` trong `proceduralPmrem.ts`) gán qua cơ chế dirty-check (`if (scene.environment !== target.texture)`).
  - Mọi nguồn sáng cục bộ trên buồng, drone, bảng điều khiển WASI và vương miện Zero-Escape đều dùng vật liệu phát xạ (emissive PBR) và custom GLSL shaders thay cho `PointLight`, loại bỏ chi phí vòng lặp ánh sáng điểm trong fragment shader.
- **5 Custom GLSL Shaders (`glslShaderLibrary.ts`):**
  1. `AirlockGateShockwaveGLSL`: Màn chắn lục giác (`hexEdge`) với sóng xung kích định hướng (`uImpactUv`, `uImpactTime`, `uBlocked`) bùng đỏ rực khi bẫy OOB và quét tia xanh ngọc khi cách ly sạch.
  2. `FuelPlasmaGaugeGLSL`: Đồng hồ plasma nhiên liệu động theo `uFuelRatio` và trạng thái `uPreempted`.
  3. `SectionCutawayGLSL`: Mặt cắt không gian dùng `uniform vec4 uClipPlane` và `discard;` để soi trực tiếp lõi wafer.
  4. `VolumetricFieldGLSL:streamline-ribbon`: Dòng năng lượng dẫn hướng dọc hành lang (`uFlowSpeed`).
  5. `CorridorAtmosphereGLSL`: Vòm khí quyển không gian theo `uLightbarIntensity`.
- **Procedural PBR Foundry (`proceduralPbrFoundry.ts`):**
  - Sinh `>= 24` bản đồ `THREE.DataTexture` xác định hoàn toàn trong bộ nhớ (không tải ảnh ngoài): `brushed-titanium`, `anodized-obsidian`, `fluted-bronze`, `optical-breadboard`, `copper-pcb`, `forged-carbon`, `architectural-concrete`.
  - Mọi geometry, material, texture và render target đều đăng ký vào `DisposableRegistry` và giải phóng trọn vẹn qua `scene.traverse()` khi unmount.
- **Gom Lệnh Vẽ Bằng `InstancedMesh`:**
  - Hàng trăm phần tử lặp lại được gom về vài lệnh vẽ duy nhất: lát wafer bộ nhớ (`waferInstancedMesh`), vương miện bảo vệ (`guardCrownInstanced`), vòng rào (`guardRingInstanced`), đèn trạng thái (`statusLedInstanced`), gói tin trục WIT (`busPacketInstancedMesh`), 6 trụ và 12 nút khóa lồng từ `T08` (`cagePylons`, `cageCornerNodes`), 6 hàm van chắn `PROT_NONE` (`blastShutterJaws`, `blastShutterLocks`, `blastShutterPistons`), 6 trụ phát từ và 4 ống đẩy drone (`pylonInst`, `thrusterPodInst`), 8 vòng khởi chạy buồng (`podHaloInstanced`), 16 xung ray (`railPulseInstanced`), 8 mũi nhọn vương miện (`spireInstanced`) và 5 thanh giàn mái (`gantryCrownBars`).

---

## 5. Chiến Lược 60 FPS & Chống Lag SwiftShader / Anti-Lag Strategy

Được hiện thực hóa trong `web/src/graphics/studioStageRuntime.ts` và kiểm chứng tự động bởi `wave11Contracts.test.ts` + `wave9Smoothness.test.ts`:

1. **Nhận diện tự động Tầng Kết Xuất (`detectRenderTier`):**
   - Kiểm tra chuỗi renderer qua `WEBGL_debug_renderer_info` theo biểu thức `/swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render|virtualbox|vmware|swrast/i`.
   - **Tầng `balanced-swiftshader`:** Khóa `maxDpr = 1.0`, `shadowMapSize = 512`, `PCFShadowMap`, tắt `shadowMap.autoUpdate = false` (chỉ cập nhật bóng khi có thay đổi qua `invalidateShadows()`), dùng `WebGL2 fenceSync` (`gl.fenceSync` + `gl.clientWaitSync`) kết hợp nhường luồng `setTimeout(145ms)` để Chromium compositor luôn có lát rảnh, không bao giờ treo khi chụp màn hình hoặc tương tác UI.
   - **Tầng `high-gpu`:** `maxDpr` tự điều chỉnh (`1.25` cho GPU tích hợp Intel/Vega/Mali, `1.5` cho GPU rời), `shadowMapSize = 2048` (`PCFSoftShadowMap`), tự động hạ bậc chất lượng (`stepDownHardwareQuality`, giảm `hwDprScale` xuống `0.85` -> `0.72` và tắt autoUpdate shadow) nếu xuất hiện 6 khung liên tiếp > `24 ms`.
2. **Không cấp phát rác & Không `setState` trong `rAF`:**
   - Dùng `StageScratchPool` cấp phát sẵn (`Vector3`, `Vector2`, `Matrix4`, `Quaternion`, `Color`, `Raycaster`) và biến scratch riêng trong `livingHypervisorActors.ts`.
   - Nhãn FPS (`fpsRef.current.textContent`) và thẻ gọi 3D (`calloutRef.current.style.transform`) được cập nhật trực tiếp qua DOM refs; `HypervisorStage.tsx` không chứa bất kỳ `useState` nào.
   - Giảm chấn độc lập tần số quét: `alpha = 1 - Math.exp(-speed * dt)` với `dt` kẹp cứng `<= 0.05s` chống nhảy khung khi đổi tab.
3. **Tạm dừng GPU thông minh (0% GPU khi không cần thiết):**
   - Lắng nghe `document.visibilitychange`, `IntersectionObserver` (`threshold: 0.05`), bỏ qua render trong lúc cuộn trang (`scrollingUntilMs = now + 220ms`), và lắng nghe sự kiện tùy biến **`tvt:pause-bg-webgl`** (khi mở trình đọc Tài Liệu Dự Án, WebGL nền dừng ngay lập tức).
4. **Quy tắc CSS & Đóng gói (Rules 5, 10, 11, 12):**
   - `preserveDrawingBuffer: false` luôn bật.
   - **Rule 11:** `0` thuộc tính `backdrop-filter` / `backdrop-blur` phủ lên canvas WebGL2.
   - **Rule 12:** Chỉ dùng `overflow-x: clip`, `0` `overscroll-behavior: contain`, `0` `scroll-behavior: smooth` toàn cục.
   - **Rule 5 (Code Splitting):** `vite.config.ts` tách thủ công `vendor-react`, `graphics-aaa`, `workbench-deep` (trì hoãn nạp 160ms sau khung Hero đầu tiên) và lazy-load `ProjectDocsDrawer` chỉ khi người dùng mở tài liệu.

---

## 6. Bảo Mật OWASP Strict CSP & Chống XSS / Security Posture

- **Strict Content Security Policy trong `web/index.html`:**
  ```text
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:;
  font-src 'self';
  connect-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self'
  ```
- **Không `unsafe-eval`, không CDN bên ngoài:** Toàn bộ mã, font dự phòng hệ thống, texture PBR và tài liệu Markdown đều đóng gói nội bộ tại `'self'`.
- **Chống XSS tuyệt đối ở tầng UI:** Không sử dụng `dangerouslySetInnerHTML`, `innerHTML` hay `eval` ở bất kỳ thành phần nào — kể cả trình đọc tài liệu Markdown (`ProjectDocsDrawer.tsx`) cũng biên dịch thuần sang cây phần tử React JSX và chặn toàn bộ liên kết không phải `http://`/`https://`.
- **Backend CORS & Container Hardening:** `.NET 10` API khóa danh sách nguồn gốc CORS rõ ràng (`localhost:5173`, `127.0.0.1:5173`, `https://tvt987.github.io`) và container thực thi bằng tài khoản không có quyền root (`aegisuser`).
