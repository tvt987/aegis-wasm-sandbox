# 01. Tổng Quan Dự Án / Project Overview — AegisWasm v3.0

> **Tài liệu độc lập 01/04** | **Dự án:** `aegis-wasm-sandbox` (`AegisWasm v3.0`)
> **Tên đầy đủ:** WASI 0.2 Component Model Multi-Tenant Edge Sandbox & 3D Hypervisor Isolation Corridor
> **Bản live:** [https://tvt987.github.io/aegis-wasm-sandbox/](https://tvt987.github.io/aegis-wasm-sandbox/)
> **Tác giả:** Trương Văn Tình (`tvt987`) — Solution Architect & Systems Engineer

---

## 1. Bài Toán Thực Tế / Real-World Domain Problem

### Tiếng Việt
Các nền tảng điện toán biên đa khách hàng (Multi-Tenant Edge Compute — như API Gateway plugin, JWT verifier, GraphQL WAF, bộ chuyển đổi ảnh WebP, bộ định tuyến A/B theo vị trí địa lý) cần thực thi mã của hàng trăm đến hàng nghìn bên thứ ba không đáng tin cậy ngay trong cùng một tiến trình máy chủ (worker process) tại các điểm POP có giới hạn RAM nghiêm ngặt (ví dụ `16 GiB`).

Các kiến trúc cô lập truyền thống gặp hai điểm nghẽn chí mạng:
- **Container OCI (`runc` / Linux Namespaces + cgroups v2):** Độ trễ khởi động lạnh `~174–180 ms` P50 và tiêu tốn `~62–64 MiB` RAM/tenant, chỉ nhồi được khoảng `230–240` tenant trên một nút `16 GiB` (sau khi trừ `1,536 MiB` cho hệ điều hành máy chủ).
- **MicroVM KVM (Firecracker):** An toàn ở tầng phần cứng nhưng vẫn cần `~11.4–12.8 ms` P50 và `~27.5–28 MiB` RAM/tenant (`~530` tenant/nút `16 GiB`).
- **Thực thi trực tiếp không có biên phần cứng và hạch toán gas:** Dẫn đến hai kịch bản sụp đổ hệ thống:
  1. **Vượt biên bộ nhớ (Out-of-Bounds Memory Escape):** Lỗi tính toán con trỏ hoặc mã độc đọc tràn khỏi vùng heap sang khóa bí mật của tenant lân cận.
  2. **Đói CPU do vòng lặp vô hạn (Noisy-Neighbor Spin-Loop):** Một tenant độc hại rơi vào `while (true)` làm treo toàn bộ thread pool của máy chủ.
  3. **Quyền mặc định dư thừa (Ambient Authority):** Plugin lén đọc hệ thống tệp máy chủ, mở socket TCP thô quét metadata nội bộ (`169.254.169.254`), gọi `fork/execve`, hoặc trao đổi bộ nhớ chia sẻ trái phép.

### English
Multi-tenant edge platforms execute untrusted third-party workloads (JWT verification, GraphQL AST policy sanitization, WebP thumbnail transformation, geo A/B routing, rate limiting, webhook signing) inside shared host worker processes to hit sub-millisecond cold starts (`< 0.45 ms`) and ultra-high packing density on `16 GiB` edge POP nodes.

Legacy isolation primitives impose severe trade-offs:
- **OCI Containers (`runc`):** `~174–180 ms` P50 cold start and `~62 MiB` memory overhead per tenant (~`237` max tenants per `16 GiB` node after reserving `1,536 MiB` for host OS).
- **Firecracker MicroVMs:** `~11.4–12.8 ms` P50 cold start and `~27.5 MiB` memory overhead per tenant (~`531` max tenants per `16 GiB` node).
- **Unbounded in-process execution:** Exposes the fleet to cross-tenant out-of-bounds (OOB) reads, runaway infinite CPU loops starving peer workloads, and ambient POSIX authority enabling SSRF, host filesystem exfiltration, and lateral network movement.

---

## 2. Mục Tiêu Hệ Thống / System Goals

AegisWasm v3.0 giải quyết trực diện bài toán này bằng **WASI 0.2 Component Model (`0.2.0`)** kết hợp song sinh số (Deterministic Twin) 1:1 giữa nhân xử lý backend **`.NET 10 Minimal API`** và bảng điều khiển hành lang cách ly 3D **React 19 + TypeScript + Three.js**:

| Mục tiêu / Goal | Chỉ số cam kết trong mã nguồn / Verified Invariant | Cơ chế thực thi / Enforcement Mechanism |
| :--- | :--- | :--- |
| **Cách ly bộ nhớ tuyến tính** | Trang chuẩn `65,536 B` (`64 KiB`), giới hạn `1..256` trang (`16 MiB`), rò rỉ chéo `0 B` | `LinearMemoryAllocator` + vùng ảo tĩnh `4 GiB` + trang rào `64 KiB` `PROT_NONE` |
| **Chặn độc chiếm CPU** | Cắt cứng đúng biên lệnh (`WASM_TRAP_OUT_OF_FUEL`), trần `1,000..500,000` gas | `FuelMeteringEngine` với trọng số lệnh nguyên + chu kỳ ngắt Epoch `50..5,000 us` |
| **Bảo mật không quyền mặc định** | Mặt nạ 10-bit: an toàn `0x03F` (6 bit), chặn cứng `0x3C0` (4 bit), bất biến `(granted & 0x3C0) == 0` | `WitCapabilityPolicy` (`DenyByDefault-WASI02`), chặn tuyệt đối FS/TCP/Syscall/IPC |
| **Khởi động lạnh siêu tốc** | `< 0.45 ms` P50 (mặc định `0.199 ms` với CoW snapshot, 64 tenant, 256 KiB module) | `ColdStartBenchmarker` mô hình hóa CoW snapshot, mật độ `> 11,000` isolate / `16 GiB` |
| **Xuất cấu hình kiểm toán xác định** | Cùng mã băm `SHA-256` khớp từng byte giữa `.NET 10` và trình duyệt | `WitConfigExporter` sinh `world.wit` (`0.2.0`), `wasmtime-sandbox.toml`, `policy.json` |
| **Đồng nhất chéo ngôn ngữ** | 100% vector kiểm thử chung `tests/golden_vectors.json` xanh ở cả C# và TypeScript | `GoldenVectorsParityTests.cs` (xUnit) và `goldenVectors.test.ts` (Vitest) |

---

## 3. Các Năng Lực Chủ Lực / Flagship Capabilities

1. **Hành Lang Cách Ly Hypervisor 3D Tương Tác (2x4 Isolation Bay Rack):**
   - Hiển thị trực quan **8 buồng cách ly tenant (`T01` đến `T08`)** dọc theo hai dãy trái/phải (`Left Bank T01-T04`, `Right Bank T05-T08`) quanh trục **Host Runtime WIT Bus** trung tâm:
     - `T01` (`tenant-01-auth-jwt`): Auth JWT Edge (`4/16` trang, `40,000` fuel)
     - `T02` (`tenant-02-webp-img`): WebP Media CDN (`24/96` trang, `95,000` fuel)
     - `T03` (`tenant-03-gql-waf`): GraphQL Policy WAF (`8/32` trang, `60,000` fuel)
     - `T04` (`tenant-04-geo-ab`): Geo A/B Router (`2/16` trang, `30,000` fuel)
     - `T05` (`tenant-05-rate-lim`): Token-Bucket Limiter (`4/16` trang, `45,000` fuel)
     - `T06` (`tenant-06-pay-hook`): Webhook Signer (`8/32` trang, `65,000` fuel)
     - `T07` (`tenant-07-rogue-cpu`): Rogue Spin-Loop (`6/32` trang, `50,000` fuel — kịch bản ngắt gas)
     - `T08` (`tenant-08-oob-probe`): OOB Escape Probe (`4/16` trang, `40,000` fuel — kịch bản bẫy `PROT_NONE`)
2. **Trình Gỡ Lỗi Bộ Nhớ 64 KiB & Đường Cong Tiêu Hao Nhiên Liệu (`Fuel & Linear Memory`):**
   - Thử nghiệm trực tiếp `memory.grow(delta)` (trả về sentinel `-1` khi vượt trần `maxPages` hoặc delta âm), thăm dò địa chỉ byte để kích hoạt 4 phán quyết (`SafeInBounds`, `UnderflowGuardTrap`, `GuardPageTrap`, `VirtualSandboxBoundaryTrap`), xem sơ đồ phân đoạn (`Shadow Stack RW`, `ROData & WIT Canonical ABI R-`, `Linear Heap RW`, `Hardware Guard Page PROT_NONE`) và đồ thị SVG tiêu hao gas theo từng bước.
3. **Ma Trận Quyền WIT 10-Bit Mặc Định Từ Chối (`WIT Capability Matrix`):**
   - Trực quan hóa 6 giao diện WASI 0.2 có phạm vi kiểm soát (bao gồm `50 us` Spectre jitter cho `monotonic-clock`, khóa tiền tố `kv://{tenantId}/*`, TLS 1.3 egress allowlist chặn RFC1918/loopback) và 4 bề mặt máy chủ bị khóa cứng không thể cấp phép. Tự động tính **Isolation Score (0..100)** và xếp hạng **Attack Surface Grade (`A+`..`F`)**.
4. **Đo Đạc Khởi Động Lạnh CoW & Xuất Hợp Đồng Triển Khai (`Cold-Start & Export`):**
   - Biểu đồ thang log P50/P99 so sánh WASI 0.2 CoW Snapshot với V8 Isolate, Firecracker MicroVM và OCI Container theo số lượng tenant (`1..1,000`) và kích thước nhị phân Wasm (`16..4,096 KiB`).
   - Xuất trực tiếp `world.wit`, `wasmtime.toml`, `policy.json` có mã băm `SHA-256` và chế độ in **A4 Audit PDF**.

---

## 4. Thế Giới Sống 3D / Context-Authentic Autonomous Robotics Actors

Được xây dựng trong `web/src/graphics/livingHypervisorActors.ts` và điều phối bởi máy trạng thái thuần túy `web/src/engine/hypervisorActivityDirector.ts`, hành lang 3D tái hiện sống động 4 chu kỳ vận hành bảo mật bằng hệ thống robot cách ly hypervisor tự hành (không dùng mô hình nhân vật người):

- **Autonomous Magnetic Containment Interceptor Drone (Drone Đánh Chặn Cách Ly Từ Trường):** Drone an ninh khung lục giác obsidian-ngọc lục bảo trang bị 4 động cơ đẩy đệm từ và vòng từ trường xoay ngược chiều, lướt dọc trục **WIT Bus** trung tâm bằng đồng-vàng, chụp trực tiếp **Electromagnetic Trap Cage** lên buồng `T08` trong pha `Rogue Intercept` & `Fuel Throttle` đồng thời phóng chùm tia khóa từ trường xanh ngọc kèm xung năng lượng.
- **Articulated WASI Capability-Gate Scanner Arm & Mechanical `PROT_NONE` Blast-Shutter:** Cánh tay robot quét laser 3 trục đặt cạnh **WASI Capability & Fuel Meter Console** (6 thanh nhiên liệu 3D, ma trận 10 đèn LED bitmap WIT — 6 xanh ngọc an toàn, 4 đỏ chặn cứng — và vòng hào quang đo gas), quét dải laser quang học qua 2x4 buồng cách ly đồng thời kích hoạt **Van Chắn Cơ Khí `PROT_NONE` 6 hàm** khóa chặt cổ buồng `T08` bằng plasma xanh ngọc/đỏ thẫm.
- **Amber Instruction-Fuel Limiter Clamps:** Cặp vòng kẹp nhiên liệu màu hổ phách co thắt quanh buồng `T07` và lồng cách ly `T08` để cắt nguồn CPU khi phát hiện vòng lặp vô hạn.
- **Cold-Start Launch Beams, Memory-Guard Rail Pulses & Emerald Zero-Escape Crown:** 4 vòm khởi động màu lam quét dọc hành lang, 8 vòng hào quang khởi chạy trên từng buồng, 16 xung rào bộ nhớ chạy dọc đường ray và **Vương miện toàn vẹn cách ly Zero-Escape** tỏa sáng phía trên hành lang khi biên bản kiểm toán 0 byte rò rỉ được xác nhận.

---

## 5. Giá Trị Kinh Doanh & Kỹ Thuật / Business & Engineering ROI

- **Giảm mạnh chi phí hạ tầng Edge POP:** Chuyển từ Container OCI (`~62.6 MiB`/tenant) sang WASI 0.2 CoW (`~1.31 MiB`/tenant) tiết kiệm **~3,925 MiB RAM** ngay ở quy mô 64 tenant đồng thời và nâng mật độ đóng gói trên nút `16 GiB` lên gấp **~48 lần** (`> 11,000` isolate so với `~237` container).
- **Tăng tốc độ phản hồi cold-start theo cấp số nhân:** Nhanh hơn **~60 lần** so với Firecracker MicroVM (`~12.2 ms` -> `~0.20 ms`) và **~890 lần** so với OCI Container (`~182 ms` -> `~0.20 ms`), loại bỏ hoàn toàn độ trễ đuôi P99 ở biên mạng.
- **Giảm thiểu rủi ro tuân thủ và sự cố đa khách hàng:** Mô hình Deny-by-Default WIT + bẫy phần cứng `PROT_NONE` + ngắt gas xác định loại bỏ ngay từ kiến trúc các nhóm lỗ hổng SSRF, thoát container, đọc chéo bộ nhớ và tấn công DoS CPU, đồng thời tạo sẵn tệp `world.wit` / `wasmtime.toml` có chữ ký `SHA-256` phục vụ kiểm toán bảo mật tức thì.
