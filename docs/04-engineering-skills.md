# 04. Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix — VANGUARD v6.0

> Ma trận năng lực kỹ thuật cấp **Solution Architect & Senior/Master Full-Stack Engineer** được chứng minh trực tiếp qua mã nguồn thực tế, thuật toán, đồ họa thời gian thực và hạ tầng kiểm thử trong dự án `vanguard-fitness`.

---

## 1. Kiến Trúc Hệ Thống & Xử Lý Đồng Thời / Distributed Architecture & Concurrency

| Kỹ Năng / Competency | Áp Dụng Thực Tế Trong Dự Án / Concrete Implementation | Bằng Chứng Mã Nguồn / Codebase Evidence |
| --- | --- | --- |
| **Clean Architecture `.NET 10`** | Tách biệt rõ tầng Domain thuần túy (`Vanguard.Domain`) khỏi HTTP transport (`Vanguard.Api`), áp dụng `Nullable=enable`, `TreatWarningsAsErrors=true`, `EnforceCodeStyleInBuild=true`. | `backend/Directory.Build.props`, `backend/src/Vanguard.Api/Program.cs` |
| **Fine-Grained Concurrency Control** | Thiết kế khóa phân mảnh theo từng `classId` bằng `SemaphoreSlim(1, 1)` trong `ConcurrentDictionary`, đảm bảo 0 overbooking dưới 10 luồng đồng thời (`Task.WhenAll`) nhưng vẫn tối đa hóa thông lượng giữa các lớp độc lập. | `backend/src/Vanguard.Domain/Services/AtomicClassBookingService.cs`, `ClassBookingConcurrencyTests.cs` |
| **Idempotency & FIFO Queue Integrity** | Triển khai `Idempotency-Key` với SHA-256 payload fingerprinting, tiêu đề phản hồi `Idempotency-Replayed`, RFC 7807 `ProblemDetails` và cơ chế đôn hàng chờ FIFO nguyên tử khi hủy chỗ. | `AtomicClassBookingService.cs`, `docs/ADR-001-*.md`, `docs/openapi.yaml` |
| **Dual-Mode Edge Resilience** | Thiết kế chiến lược `LIVE API | DETERMINISTIC TWIN` tự động phát hiện môi trường triển khai, triệt tiêu 100% lỗi mạng/CSP trên static hosting mà vẫn nối thẳng `.NET 10` API sau Nginx khi chạy full-stack. | `src/engines/apiClient.ts`, `nginx.conf`, `docker-compose.yml` |
| **Architecture Decision Governance** | Viết tài liệu quyết định kiến trúc (ADR) và hợp đồng OpenAPI 3.1 đầy đủ trước khi mở rộng tính năng. | `docs/ADR-001-*.md`, `docs/ADR-002-*.md`, `docs/openapi.yaml` |

---

## 2. Toán Học Ứng Dụng & Mô Hình Hóa Khoa Học Thể Thao / Applied Math & Sports Science

