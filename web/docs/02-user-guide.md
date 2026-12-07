# 02. Hướng Dẫn Sử Dụng / User Guide — AegisWasm v3.0

> **Tài liệu độc lập 02/04** | **Giao diện:** Song ngữ EN / VI (`L` để chuyển nhanh)
> **Bố cục:** Thanh tiêu đề 52px + Khung Hero Chia Đôi (Hành lang 3D WebGL2 + Bảng Thông Số 340px) + Bàn Kiểm Chứng Kỹ Thuật 4 Phân Hệ

---

## 1. Bắt Đầu Nhanh / Quick Start Orientation

Khi mở **AegisWasm**, không gian làm việc được tổ chức thành 3 tầng rõ ràng:

1. **Thanh tiêu đề (Studio Masthead — 52px):**
   - Hiển thị nhãn `WASI 0.2.0`, tóm tắt thời gian thực (`8/8 ISOLATES`, `0 B LEAKED`, độ trễ khởi động `0.199 ms CoW`, chế độ `DETERMINISTIC TWIN`).
   - Nút **Docs & Tech / Tài Liệu** mở trình đọc tài liệu kỹ thuật tích hợp (tự động tạm dừng WebGL nền để tiết kiệm 100% GPU khi đọc).
   - Nút **KEYS ? / PHÍM ?** mở bảng phím tắt và nút **EN | VI** chuyển đổi toàn bộ giao diện Anh / Việt tức thì.
2. **Khung Hero phía trên (Split Hero Workspace):**
   - **Bên trái:** Hành lang cách ly 3D WebGL2 hiển thị 8 buồng tenant (`T01..T08`), trục WIT Bus trung tâm, **Autonomous Magnetic Containment Interceptor Drone** tuần tra dọc ray WIT, **Articulated WASI Capability-Gate Scanner Arm** cạnh trạm WASI Console và **Mechanical `PROT_NONE` Blast-Shutter** bao quanh buồng `T08`.
   - **Bên phải (340px):** **Chamber Telemetry & 2x4 Isolation Bay Rack** — nút thao tác 1 chạm cho buồng đang chọn, 4 thẻ chỉ số trực tiếp và sơ đồ 8 buồng chia thành `Left Bank (T01-T04)` và `Right Bank (T05-T08)`.
3. **Bàn Kiểm Chứng Chuyên Sâu (Hypervisor Diagnostics & Verification Workbench):**
   - Cuộn xuống dưới (hoặc nhấn `Deep Workbench -> WIT Capability Matrix`, hoặc bấm phím `1`–`4`) để truy cập 4 phòng lab chuyên sâu đồng bộ trực tiếp với cảnh 3D.

---

## 2. Điều Khiển Cảnh 3D & Camera / 3D Stage & Camera Controls

### Thao tác chuột & cảm ứng trên khung 3D
- **Kéo chuột trái (Orbit):** Xoay tự do quanh hành lang cách ly 3D với bộ giảm chấn theo hàm mũ mượt mà ở mọi tần số quét.
- **Nhấp trực tiếp vào một buồng 3D (`T01..T08`):** Raycaster chọn ngay buồng đó, hiển thị thẻ ghim 3D (`Callout Pin`) và đồng bộ toàn bộ thông số sang bảng Inspector bên phải cùng Workbench phía dưới.
- **Phóng to / Thu nhỏ an toàn khi cuộn trang:** Giữ **`Ctrl` + Cuộn chuột** (hoặc `Meta`/`Alt` + Cuộn) để zoom camera 3D. Cuộn chuột thông thường luôn ưu tiên cuộn trang web mượt mà, không bao giờ kẹt cuộn (Rule 12). Ngoài ra có thể bấm trực tiếp nút **`+`**, **`-`**, **`Reset`** trên thanh HUD trên cùng.

### 4 Góc nhìn Camera (Camera Presets)
| Nút (EN / VI) | Góc quan sát / Viewpoint Focus |
| :--- | :--- |
| **Corridor Hero / Hành Lang** | Góc toàn cảnh chính diện bao quát cả 8 buồng `T01..T08`, Interceptor Drone trên trục WIT Bus, WASI Console, Tay Quét Laser và van chắn `T08`. |
| **Chamber Macro / Cận Buồng** | Phóng cận cảnh vào buồng tenant đang được chọn để quan sát từng lát wafer bộ nhớ 64 KiB, vòng gas plasma và màn chắn `PROT_NONE`. |
| **WIT Bus / Trục WIT** | Góc nhìn dọc theo trục **Host Runtime WIT Bus** trung tâm và dòng gói tin Canonical ABI di chuyển giữa các buồng. |
| **Top-Down / Từ Trên** | Góc nhìn trực giao từ trên xuống để đối chiếu phân bố dãy trái (`T01-T04`), dãy phải (`T05-T08`) và vị trí các xung rào bộ nhớ. |

