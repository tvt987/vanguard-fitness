# 01. Tổng Quan Dự Án / Project Overview — VANGUARD v6.0

> **Obsidian Olympic Biomechanics & Sports-Science Lab** — Full-Stack `.NET 10` Clean Architecture + React 19 + Three.js GLSL Real-Time Bio-Kinetic Digital Twin engineered by **TVT Studio (Truong Van Tinh)**.

---

## 1. Bài Toán Thực Tế / Real-World Domain Problem

### Tiếng Việt
Các câu lạc bộ thể thao hiệu suất cao (kiểu Equinox kết hợp cảm biến sinh học WHOOP) và trung tâm khoa học thể thao đối mặt với bốn điểm nghẽn nghiêm trọng trong vận hành thực tế:

1. **Mù thông số sinh cơ học theo thời gian thực**: Vận động viên thường tập dựa trên cảm tính thay vì nhìn thấy trực tiếp phản ứng phân bố áp lực bàn chân (Plantar Pressure), lực phản lực mặt đất (GRF), độ bão hòa oxy cơ bắp (`SmO2`) và mô-men xoắn khớp (`Hip / Knee / Ankle Torque`) khi thay đổi công suất (`100W - 420W`).
2. **Rủi ro chấn thương do quá tải ẩn (Overtraining & ACWR Spike)**: Việc tăng đột ngột tải cấp tính 7 ngày so với tải nền mạn tính 28 ngày (`ACWR > 1.50`) gây tổn thương gân Achilles và khớp bánh chè, nhưng phần lớn ứng dụng thể hình không có cơ chế cảnh báo sớm theo mô hình **EWMA ACWR (Williams et al., 2017)** gắn liền với biến thiên nhịp tim tự chủ (`HRV rMSSD`).
3. **Sai lệch ngưỡng chuyển hóa & vùng nhịp tim**: Công thức `220 - Age` truyền thống tạo sai số lớn cho vận động viên sức bền; cần mô hình dự trữ nhịp tim **Karvonen HRR (Z1-Z5)** chuẩn hóa theo **Tanaka MaxHR (`208 - 0.7 * Age`)**, đường cong **Blood Lactate LT1 (`2.0 mmol/L`) / LT2 (`4.0 mmol/L`)**, và phương trình nhiệt lượng gián tiếp **ACSM Running VO2** kèm điểm giao cắt chất nền **Fat/CHO Crossover**.
4. **Xung đột đặt chỗ lớp học giờ cao điểm (Race Condition & Double-Booking)**: Khi nhiều hội viên đồng thời đặt suất cuối cùng của các lớp HIIT Lab, Reformer Pilates hoặc Cryo Recovery, hệ thống CRUD thông thường dễ xảy ra vượt trần sĩ số (`overbooking`) hoặc bỏ sót thăng hạng danh sách chờ (`FIFO waitlist`).

### English
High-performance athletic clubs and sports-science laboratories face four recurring operational and physiological bottlenecks:

1. **Opaque Real-Time Biomechanics**: Athletes lack an integrated spatial twin that correlates mechanical output (`100W - 420W`), bilateral plantar pressure distribution, Ground Reaction Forces (`GRF` in `BW` and Newtons), muscle oxygenation (`SmO2`), and inverse-dynamics joint torques (`Hip / Knee / Ankle Nm`) in a single live viewport.
2. **Silent Overtraining & Tendon Overload**: Sudden 7-day acute workload spikes relative to the 28-day chronic baseline (`ACWR > 1.50`) drive patellofemoral and Achilles tendon injuries when training tools lack automated **EWMA ACWR** guards coupled with autonomic **HRV (`rMSSD`)** suppression checks.
3. **Imprecise Metabolic & Threshold Prescription**: Generic heart-rate calculators misclassify aerobic (`LT1 = 2.0 mmol/L`) and anaerobic (`LT2 = 4.0 mmol/L`) turnpoints, leading athletes into chronic "gray zone" fatigue instead of polarized **Seiler 80/20** conditioning.
4. **High-Concurrency Studio Seat Races**: Peak-hour bookings for capped studio sessions risk race-condition overbooking, duplicate charges on retries, and broken FIFO waitlist promotions unless protected by fine-grained atomic locks and idempotency ledgers.

---

## 2. Mục Tiêu Hệ thống / System Goals