| Mô Hình / Mathematical Domain | Công Thức & Kỹ Thuật Hiện Thực / Formulas & Algorithms | Bằng Chứng Mã Nguồn / Codebase Evidence |
| --- | --- | --- |
| **Cardiac & Lactate Physiology** | Công thức **Tanaka MaxHR (`208 - 0.7 * age`)**, dự trữ nhịp tim **Karvonen HRR** 5 vùng không chồng lấn (`Z1-Z5`), ước lượng **Uth-Sorensen VO2 Max (`15.3 * MaxHR / RestingHR`)** với hàm logistic tính bách phân vị, và đường cong **Blood Lactate** hàm mũ khép kín đi chính xác qua `LT1 = 2.0 mmol/L` và `LT2 = 4.0 mmol/L`. | `src/engines/readinessEngine.ts`, `backend/src/Vanguard.Domain/Services/ReadinessZonesService.cs` |
| **EWMA Workload & Injury Guard** | Triển khai chính xác **Williams et al. (2017) EWMA ACWR** (`lambda_a = 2/8 = 0.25`, `lambda_c = 2/29`) theo dõi tải 7 ngày / 28 ngày, tự động kích hoạt `OVERTRAINING` khi `ACWR > 1.50` và áp trần an toàn điểm sẵn sàng sinh lý. | `src/engines/sportsScienceEngine.ts`, `backend/src/Vanguard.Domain/Services/SportsScienceService.cs` |
| **Indirect Calorimetry & Metabolism** | Phương trình **ACSM Running VO2 (`3.5 + 0.2v + 0.9vG`)**, đường cong sigmoid chuyển dịch chất nền **Brooks-Mercier Fat/CHO Crossover**, phương trình **Mifflin-St Jeor BMR/TDEE**, và dự phóng thành phần cơ thể 12 tuần. | `src/engines/sportsScienceEngine.ts`, `src/engines/metabolic.ts` |
| **4-Modality Inverse Kinematics & GRF** | Giải thuật động học thuần hàm cho 4 chuyển động (`Sprint`, `Barbell Squat`, `Kettlebell Hinge`, `CMJ Jump`) tính góc khớp hông/gối/cổ chân, nhịp tim `lub-dub` hai đỉnh Gaussian, bất đối xứng sải chân theo mệt mỏi ACWR, mô-men khớp (`Nm`) và vector lực phản lực 3 chiều (`GRF`). | `src/engines/bioAthlete3dEngine.ts`, `src/engines/sportsScienceEngine.ts` |
| **Cross-Language Numerical Parity** | Chuẩn hóa làm tròn `MidpointRounding.AwayFromZero` giữa C# và TypeScript, đối soát tự động qua 27+ ca vector chuẩn trong `tests/golden_vectors.json` với sai số `<= 0.001`. | `tests/golden_vectors.json`, `goldenVectors.test.ts`, `GoldenVectorsParityTests.cs` |

---

## 3. Đồ Họa 3D Thời Gian Thực & Lập Trình Shader / Real-Time 3D Graphics & Shaders

| Kỹ Năng Đồ Họa / Graphics Skill | Chi Tiết Triển Khai / Technical Execution | Bằng Chứng Mã Nguồn / Codebase Evidence |
| --- | --- | --- |
| **Custom GLSL Fragment Engineering** | Viết tay các shader vật lý-sinh học: Burley wrap-diffuse, specular vi diện GGX, suy giảm quang học Beer-Lambert, sóng xung EMG, bản đồ áp lực bàn chân 4-Gaussian + đường đồng mức và nước khúc xạ caustics bể lạnh `4.8°C`. | `src/graphics/bioLabShaders.ts`, `src/graphics/glslShaderLibrary.ts` |
| **Procedural Geometry & Frenet Frames** | Dựng cơ bắp hình thoi giải phẫu (`makeTaperedMuscleBelly`) từ `CatmullRomCurve3` và hệ trục Frenet với UV dọc thớ cơ; dựng hình HLV 3D biểu cảm bằng `LatheGeometry`, `ExtrudeGeometry`, `TorusGeometry` không phụ thuộc file GLB nặng. | `src/graphics/bioLabSceneBuilder.ts`, `src/graphics/livingPerformanceActors.ts` |
| **Procedural PBR & Cached PMREM** | Tạo 19 kết cấu PBR hoàn toàn bằng thuật toán (normal, roughness, metalness) không cần CDN; dựng trước cubemap IBL cho hai chế độ Obsidian/Daylight để hoán đổi không độ trễ. | `src/graphics/proceduralPbrFoundry.ts`, `src/graphics/proceduralPmrem.ts` |
| **Interactive 3D Raycasting & Camera Rig** | Bắt sự kiện chạm trực tiếp 5 nhóm cơ trên VĐV 3D qua `THREE.Raycaster`, tách biệt cử chỉ click với drag orbit (`dragDist < 7px`), và giảm chấn camera theo hàm mũ độc lập tần số quét (`1 - exp(-k * dt)`). | `src/components/BioAthlete3DStage.tsx`, `src/graphics/studioStageRuntime.ts` |
| **Deterministic Character Choreography** | Thiết kế máy trạng thái biên đạo 4 pha (`warmup_scan`, `peak_sprint`, `power_lift`, `cool_recovery`) tách rời hoàn toàn logic toán khỏi Three.js để kiểm thử đơn vị 100% trong Node. | `src/engines/coachActivityDirector.ts`, `coachActivityDirector.test.ts` |