### 3 Không gian ánh sáng & Chế độ Mặt cắt (Lighting & Cutaway)
- **Obsidian Lab / Lab Tối:** Phối màu titan-graphite tối tương phản cao (`#0b1424`), nổi bật luồng plasma xanh lam, xanh ngọc, hổ phách và đỏ thẫm.
- **Cleanroom Noon / Phòng Sạch:** Ánh sáng phòng sạch ban ngày (`#dde7f2`) dùng rig `ClinicalDaylightPMREM`.
- **Thermal Audit / Nhiệt Ánh:** Tông ấm kiểm toán nhiệt (`#1b1411`) dùng rig `AtelierSoftboxPMREM`.
- **Cutaway / Mặt Cắt:** Kích hoạt shader `SectionCutawayGLSL` cắt mở lớp vỏ ngoài của buồng đang chọn và tự chuyển camera sang `Chamber Macro` để soi lõi wafer bên trong.
- **Pause / Resume (`Space`):** Tạm dừng hoặc tiếp tục toàn bộ chuyển động quỹ đạo 3D và chu kỳ tự động.

---

## 3. Điều Phối Thế Giới Sống 4 Pha / Living Ops Director Choreography

Thanh **LIVE OPS / VẬN HÀNH** ở góc dưới bên trái khung 3D cho phép theo dõi tự động (`Auto: ON`, mỗi pha `14.0s`) hoặc bấm chọn trực tiếp từng pha kịch bản (chọn thủ công sẽ tạm ghim pha đó và đặt `Auto: OFF` để bạn quan sát kỹ):

### Pha 01 — `Cold Start` / `Khởi Động 0.4ms`
- **Tín hiệu HUD:** `0.4ms CoW · DRONE PATROL ARMED` (màu xanh lam Cobalt `#38bdf8`).
- **Diễn biến 3D:** 4 vòm khởi động màu lam quét liên tục dọc hành lang, 8 vòng hào quang dâng lên quanh 8 buồng `T01..T08`. **Autonomous Magnetic Containment Interceptor Drone** lướt tuần tra dọc ray WIT Bus trung tâm, trong khi **Articulated WASI Capability-Gate Scanner Arm** quét quạt laser xanh lam qua dãy buồng cách ly và van chắn cơ khí `PROT_NONE` trên `T08` mở sẵn sàng.
- **Kịch bản đồng bộ:** `Healthy Fleet` trên `tenant-01-auth-jwt`.

### Pha 02 — `Rogue Intercept` / `Bắt Gọn Payload Độc`
- **Tín hiệu HUD:** `DRONE CAGE ON T08 · 0 B ESCAPE` (màu đỏ Crimson `#f87171` chuyển xanh ngọc `#10b981`).
- **Diễn biến 3D:** **Interceptor Drone** lao dọc trục WIT Bus vào vị trí đối diện `T08`, chụp trực tiếp **Electromagnetic Trap Cage** lục giác lên `T08` và phóng chùm tia khóa từ trường xanh ngọc kèm vòng xung năng lượng. Đồng thời **Mechanical `PROT_NONE` Blast-Shutter** 6 hàm sập chặt quanh `T08` khóa gọn lõi dị thường OOB bên trong, và **WASI Scanner Arm** khóa thẳng tia laser kiểm chứng vào cổ buồng `T08`.
- **Kịch bản đồng bộ:** `OOB Escape Probe` trên `tenant-08-oob-probe`, kích hoạt bẫy phần cứng `WASM_TRAP_MEMORY_OOB_GUARD` tại `PROT_NONE` với `0 B` rò rỉ.

### Pha 03 — `Fuel Throttle` / `Cắt Nhiên Liệu CPU`
- **Tín hiệu HUD:** `T08 CAGED · T07 FUEL CLAMP 0%` (màu hổ phách Amber `#fbbf24`).
- **Diễn biến 3D:** **Interceptor Drone** duy trì tia khóa xanh ngọc giữ chặt lồng cách ly trên `T08` trong khi cặp vòng kẹp nhiên liệu hổ phách (`Amber Instruction-Fuel Limiter Clamps`) siết chặt buồng `T07` (`Rogue Spin-Loop`) và vòng giới hạn trên `T08`. **WASI Scanner Arm** xoay sang khóa tia hổ phách lên `T07` khi 6 thanh gas trên trạm Console tụt sát `0`.
- **Kịch bản đồng bộ:** `Rogue Spin-Loop` trên `tenant-07-rogue-cpu` với trần gas `42,000` (`WASM_TRAP_OUT_OF_FUEL`).