| Trụ Cột / Pillar | Mục Tiêu Kỹ Thuật / Engineering Objective | Tiêu Chuẩn Nghiệm Thu / Verification Standard |
| --- | --- | --- |
| **3D Bio-Kinetic Twin** | Mô phỏng giải phẫu 3D thời gian thực với 4 bài tập vận động và 5 nhóm cơ có thể click chọn trực tiếp (`3D Raycast Pick`). | `60 FPS` trên Hardware GPU, chế độ chống lag `balanced-swiftshader`, **0 PointLights**. |
| **Living World Lab** | Sân khấu phòng lab sống động có HLV Sinh Cơ Học 3D, trạm đo Vicon 240Hz và drone đồng tốc chạy theo chu trình 4 pha tự động. | Tự động luân chuyển `8.5s/pha`, hỗ trợ chọn pha thủ công và dừng/tiếp tục không giật khung hình. |
| **Sports-Science Parity** | Đồng nhất công thức toán học tuyệt đối giữa TypeScript Frontend (`Deterministic Twin`) và `.NET 10` Backend (`Vanguard.Api`). | Khớp vector chuẩn `tests/golden_vectors.json` với sai số `<= 0.001` trên cả Vitest và xUnit. |
| **Atomic Studio Ops** | Đặt chỗ nguyên tử cho từng lớp học, chống lặp yêu cầu bằng `Idempotency-Key` SHA-256 và tự động đôn danh sách chờ FIFO. | Đua 10 luồng đồng thời (`Task.WhenAll`) cho 1 suất cuối: đúng `1 x 201 Created` và `9 x 202 Accepted`. |
| **Zero-Error Deployment** | Chạy mượt cả chế độ tĩnh GitHub Pages (`DETERMINISTIC TWIN`) lẫn Docker Compose full-stack (`LIVE API` qua `/api/v1/*`). | `0` console error, `0` page error, `0px` tràn ngang desktop (`1440x900`) & mobile (`390x844`). |

---

## 3. Các Năng Lực Nổi Bật / Flagship Capabilities

### 3.1 Obsidian 3D Bio-Lab Workbench (`BioLabWorkbench.tsx` + `BioAthlete3DStage.tsx`)
- **Mô hình VĐV Giải Phẫu GLSL (`SubsurfaceDermalTissueGLSL`)**: Hiển thị sóng kích hoạt điện cơ (`EMG`), độ bão hòa oxy cơ bắp (`SmO2`) và tín hiệu tích tụ lactate theo 5 vùng cơ thể (`Heart & Lungs`, `Core Axis`, `Quadriceps`, `Hamstrings`, `Calves / Achilles`), tự động nhấp nháy cảnh báo đỏ ruby khi `ACWR > 1.50`.
- **4 Chế Độ Vận Động Sinh Cơ Học (`sportsScienceEngine.ts`)**: `Sprint / Gait Lab`, `Barbell Squat` (tải thanh đòn `110 kg`), `Kettlebell Hinge` (`32 kg`), và `Countermovement Jump (CMJ)` với đầy đủ pha nhún, đẩy ba khớp, bay trên không và tiếp đất.
- **Bàn Đo Lực Phát Sáng (`ForcePlatePressureGLSL`)**: Bản đồ nhiệt áp lực gan bàn chân 2 bên (gót, vòm, bàn chân trước, ngón cái), chấm tâm áp lực (`CoP`), sóng xung kích GRF và mũi tên vector lực phản lực 3D.
- **Bể Ngâm Lạnh Đá Bazan `4.8°C` (`CausticWaterGLSL`)**: Tích hợp bể phục hồi lạnh chuẩn Thụy Sĩ với mặt nước khúc xạ caustics thời gian thực, đèn LED dưới nước, bậc gỗ óc chó và màn hình LCD chiller `4.8°C ACTIVE`.

### 3.2 Hệ Sinh Thái Phòng Lab Khoa Học Thể Thao Chuyên Sâu (Below-the-Fold Lazy Labs)
- **Performance Readiness & Lactate Lab (`readinessEngine.ts`)**: Vùng nhịp tim Karvonen `Z1-Z5`, `VO2 Max` theo Uth-Sorensen kèm bách phân vị theo tuổi, đường cong Blood Lactate tương tác `LT1/LT2`, phân bổ phân cực Seiler `80/20`, chấm điểm sẵn sàng tổng hợp `0-100` (`GREEN / AMBER / RED`), biểu đồ 7 ngày HRV/ACWR và xuất `.CSV` chuẩn UTF-8 BOM.
- **Metabolic & Calorimetry Lab (`metabolic.ts` + `PhysiologyDrawer.tsx`)**: Phương trình **Mifflin-St Jeor** BMR, hệ số TDEE 5 cấp (`1.2 - 1.9`), chia tỷ lệ Macro Protein/Carb/Fat, định lượng nước và điện giải Natri, mô phỏng biến thiên cân nặng/khối cơ 12 tuần và mô hình **ACSM Running VO2 + Brooks-Mercier Fat/CHO Crossover**.
- **12-Week Periodization Builder (`periodizationEngine.ts`)**: Sinh giáo án 3 chu kỳ (`Accumulation -> Intensification -> Peak & Deload`) cho 4 mục tiêu (`Hypertrophy Volume`, `Powerlifting Peaking`, `HYROX Hybrid`, `Executive Recomp`), tự động giảm tải tuần W4/W8/W12, giới hạn an toàn `MAX_SAFE_ACWR = 1.35` và làm tròn mức tạ bước `2.5 kg`.
- **Studio Timetable, PT Matcher & VietQR Membership (`timetable.ts` + `membership.ts`)**: Lịch lớp 4 bộ môn (`HIIT Lab`, `Reformer Pilates`, `Strength Barbell`, `Cryo Recovery`), khóa suất/hàng chờ FIFO, xuất lịch `.ics`, ghép đôi HLV cá nhân theo trọng số mục tiêu, báo giá hội viên `VNĐ / USD`, thanh toán **Techcombank VietQR** và bản in **A4 Blueprint Sheet**.