---

## 4. Kỹ Thuật Hiệu Năng & Anti-Lag Runtime / Performance Engineering

- **Kiến trúc WebGL2 chống nghẽn (`StudioStageRuntime`)**: Kết hợp phân tầng tự động `high-gpu` / `balanced-swiftshader`, `WebGL2 fenceSync` không chặn luồng chính, **0 `PointLight`** trên toàn bộ sân khấu, nhường băng thông khi cuộn trang (`220ms`), tạm dừng hoàn toàn khi ẩn tab/ra khỏi viewport hoặc mở modal (`tvt:pause-bg-webgl`), và tự động hạ cấp chất lượng (`stepDownHardwareQuality`) khi thiết bị yếu quá tải.
- **Tối ưu Draw-Call & Bộ Nhớ GPU**: Áp dụng `InstancedMesh` cho các cụm hình học lặp, gộp mesh tĩnh bằng `mergeGeometries`, dùng `StageScratchPool` triệt tiêu cấp phát rác trong `rAF`, và theo dõi thu hồi 100% tài nguyên WebGL bằng `DisposableRegistry`.
- **Tối ưu Vòng Đời React 19 & Bundle Budget**:
  - Tách chunk thủ công trong `vite.config.ts` (`three`, `react`, `graphics-aaa`, `workbench-deep`, `engines`) kết hợp `React.lazy` cho mọi phòng lab phía dưới và `ProjectDocsDrawer`.
  - Đồng bộ trạng thái vào `propsRef` để vòng vẽ `60Hz` chạy độc lập hoàn toàn với React reconciliation; giới hạn vòng auto-cycle Living World ở `4Hz`.
  - Áp dụng `content-visibility: auto` cho các section dưới nếp gấp và tôn trọng `prefers-reduced-motion`.

---

## 5. UI/UX, Bảo Mật, Kiểm Thử & DevOps / Frontend Craft, Security, QA & CI/CD

| Hạng Mục / Discipline | Năng Lực Thể Hiện / Demonstrated Rigor | Bằng Chứng / Verification Artifact |
| --- | --- | --- |
| **Design System & Accessibility** | Hệ thống token `--vg-*` hai chủ đề (Obsidian Lab / Clinical Daylight) tương phản cao, song ngữ `EN/VI`, đa tiền tệ `VNĐ/USD`, lưu bền vững `localStorage` chịu lỗi, phím tắt toàn cục có bộ lọc input (`shouldIgnoreKeyboardEvent`), chế độ in A4 chuyên biệt (`@media print`). | `src/index.css`, `src/App.tsx`, `src/components/StudioShortcutLegend.tsx`, `PrintableBlueprintSheet.tsx` |
| **Zero-XSS & OWASP Hardening** | Strict CSP khóa `script-src 'self'` và `object-src 'none'`, header chống clickjacking/MIME-sniffing, bộ phân tích Markdown JSX thuần trong `ProjectDocsDrawer.tsx` không dùng `dangerouslySetInnerHTML`, `innerHTML` hay `eval`. | `index.html`, `nginx.conf`, `src/components/ProjectDocsDrawer.tsx` |
| **Automated Multi-Layer Testing** | **10 bộ kiểm thử Vitest** (`152+` test gốc + bộ kiểm thử tài liệu `projectDocs.test.ts`), **4 bộ kiểm thử xUnit `.NET 10`** (concurrency, readiness, metabolic, golden vectors), và kiểm thử thị giác **Playwright** xác minh `0` lỗi console/page và `0px` tràn ngang trên `1440x900` & `390x844`. | `src/engines/__tests__/*.test.ts`, `src/components/__tests__/projectDocs.test.ts`, `backend/tests/Vanguard.Api.Tests/` |
| **Containerization & CI/CD** | Multi-stage Dockerfiles cho cả web & `.NET 10` API, orchestration `docker-compose.yml` có healthcheck cho Postgres/Redis/API, cùng pipeline `.github/workflows/ci-and-deploy.yml` tự động test, build và deploy GitHub Pages. | `Dockerfile`, `backend/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci-and-deploy.yml` |
