# 03. Công Nghệ Bên Trong / Tech Stack & Architecture — VANGUARD v6.0

> Kiến trúc kỹ thuật đầy đủ của monorepo `vanguard-fitness`: ngăn xếp công nghệ theo đúng `package.json` và `.NET 10` backend, phân rã mô-đun, hệ thống shader GLSL/PBR/PMREM, chiến lược giữ `60 FPS` trên GPU thực & chống lag SwiftShader (0 PointLights), khóa nguyên tử backend và bảo mật OWASP Strict CSP.

---

## 1. Ngăn Xếp Công Nghệ Thực Tế / Exact Tech Stack Versions

### Frontend & 3D Graphics (`package.json` + `tsconfig.app.json`)

| Thành Phần / Package | Phiên Bản Thực Tế / Exact Version | Vai Trò Trong Hệ Thống / Engineering Purpose |
| --- | --- | --- |
| `react` / `react-dom` | `19.0.0` | Kiến trúc UI khai báo, `React.lazy`, `Suspense`, `createPortal`. |
| `typescript` | `~5.7.2` | Kiểm tra kiểu nghiêm ngặt (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`). |
| `three` / `@types/three` | `^0.187.0` | Engine đồ họa 3D WebGL2, PBR, PMREM, custom GLSL `ShaderMaterial`, `InstancedMesh`, `Raycaster`. |
| `vite` / `@vitejs/plugin-react` | `^6.2.0` / `^4.3.4` | Build system ESM, `manualChunks` code-splitting và import tài liệu `?raw`. |
| `tailwindcss` / `@tailwindcss/vite` | `^4.0.9` | Hệ thống CSS utility v4 kết hợp biến thiết kế `--vg-*` cho Obsidian Lab & Clinical Daylight. |
| `vitest` | `^3.0.7` | Framework kiểm thử đơn vị & đối soát `golden_vectors.json` trên môi trường Node. |

### Backend & Hạ Tầng (`backend/Directory.Build.props`, `docker-compose.yml`, `nginx.conf`, `.github/workflows/ci-and-deploy.yml`)

| Thành Phần / Stack Layer | Phiên Bản / Cấu Hình Thực Tế | Vai Trò Trong Hệ Thống / Engineering Purpose |
| --- | --- | --- |
| `.NET 10` (`Vanguard.Api`, `Vanguard.Domain`) | `net10.0`, `Nullable=enable`, `TreatWarningsAsErrors=true`, `EnforceCodeStyleInBuild=true` | Minimal API chuẩn Clean Architecture, khóa đặt chỗ nguyên tử và đồng nhất công thức khoa học thể thao. |
| `PostgreSQL` & `Redis` (`docker-compose.yml`) | `postgres:16-alpine` (`:5432`) & `redis:7-alpine` (`:6379`, AOF enabled) | Hạ tầng lưu trữ sổ cái đặt chỗ / idempotency và phân tán lock đa replica khi chạy Docker Compose. |
| `Nginx` Reverse Proxy (`nginx.conf`) | `nginx` `:80 -> :3000`, `gzip`, immutable `/assets/` (`1y`) | Phục vụ SPA tĩnh, ủy quyền `/api/` & `/health` tới `http://api:8080`, áp đặt header bảo mật OWASP. |
| `GitHub Actions` CI/CD | Node `22`, `npm ci`, `npm test`, `npm run build`, `deploy-pages@v4` | Tự động kiểm thử, build sản xuất, tạo SPA `404.html` fallback và phát hành GitHub Pages. |

---

## 2. Kiến Trúc Phân Tầng Mô-Đun / Modular Architecture Breakdown

```text
vanguard-fitness/
  src/
    engines/                  # Pure, zero-DOM deterministic sports-science & runtime math
      bioAthlete3dEngine.ts   # Karvonen HRR, SmO2, 5-system activation, sinusoidal gait kinematics
      sportsScienceEngine.ts  # 4-modality pose & GRF solver, EWMA ACWR (7d/28d), ACSM VO2 & Fat/CHO crossover
      coachActivityDirector.ts# 4-phase Living World choreography state machine (warmup/sprint/lift/recovery)
      readinessEngine.ts      # Tanaka MaxHR, Uth-Sorensen VO2max, LT1/LT2 lactate, 80/20 split, HRV prescription
      metabolic.ts            # Mifflin-St Jeor BMR, 5-tier TDEE, macro/electrolyte dosing, 12W trajectory
      periodizationEngine.ts  # 12W 3-mesocycle generator, W4/W8/W12 deloads, MAX_SAFE_ACWR = 1.35 guard
      timetable.ts            # Studio class capacity, FIFO waitlist transitions, PT weighted matcher
      membership.ts           # Tier quoting (VND/USD), 20% annual discount, Techcombank VietQR builder
      apiClient.ts            # Zero-error LIVE API | DETERMINISTIC TWIN resolver + 201/202/409 session lock
      studioRuntime.ts        # Clamped dt, exponential smoothing, FPS tracker, keyboard guardrails
    graphics/                 # Real-time Three.js WebGL2 rendering & procedural asset pipeline
      studioStageRuntime.ts   # Dual-tier GPU/SwiftShader runtime, WebGL2 fenceSync, tvt:pause-bg-webgl
      bioLabSceneBuilder.ts   # Obsidian Lab stage, 8-camera Vicon truss, 4.8 C cryo basin, bio-athlete rig
      livingPerformanceActors.ts # Sculpted 3D Coach, Telemetry Stand, Mocap Arcs, Pressure Rings, Pace Drone
      bioLabShaders.ts        # SubsurfaceDermalTissueGLSL & ForcePlatePressureGLSL
      glslShaderLibrary.ts    # CausticWaterGLSL, VolumetricFieldGLSL, WaterFresnel, AtmosphericSky shaders
      proceduralPbrFoundry.ts # 19 procedural GPU textures (0 external CDNs) + DisposableRegistry
      proceduralPmrem.ts      # Cached ObsidianLabPMREM & ClinicalDaylightPMREM cubemaps
    components/               # Persistent A2 workbench + React.lazy deep labs + ProjectDocsDrawer
  backend/
    src/Vanguard.Domain/      # Domain models & services (AtomicClassBookingService, ReadinessZonesService, ...)
    src/Vanguard.Api/         # .NET 10 Minimal API endpoints & RFC 7807 ProblemDetails
    tests/Vanguard.Api.Tests/ # xUnit concurrency, readiness, metabolic & golden_vectors parity tests
  tests/
    golden_vectors.json       # Cross-language verification contract (tolerance = 0.001)
  docs/                       # 4 standalone bilingual docs + ADR-001, ADR-002, openapi.yaml
```

### Bề Mặt REST API `.NET 10` (`backend/src/Vanguard.Api/Program.cs`)
- `GET /health` — Trạng thái dịch vụ `vanguard-api` (`v6.0.0`), phiên bản `.NET` runtime và số lớp hoạt động.
- `GET /api/v1/classes` & `GET /api/v1/classes/{classId}` — Lịch lớp theo thời gian thực (`enrolledCount`, `remainingSpots`, `waitlistCount`) và hàng chờ FIFO có thứ tự.
- `POST /api/v1/classes/{classId}/book` — Bắt buộc header `Idempotency-Key`; trả `201 Created` (`CONFIRMED`), `202 Accepted` (`WAITLISTED`), `200 OK` + header `Idempotency-Replayed: true` khi gửi lại cùng khóa, hoặc `409 Conflict` theo RFC 7807.
- `DELETE /api/v1/classes/{classId}/bookings/{bookingId}` — Hủy suất nguyên tử và tự động thăng hạng vị trí `#1` hàng chờ FIFO.
- `POST /api/v1/metabolic/analyze`, `POST /api/v1/metabolic/readiness-zones`, `POST /api/v1/biomechanics/evaluate` — Khớp bit-exact với bộ engine TypeScript phía trình duyệt.

### Kiến Trúc Zero-Error `LIVE API | DETERMINISTIC TWIN` (`src/engines/apiClient.ts`)
- Khi triển khai trên GitHub Pages tĩnh hoặc preview cục bộ, `resolveApiMode()` mặc định chọn `deterministic-twin` và **tuyệt đối không** bắn mù các yêu cầu `fetch('http://localhost:...')` gây lỗi `ERR_CONNECTION_REFUSED` hoặc vi phạm CSP `connect-src`.
- Khi chạy sau Nginx reverse proxy với `?api=live` hoặc `VITE_LIVE_API=true`, client gọi same-origin `/api/v1/*` và tự động fallback sạch sang Deterministic Twin nếu mất kết nối.
- Mọi công thức cốt lõi (Karvonen HRR, LT1/LT2 Lactate, EWMA ACWR, ACSM Running VO2, Peak GRF) được khóa đồng bộ bởi bộ kiểm thử chung `tests/golden_vectors.json` (`tolerance = 0.001`) chạy trên cả **Vitest** (`goldenVectors.test.ts`) và **xUnit** (`GoldenVectorsParityTests.cs`).

---

## 3. Đồ Họa 3D Thực Chiến, GLSL Shaders & Quy Trình PBR/PMREM

1. **Custom GLSL Shaders (`bioLabShaders.ts` & `glslShaderLibrary.ts`)**:
   - **`SubsurfaceDermalTissueGLSL`**: Mô hình khuếch tán mềm Burley wrap-diffuse, phản xạ vi diện GGX dọc thớ cơ (`vUv.y` striations không gây sọc răng cưa), truyền quang **Beer-Lambert** mô phỏng hấp thụ hemoglobin/myoglobin theo độ sâu góc nhìn, sóng xung điện cơ `EMG` lan truyền dọc bó cơ và cảnh báo ruby khi `uStressAlert > 0.5`.
   - **`ForcePlatePressureGLSL`**: Tổng hợp 4 hàm Gaussian cho gót, vòm, xương bàn và ngón cái của cả hai bàn chân theo `uLeftLoad` / `uRightLoad` / `uLeftHeelBias`, vẽ đường đồng mức áp suất, chấm tâm áp lực (`CoP`) và vòng sóng xung kích GRF.
   - **`CausticWaterGLSL` & `VolumetricFieldGLSL`**: Tạo tia khúc xạ đáy bể lạnh `4.8°C` và hiệu ứng hào quang quang học đơn lượt (`single-pass HDR GLSL glow`) giúp đồng nhất thị giác giữa GPU phần cứng và SwiftShader mà không cần đa lượt bloom nặng.
2. **Procedural PBR Foundry & Pre-Baked PMREM (`proceduralPbrFoundry.ts`, `proceduralPmrem.ts`)**:
   - Sinh hoàn toàn bằng thuật toán **19 kết cấu GPU độc nhất** (`anodized-obsidian`, `brushed-titanium`, `walnut-slat`, `forged-carbon twill`, `architectural-concrete`) kèm normal/roughness/metalness maps, **0 phụ thuộc CDN ảnh ngoài**.
   - Dùng `MeshStandardMaterial` thuần túy (không lạm dụng `MeshPhysicalMaterial` clearcoat nặng, chặn biên `normalScale <= 0.22`).
   - Dựng sẵn 2 cubemap môi trường `ObsidianLabPMREM` và `ClinicalDaylightPMREM` đúng 1 lần lúc khởi tạo để đổi chủ đề sáng/tối tốn `0ms` rebuild.
   - Mọi geometry, material và texture đều đăng ký qua `DisposableRegistry` đảm bảo giải phóng bộ nhớ WebGL 100% khi unmount (`disposed: true`).

---

## 4. Chiến Lược 60 FPS Hardware GPU & Chống Lag SwiftShader (`studioStageRuntime.ts`)

| Kỹ Thuật Tối Ưu / Optimization Strategy | Cơ Chế Triển Khai Thực Tế / Concrete Implementation | Tác Động / Performance Impact |
| --- | --- | --- |
| **ZERO `PointLight` Architecture** | Toàn bộ cảnh 3D dùng duy nhất `1 HemisphereLight` + `3 DirectionalLight` (`keyLight`, `rimLight`, `warmFill`); **0 `PointLight`** trong cả `bioLabSceneBuilder.ts` lẫn `livingPerformanceActors.ts`. Các nguồn phát sáng trang trí dùng vật liệu emissive/GLSL. | Triệt tiêu phép tính suy giảm khoảng cách điểm sáng trên mỗi pixel, tránh nghẽn CPU khi rasterize bằng SwiftShader. |
| **Dual-Tier Auto-Detection** | `detectRenderTier()` kiểm tra `WEBGL_debug_renderer_info` theo biểu thức nhận diện `swiftshader/llvmpipe/softpipe/mesa`. `high-gpu` chạy uncapped `60 FPS`, `PCFSoftShadowMap 2048`, DPR trần `1.5` (`1.25` trên iGPU). `balanced-swiftshader` chạy `PCFShadowMap 512`, `shadowMap.autoUpdate = false` (chỉ bake khi gọi `invalidateShadows()`), DPR `<= 1.0`, giãn nhịp nộp lệnh `145ms`. | Ngăn hoàn toàn hiện tượng ứ hàng đợi lệnh GPU Chromium trên headless CI và máy cấu hình thấp. |
| **WebGL2 Non-Blocking `fenceSync`** | Mỗi khung hình gắn `gl.fenceSync(SYNC_GPU_COMMANDS_COMPLETE, 0)` và kiểm tra không chặn `clientWaitSync(..., 0, 0)` với trần hết hạn `160ms` trước khi vẽ khung kế tiếp. | Chặn GPU queue pile-up mà không làm đứng main thread JS. |
| **Zero-Allocation rAF Scratch Pool** | Cấp phát duy nhất 1 lần `StageScratchPool` (`vec3A..D`, `vec2A..B`, `mat4A..B`, `quatA`, `colorA..B`, `raycaster`) và các biến scratch trong `livingPerformanceActors.ts` ngoài vòng lặp `requestAnimationFrame`. | `0` cấp phát rác GC mỗi khung hình, ổn định frame-time `16.6ms`. |
| **Lifecycle & Modal GPU Pause** | Dừng hoàn toàn rAF khi ẩn tab (`visibilitychange`), cuộn khỏi khung nhìn (`IntersectionObserver threshold: 0.05`), nhường băng thông `220ms` khi cuộn chuột (`handleScrollBurst`), và dừng tức thì khi nhận sự kiện `tvt:pause-bg-webgl` từ `ProjectDocsDrawer`. | `0%` tải GPU khi người dùng đọc tài liệu hoặc làm việc ở các lab phía dưới. |
| **Draw-Call Batching & Adaptive Step-Down** | Gom tĩnh bằng `mergeGeometries` và nhân bản bằng `InstancedMesh` (8 camera Vicon, 16 thanh giàn truss, 36 vạch thước đo góc, 12 mũi tên pacing, 8 nút mocap). Nếu `frameMsEma > 24ms` trong 6 khung liên tiếp trên `high-gpu`, `stepDownHardwareQuality()` tự động tắt `shadowMap.autoUpdate` và giảm `hwDprScale` (`0.85 -> 0.72`). | Giữ số lượng draw call gọn nhẹ và tự phục hồi khung hình mượt trên laptop văn phòng. |
| **Vite Code-Splitting & Decoupled State** | `vite.config.ts` tách `manualChunks` thành `three`, `react`, `graphics-aaa`, `workbench-deep`, `engines`; toàn bộ lab phía dưới và `ProjectDocsDrawer` tải qua `React.lazy`. Bộ điều phối Living World cập nhật ở tần số `4Hz` (`250ms`), còn vòng rAF đọc qua `propsRef` không gây React re-render ở `60Hz`. | Giảm mạnh thời gian tải ban đầu (FCP/TTI) và loại bỏ hoàn toàn áp lực reconcile DOM. |

---

## 5. Khóa Đồng Thời Backend & Bảo Mật OWASP Strict CSP

### 5.1 Fine-Grained Atomic Lock & FIFO Waitlist (`AtomicClassBookingService.cs`)
- Mỗi `classId` sở hữu một `ClassBucket` độc lập trong `ConcurrentDictionary<string, ClassBucket>` với khóa riêng `SemaphoreSlim(1, 1)` (`Gate`), giúp các lớp khác nhau xử lý song song không chặn lẫn nhau.
- Khóa chống trùng lặp `Idempotency-Key` băm SHA-256 dấu vân tay payload để trả lại đúng bản ghi ban đầu khi mạng thử lại (`Idempotency-Replayed: true`), đồng thời phát hiện xung đột payload nếu tái sử dụng cùng khóa cho dữ liệu khác.
- Khi hủy một suất `CONFIRMED`, hệ thống tự động rút vị trí đầu tiên khỏi `WaitlistQueue`, nâng trạng thái lên `CONFIRMED` và đánh lại số thứ tự hàng chờ ngay trong cùng phạm vi lock nguyên tử.

### 5.2 Bảo Mật Trình Duyệt Chuẩn OWASP (`index.html` & `nginx.conf`)
- **Strict Content-Security-Policy**:
  `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://img.vietqr.io; connect-src 'self' data: blob:; object-src 'none'; base-uri 'self';`
- **Hardened HTTP Headers (`nginx.conf`)**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Zero-XSS Rendering**: Không dùng `dangerouslySetInnerHTML`, `innerHTML` hay `eval` ở bất kỳ thành phần nào kể cả bộ đọc Markdown tương tác `ProjectDocsDrawer.tsx`.