### Pha 04 — `Zero-Escape` / `Cách Ly Tuyệt Đối`
- **Tín hiệu HUD:** `ZERO-ESCAPE · WASI SCAN SIGNED` (màu xanh ngọc Emerald `#34d399`).
- **Diễn biến 3D:** Lồng bẫy `T08` thu gọn và van chắn cơ khí `PROT_NONE` mở về trạng thái xanh ngọc an toàn. **Interceptor Drone** nâng cao tuần tra giữa trục WIT Bus, **Emerald Zero-Escape Isolation Integrity Crown** phát sáng rực rỡ cùng 5 thanh giàn mái, và **WASI Scanner Arm** thực hiện lượt quét kiểm toán toàn cảnh `0 B` rò rỉ.
- **Kịch bản đồng bộ:** `Healthy Fleet` toàn đội `8/8 ISOLATED`.

---

## 4. Thao Tác Nhanh Trên Bảng Thông Số / Inspector Rail Workflows

Ở cột bên phải (`Chamber Telemetry`), bạn có thể:
1. **Chọn nhanh bất kỳ buồng nào trong `2x4 Isolation Bay Rack` (`T01..T08`):** Xem chấm trạng thái (xanh ngọc = `ISOLATED`, hổ phách = `FUEL PREEMPT`, đỏ = `OOB TRAPPED`), số trang `64 KiB` và `% gas` còn lại.
2. **4 nút biến đổi 1 chạm (Direct Chamber Mutators):**
   - **`+2p Grow` / `+2 Trang`:** Mô phỏng lệnh `memory.grow(2)` cộng thêm `128 KiB` nếu chưa vượt trần `maxPages`.
   - **`Rogue Loop` / `Vòng Lặp`:** Tiêm ngay hồ sơ tải `rogue-infinite-loop` với trần `38,000` gas vào buồng đang chọn để quan sát ngắt `WASM_TRAP_OUT_OF_FUEL`.
   - **`OOB Probe` / `Bẫy OOB`:** Tiêm tải `oob-buffer-escape` với địa chỉ vượt biên `allocatedBytes + 4,096` đánh thẳng vào trang rào `PROT_NONE`, làm bùng sáng shader `AirlockGateShockwaveGLSL` màu đỏ trên buồng 3D.
   - **`Reset Cell` / `Khôi Phục`:** Trả buồng về trạng thái an toàn `jwt-edge-verify` với bộ 3 quyền WASI 0.2 cơ bản (`monotonic-clock`, `wall-clock`, `logging`).
3. **3 nút tiêm lỗi nhanh toàn đội ở góc dưới phải khung 3D:** `Healthy Fleet`, `Rogue Spin-Loop`, `OOB Escape Probe`.

---

## 5. Bốn Phân Hệ Kiểm Chứng Chuyên Sâu / Deep Workbench Labs

### Lab 01 — `Fuel & Linear Memory` (Phím `1`)
- **Chọn Target Chamber & Workload Profile:** Chuyển giữa 6 hồ sơ thực tế (`jwt-edge-verify`, `image-webp-resize`, `graphql-query-filter`, `ab-feature-router`, `rogue-infinite-loop`, `oob-buffer-escape`).
- **Thanh trượt kiểm soát:**
  - `Fuel Gas Ceiling`: `5,000..160,000` (engine hỗ trợ `1,000..500,000`).
  - `Epoch Interruption Tick`: `50..2,000 us` (engine hỗ trợ `50..5,000 us`).
  - `Initial Linear Pages` (`64 KiB`/trang), `Max Ceiling (pages)`, và `Simulate memory.grow(delta)` (quan sát mã trả về `previousPages` khi hợp lệ hoặc `-1` sentinel khi vượt trần/âm).
- **Thử nghiệm bẫy `PROT_NONE` OOB:** Dùng thanh trượt `Memory Probe Offset (bytes)` hoặc 3 nút thử nhanh:
  - **`In-Bounds Heap`:** Truy cập hợp lệ trong heap (`SafeInBounds`, `trapCode = NONE`).
  - **`Strike PROT_NONE`:** Đâm vào dải `[allocatedBytes .. allocatedBytes + 65,535]` -> kích hoạt `GuardPageTrap` (`WASM_TRAP_MEMORY_OOB_GUARD`).
  - **`Exceed 4 GiB`:** Vượt quá rào ảo tĩnh -> kích hoạt `VirtualSandboxBoundaryTrap` (`WASM_TRAP_VIRTUAL_BOUNDARY_OOB`).