---

## 4. Hệ Thống Nhân Vật Sống 3D / Living World 3D Actors

Được kiến trúc tại `src/graphics/livingPerformanceActors.ts` và điều phối bởi máy trạng thái thuần túy `src/engines/coachActivityDirector.ts`:

| Thực Thể 3D / Living 3D Actor | Vai Trò Trong Không Gian / Spatial & Behavioral Role | Chuyển Động & Phản Ứng / Choreography Coupling |
| --- | --- | --- |
| **Sports Biomechanics Coach** | HLV sinh cơ học 3D đứng bục trái (`x = -1.04, z = -0.42`) mặc áo khoác thể thao Obsidian-Crimson, đeo đồng hồ bấm giờ titan trước ngực, tay trái cầm bảng telemetry phát sáng, tay phải cầm đồng hồ tách vòng kỹ thuật số. | 4 tư thế mượt theo exponential lerp: `tablet_scan`, `sprint_timing`, `console_check`, `approval_recovery` kèm nhịp thở lồng ngực và xoay đầu theo dõi VĐV. |
| **Motion-Capture Telemetry Stand** | Trạm đo động học đặt tại `(-0.54, 0, -1.42)` gồm cột carbon, dải LED sống lưng, đầu cảm biến quang học và màn hình độ phân giải `512x320`. | Tự động chuyển đổi giữa 4 kết cấu màn hình chuyên biệt (`MOCAP CALIBRATION`, `VO2 MAX SPRINT`, `FORCE-PLATE PEAK LOAD`, `HRV RECOVERY PR LOG`). |
| **Joint Trajectory Arcs & Optical Nodes** | 4 đường cong `CatmullRomCurve3` và `8` nút quang học `InstancedMesh` bám quanh biên độ khớp tay/chân VĐV. | Độ sáng và tốc độ chạy nút quang học biến thiên trực tiếp theo `pacingSpeed` và `arcIntensity` của pha hiện tại. |
| **Concentric Force-Plate Pressure Rings** | 3 vòng áp lực đồng tâm dưới sàn + 1 vòng quét hiệu chuẩn (`sweepRingMesh`). | Co giãn theo xung nhịp `ringPulseRate` và gia tốc cộng hưởng khi `peakGrfBw > 2.0 BW`. |
| **Floor Pacing Chevron Strips** | 12 mũi tên dẫn tốc `InstancedMesh` dọc 2 bên băng chạy (`1 draw call` duy nhất). | Trượt dọc trục Z với vận tốc tỷ lệ thuận công suất VĐV và pha tập luyện. |
| **Overhead VO2 Biometric Halo Ring** | Vòng hào quang sinh trắc học 4 phân đoạn + 12 vạch chia độ treo tại `y = 2.26m` ngay dưới giàn Vicon 8 camera. | Xoay hai chiều đồng bộ tốc độ `haloSpinSpeed` và nhịp thở `VO2`. |
| **Autonomous Recovery / Pace Drone** | Drone đồng tốc & mang khoang lạnh cryo bay quanh góc phải (`x = 0.96`) với 2 cánh quạt quay ngược chiều và nón quét laser mềm. | Bay quỹ đạo elip điều chỉnh cao độ `1.66m - 1.98m` theo 4 pha huấn luyện. |

---

## 5. Giá Trị Kinh Doanh & ROI Kỹ Thuật / Business & Engineering ROI

- **Tăng tỷ lệ chuyển đổi hội viên cao cấp (Conversion Lift)**: Biến trang giới thiệu phòng gym tĩnh thành phòng thí nghiệm sinh cơ học tương tác nơi khách hàng tự kiểm chứng chỉ số VO2 Max, Lactate LT1/LT2, ACWR và nhận ngay lộ trình tập 12 tuần + mã VietQR thanh toán tại chỗ.
- **Giảm chấn thương & tăng giữ chân hội viên (Retention & Safety ROI)**: Cảnh báo sớm `ACWR > 1.50` và tự động kê đơn xả tải Z2 / ngâm lạnh `4.8°C` bảo vệ vận động viên khỏi gián đoạn tập luyện.
- **Tối ưu chi phí hạ tầng & độ tin cậy vận hành**: Kiến trúc Dual-Mode (`LIVE API` / `DETERMINISTIC TWIN`) cho phép demo không cần server backend tốn phí trên CDN tĩnh, nhưng sẵn sàng mở rộng sản xuất với `.NET 10`, PostgreSQL 16 và Redis 7 qua một lệnh `docker compose up --build`.
- **Trải nghiệm mượt mà đa thiết bị**: Code-splitting giữ entry bundle gọn nhẹ, kết hợp tự động giảm tải WebGL khi đọc tài liệu (`tvt:pause-bg-webgl`) giúp tiết kiệm pin laptop/di động và đạt `0` giật lag.