- **Đồ thị SVG & Nhật ký điểm kiểm soát:** Theo dõi đường cong đốt gas theo bước (`INSTANTIATE_COW`, `EXEC_BLOCK`, `WIT_HOST_CALL`, `OOB_GUARD_TRAP`, `FUEL_PREEMPT_TRAP`, `RETURN_OK`) và bản đồ trực quan các ô trang `64 KiB` kèm ô sọc đỏ `PROT_NONE 64 KiB GUARD`.

### Lab 02 — `WIT Capability Matrix` (Phím `2`)
- **3 Bộ cấu hình mẫu:** `Pure Compute (0)` (0 quyền, `Isolation Score = 100`, Grade `A+`), `Standard Edge (6)` (6 giao diện WASI 0.2 an toàn, mặt nạ `0x03F`), và `Hostile Probe` (thử yêu cầu các giao diện nguy hiểm bị chặn cứng).
- **Bảng 10-Bit Least-Privilege Capability Bitmap:** Quan sát từng bit `MONO`, `WALL`, `HTTP`, `KV`, `RNG`, `LOG` (nhóm an toàn `0x03F`) và `FS!`, `TCP!`, `EXEC!`, `IPC!` (nhóm chặn cứng `0x3C0`). Bấm `Grant`/`Revoke` trên 6 quyền an toàn hoặc bấm `Probe Escape` trên 4 quyền bị chặn cứng để thấy bất biến **ZERO CRITICAL LEAKAGE** luôn được bảo toàn (`grantedBitmask & 0x3C0 === 0`), trong khi điểm cách ly ghi nhận phạt vi phạm (`HardBlockedViolation`).
- **Kiểm toán Canonical ABI Call Audit & TLS 1.3 Egress Allowlist:** Xác minh từng cuộc gọi của workload hiện tại và danh sách đích HTTPS được ghim sẵn.

### Lab 03 — `Cold-Start Benchmark` (Phím `3`)
- Điều chỉnh **`Concurrent Tenants`** (`1..1,000`), **`Wasm Binary Size (KiB)`** (`16..4,096`), và bật/tắt **`CoW Memory Snapshot` (`ENABLED (CoW)` vs `DISABLED (Cold AOT)`)**.
- Đọc ngay hệ số tăng tốc so với Firecracker (`VS FIRECRACKER`), so với OCI Container (`VS OCI CONTAINER`), lượng RAM tiết kiệm (`RAM SAVED VS OCI`), huy hiệu `TARGET MET < 0.45ms`, biểu đồ thanh thang log P50/P99 và bảng mật độ tối đa trên mỗi nút `16 GiB`.

### Lab 04 — `WIT / TOML & A4 Audit` (Phím `4`)
- Nhập `WIT Namespace` (mặc định `aegis-edge`), xem mã băm **`Config SHA-256 Digest`** cập nhật xác định theo thời gian thực.
- Chuyển đổi 3 định dạng xuất: **`world.wit`** (`WASI 0.2.0`), **`wasmtime.toml`** (cấu hình production Wasmtime), và **`policy.json`** (`aegis-wasm.policy.v3`).
- Bấm **`Copy`**, **`Download`**, hoặc **`A4 Audit PDF`** (sử dụng `@media print` định dạng trắng-đen sạch cho bản in kiểm toán).

---

## 6. Bảng Phím Tắt Nhanh / Keyboard Shortcuts

| Phím / Key | Chức năng / Action |
| :--- | :--- |
| `1` – `4` | Chuyển nhanh 4 phân hệ Workbench (`Fuel`, `WIT Matrix`, `Cold-Start`, `Export`) |
| `Space` | Tạm dừng / Tiếp tục chuyển động 3D và chu kỳ tự động Living Ops |
| `R` | Đặt lại góc nhìn camera về `Corridor Hero` và tắt `Cutaway` |
| `L` | Chuyển đổi nhanh ngôn ngữ hiển thị `EN` / `VI` |
| `?` | Bật / Tắt bảng chú giải phím tắt |
| `Escape` | Đóng bảng phím tắt hoặc trình đọc Tài Liệu Dự Án (`Docs & Tech`) |

*(Lưu ý: Mọi phím tắt đều tự động bỏ qua khi con trỏ đang nhập liệu trong ô `input`, `select`, `textarea` hoặc khi hộp thoại Tài Liệu đang mở.)*
