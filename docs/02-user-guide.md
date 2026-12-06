# 02. Hướng Dẫn Sử Dụng / User Guide — VANGUARD v6.0

> Hướng dẫn từng bước khai thác toàn bộ phòng thí nghiệm sinh cơ học 3D **Obsidian Bio-Lab**, chu trình huấn luyện **Living World 4 pha**, bộ mô phỏng quá tải **ACWR Load Injector**, bể ngâm lạnh **4.8°C Cryo Basin** và các phòng lab sinh học chuyên sâu.

---

## 1. Khởi Động Nhanh & Thanh Điều Hướng / Quick Orientation & Top Navbar

Thanh điều hướng cố định phía trên (`height: 52px`) cung cấp quyền truy cập nhanh toàn hệ thống:

| Thành Phần / Control | Chức Năng (VI) | Function (EN) |
| --- | --- | --- |
| **VANGUARD v6.0 Brand** | Cuộn mượt về sân khấu 3D Bio-Lab trên cùng (`#top`). | Smoothly returns to the top 3D Bio-Lab Workbench (`#top`). |
| **Section Nav Links** | Nhảy nhanh tới `Readiness`, `Metabolic`, `Periodization`, `Timetable`, `Membership`. | Direct anchors to below-the-fold sports-science labs and booking views. |
| **API Mode Pill** | Hiển thị `DETERMINISTIC TWIN` (mặc định tĩnh không lỗi) hoặc `LIVE API` (khi kích hoạt `?api=live` / `VITE_LIVE_API=true`). | Indicates active execution backend: bit-exact client twin vs live `.NET 10` API. |
| **EN / VI Toggle** | Chuyển đổi toàn bộ giao diện, nhãn giải phẫu, đơn thuốc phục hồi và gợi ý HLV giữa Tiếng Anh và Tiếng Việt. | Switches the entire app, anatomy readouts, and coach cues between EN and VI. |
| **VNĐ / USD Toggle** | Quy đổi tức thì báo giá hội viên và thù lao HLV cá nhân (`1 USD = 25,000 VNĐ`). | Toggles membership and PT rate formatting between VND and USD. |
| **? Hotkey Pill** | Bật/tắt bảng tra cứu phím tắt nhanh Studio. | Opens or dismisses the keyboard shortcut legend overlay. |
| **Obsidian / Daylight** | Chuyển giữa chế độ **Obsidian Lab** (tối) và **Clinical Daylight** (sáng), đồng thời đổi môi trường IBL PMREM 3D trong `0ms`. | Switches dark/light UI tokens and swaps pre-baked 3D PMREM cubemaps instantly. |
| **Docs & Tech** | Mở ngăn đọc tài liệu kỹ thuật 4 phần này và tự động tạm dừng WebGL nền (`0%` GPU). | Launches this 4-tab Engineering Dossier and pauses background WebGL rendering. |

---

## 2. Điều Khiển Sân Khấu 3D & Góc Nhìn Camera / 3D Stage & Camera Presets

### 2.1 Thao Tác Chuột & Chạm Trực Tiếp (Spatial Viewport Controls)
- **Xoay góc nhìn (Orbit)**: Nhấn giữ chuột trái và kéo trên khung hình 3D để xoay quanh VĐV, HLV 3D, trạm đo Vicon và bể lạnh.
- **Thu phóng (Zoom)**: Giữ phím `Ctrl` (hoặc `Cmd` / `Alt`) kết hợp cuộn con lăn chuột để phóng to/thu nhỏ không xung đột với thao tác cuộn trang.
- **Chọn trực tiếp nhóm cơ 3D (`3D Raycast Pick`)**: Rê chuột lên ngực, bụng, đùi trước, đùi sau hoặc bắp chân của VĐV 3D và click chuột trái. Vùng cơ được chọn sẽ phát viền sáng xanh chanh và tự động đồng bộ thông số `EMG`, `SmO2`, `Lactate Clearance`, `Joint Impact (G)` sang ngăn phải.
- **Mở rộng không gian 3D**: Bấm hai nút thu gọn `<` và `>` ở mép trái/phải sân khấu 3D để ẩn tạm cột trái (`220px`) hoặc ngăn phải (`296px`) khi muốn quan sát toàn cảnh màn hình rộng.

### 2.2 Thanh Công Suất, Tua Chu Kỳ & 4 Góc Camera (Bottom Control Dock)
Thanh công cụ phía dưới sân khấu 3D (`height: 56px`) bao gồm 3 cụm điều khiển:

1. **Thanh trượt Công Suất (`POWER`: `100W - 420W`, bước `5W`)**:
   - Kéo từ `100W` (vùng Z1 đốt mỡ, tốc độ `8.5 km/h`) lên `240W` (nhịp độ Z3 hiếu khí) tới `380W - 420W` (nước rút Z5 đỉnh VO2 Max, tốc độ lên tới `22.5 km/h`).
   - Toàn bộ nhịp tim BPM, nồng độ Blood Lactate (`mmol/L`), tần số bước chạy (`cadence spm`), độ sáng mô cơ GLSL và bản đồ áp lực gan bàn chân cập nhật đồng bộ theo thời gian thực.
2. **Trình điều khiển Pha Vận Động (`PLAY / PAUSE` + Scrubber `0% - 100%`)**:
   - Bấm `PAUSE` (hoặc phím `Space`) để đóng băng khoảnh khắc tiếp đất hoặc bật nhảy.
   - Kéo thanh tua `0% - 100%` để soi từng khung hình chu kỳ chạy, độ sâu Squat hay điểm bay cao nhất của bật nhảy CMJ.
3. **4 Góc Camera Cài Đặt Sẵn (4 Camera Presets)**:
   - **`Lab Orbit` (`Lab 3D`)**: Góc toàn cảnh phòng lab Obsidian hiển thị đồng thời VĐV 3D, **Sports Biomechanics Coach**, trạm đo động học, giàn Vicon 8 camera, drone đồng tốc và bể lạnh phía phải.
   - **`Bio-XRay` (`X-Quang`)**: Cận cảnh thân VĐV với hiệu ứng xuyên thấu `uXrayBlend` làm nổi bật nhịp đập tim `lub-dub`, nhịp giãn nở phổi và sóng kích hoạt điện cơ trên từng bó cơ.
   - **`Side GRF` (`Lực GRF`)**: Góc nhìn ngang chuyên dụng để kiểm tra góc nghiêng thân mình, độ gập gối/cổ chân và mũi tên vector lực phản lực mặt đất (`GRF`).
   - **`4.8°C Cryo` (`Lạnh 4.8°C`)**: Chuyển mượt camera tới **Cryo Basin (Bể Ngâm Lạnh Đá Bazan `4.8°C`)** để quan sát shader mặt nước caustics (`CausticWaterGLSL`), đèn LED xanh lam dưới nước, màn hình chiller `SWISS CRYO CHILLER 4.8°C ACTIVE` và tay vịn titan.

---

## 3. Chu Trình Living World & Sports Biomechanics Coach (4 Choreography Phases)

Ngay cạnh dưới sân khấu 3D là thanh **`COACH LAB` / `HLV 3D`** (`living-session-bar`) điều khiển trực tiếp **Sports Biomechanics Coach** và toàn bộ đạo cụ động học trong phòng lab:

| Bước / Step | Pha (EN / VI) | Hành Động Của HLV 3D / Coach Choreography | Thông Số Tự Đồng Bộ / Auto-Harmonized Load |
| --- | --- | --- | --- |
| **1** | **`Warmup Scan`** / *Khởi Động & Quét Khớp* | Tư thế `tablet_scan`: HLV xem bảng sinh cơ học cầm tay, vòng quét hiệu chuẩn sàn mở rộng liên tục, trạm đo hiện `MOCAP CALIBRATION`. | `215W`, `ACWR 1.02`, chế độ `Sprint`, trọng tâm `Heart & Lungs`. |
| **2** | **`Peak Sprint`** / *Tăng Tốc VO2 Max* | Tư thế `sprint_timing`: HLV nâng cao tay phải cầm đồng hồ tách vòng thúc đẩy nước rút, mũi tên pacing chạy tốc độ `2.75x`, drone bay cao `1.98m`, trạm đo hiện `VO2 MAX SPRINT Z5`. | `365W`, `ACWR 1.18`, chế độ `Sprint`, trọng tâm `Calves / Achilles`. |
| **3** | **`Power Lift`** / *Đo Lực Đạp Sàn* | Tư thế `console_check`: HLV xoay người kiểm tra biểu đồ lực đạp sàn trên trạm telemetry, vòng áp lực sàn giãn rộng `1.44x`, VĐV chuyển sang gánh tạ đòn. | `310W`, `ACWR 1.14`, chế độ `Barbell Squat`, trọng tâm `Quadriceps`. |
| **4** | **`Cool Recovery`** / *Hồi Phục Nhịp Tim* | Tư thế `approval_recovery`: HLV gật đầu tán thưởng và lưu kỷ lục PR, hào quang giảm tốc độ về nhịp phó giao cảm, trạm đo hiện `HRV RECOVERY PR LOG`. | `140W`, `ACWR 0.94`, chế độ `Sprint`, trọng tâm `Heart & Lungs`. |

- **Chế độ `Auto` (`Tự Động`)**: Mặc định bật, tự động luân chuyển mượt giữa 4 pha mỗi **`8.5 giây`** (dùng bộ định thời 4Hz tách biệt khỏi vòng vẽ WebGL 60Hz).
- **Chọn pha thủ công**: Click trực tiếp bất kỳ nút pha nào để khóa chặt buổi diễn tập tại pha đó (tự động tắt `Auto` để bạn phân tích sâu); bấm lại nút `Auto` bất cứ lúc nào để tiếp tục vòng lặp tự động.

---

## 4. Cột Trái: Cây Giải Phẫu, Chế Độ Vận Động & ACWR Load Injector

1. **Cây Giải Phẫu (`ANATOMY TREE`)**: Liệt kê 5 hệ cơ quan cùng chỉ số `SmO2 %` thời gian thực (`Heart & Lungs`, `Core Axis`, `Quadriceps`, `Hamstrings`, `Calves / Achilles`). Click vào một mục để chuyển tiêu điểm phân tích và làm nổi bật vùng cơ tương ứng trên VĐV 3D.
2. **4 Chế Độ Vận Động (`MOVEMENT MODE`)**:
   - **`Sprint`**: Chạy tốc độ trên băng tải lực phản lực với chuyển động xoay đối xứng vai-hông.
   - **`Squat`**: Gánh tạ đòn Barbell `110 kg` tập trung mô-men khớp gối và cơ tứ đầu đùi.
   - **`KB Hinge`**: Gập hông vung tạ ấm Kettlebell `32 kg` kích hoạt tối đa chuỗi cơ sau (`Hamstrings & Glutes`).
   - **`CMJ Jump`**: Bật nhảy Countermovement Jump đo lực đẩy tiếp đất cao nhất (`baseGrfMultiplier = 1.24`).
3. **Bộ Tiêm Kịch Bản Quá Tải (`LOAD INJECTOR`)**:
   - **`ACWR 1.65 Spike` (`Quá Tải ACWR 1.65`)**: Tiêm ngay kịch bản quá tải nguy hiểm (`380W`, `ACWR = 1.65`, chọn `Calves / Achilles`). Khớp gối và gân Achilles trên VĐV 3D chuyển đỏ ruby nhấp nháy cảnh báo chấn thương (`INJURY DANGER`), độ bất đối xứng sải chân tăng lên và thanh trạng thái trên cùng báo đỏ.
   - **`Autonomic Deload` (`Xả Tải Phục Hồi`)**: Kê đơn hạ tải phục hồi tức thì (`165W`, `ACWR = 0.98`, vùng Z2 dưới ngưỡng LT1), tắt toàn bộ cảnh báo đỏ và phục hồi điểm HRV sẵn sàng.

---

## 5. Ngăn Phải: Trình Thanh Tra Sinh Lý (`PhysiologyDrawer` — 4 Tabs)

| Tab | Nội Dung & Thao Tác Chính (VI / EN) |
| --- | --- |
| **`Anatomy` / `Cơ Thể`** | Xem chỉ số `EMG %`, `SmO2 %`, `Lactate Clearance`, `Peak GRF (BW)`, ghi chú lâm sàng, thanh mô-men khớp (`Hip / Knee / Ankle Nm`), và nút **`COMPARE` (A/B Fatigue Comparator)** để đối chiếu trực tiếp trạng thái nền `ACWR 1.02` với trạng thái quá tải `ACWR 1.65`. |
| **`Lactate`** | Đồ thị SVG đường cong Blood Lactate đi qua hai mốc gạch đứt **`LT1 (2.0 mmol/L)`** và **`LT2 (4.0 mmol/L)`** kèm chấm tọa độ hiện tại của VĐV; ngay phía dưới là bảng **EWMA ACWR (7d / 28d)** và hai nút tác chiến nhanh `Spike 1.65` / `Z2 Deload`. |
| **`ACSM`** | Tính toán **ACSM Running VO2 (`VO2 = 3.5 + 0.2v + 0.9vG`)**, tốc độ đốt năng lượng (`kcal/min`), hệ số trao đổi hô hấp (`RER`), thanh trượt **Độ Dốc Băng Chạy (`Treadmill Incline G`: `0.0% - 8.0%`)** và thanh phân tách chất nền **FAT % vs CHO %** theo mô hình Brooks-Mercier. |
| **`Lab Ops` / `Đặt Lịch`** | So sánh nhanh 3 chu kỳ tập 12 tuần (`Hypertrophy Volume`, `HYROX Hybrid`, `Powerlifting Peaking`); bộ thử nghiệm khóa lớp **`Lock Slot (201)`** vs **`Test 409 Lock`** mô phỏng chống vượt trần chỗ; nút **`A4 PDF`** in hồ sơ và **`Export JSON`** tải trọn gói dữ liệu sinh học có cấu trúc. |

---

## 6. Các Phòng Lab Chuyên Sâu Phía Dưới (Below-the-Fold Workflows)

Cuộn xuống dưới sân khấu 3D (hoặc nhấn phím `2` đến `5`) để thao tác 6 phân hệ chuyên sâu:

1. **Performance Readiness & Lactate Lab (`#readiness-lab`)**: Chỉnh tuổi, nhịp tim nghỉ, Max HR tùy chỉnh, hạng VĐV (`Executive Wellness` / `Hybrid Competitor` / `Marathon Elite`), HRV hôm nay/nền 28 ngày, giờ ngủ và tải cấp/mạn tính. Thử 3 cấu hình mẫu dựng sẵn: ***Peak Race Taper*** (`GREEN`), ***Executive Jetlag Recovery*** (`AMBER`), ***Overreaching Red Alert*** (`RED`), và xuất file `.CSV`.
2. **Metabolic Lab (`#metabolic-lab`)**: Nhập giới tính, cân nặng, chiều cao, `% Body Fat`, mức vận động và mục tiêu (`Fat Loss` / `Lean Recomp` / `Hypertrophy` / `Endurance`) để mô phỏng quỹ đạo cân nặng/khối cơ 12 tuần và định lượng Macro + Điện giải.
3. **12-Week Periodization Lab (`#periodization-lab`)**: Nhập `1RM` Squat/Bench/Deadlift và số ngày tập (`3 - 6 ngày/tuần`) để sinh lịch tập 12 tuần có chốt an toàn `ACWR <= 1.35`, tự động chia tạ bước `2.5 kg` và xuất `.CSV` / `.MD`.
4. **Weekly Timetable (`#timetable`)**: Lọc lớp theo bộ môn, đặt suất xác nhận (`confirmed`) hoặc vào danh sách chờ FIFO (`waitlist`), hủy lớp để kiểm tra đôn hàng chờ và tải file lịch `.ics`.
5. **Specialists PT Matcher (`#specialists`)**: Chọn huấn luyện viên cá nhân phù hợp nhất theo mục tiêu chuyển hóa và khung giờ tập.
6. **Membership & VietQR Checkout (`#membership`)**: Chọn gói hội viên (`Club Access`, `Performance`, `Black`), chu kỳ thanh toán tháng/năm (giảm `20%` theo năm), gói cộng thêm (`DEXA Scan`, `Unlimited Cryo`, `4-Pack PT`), quét mã **Techcombank VietQR**, kích hoạt thẻ thành viên và in **A4 Blueprint**.

---

## 7. Phím Tắt Studio / Keyboard Shortcuts

| Phím / Key | Tác Dụng (VI) | Action (EN) |
| --- | --- | --- |
| `1` – `5` | Cuộn nhanh tới 3D Bio-Lab, Readiness, Metabolic, Periodization, Timetable. | Jump smoothly to 3D Twin, Readiness, Metabolic, Periodization, Timetable. |
| `Space` | Tạm dừng hoặc tiếp tục chuyển động 3D và băng chạy. | Play / pause 3D biomechanical simulation & treadmill belt. |
| `R` | Đặt lại góc camera 3D về tâm chuẩn của preset hiện tại. | Smoothly reset user orbit/zoom offsets to the active preset. |
| `L` | Chuyển nhanh ngôn ngữ Tiếng Anh (`EN`) / Tiếng Việt (`VI`). | Toggle interface language between English and Vietnamese. |
| `?` | Mở hoặc đóng bảng hướng dẫn phím tắt Studio. | Toggle the floating Studio Shortcut Legend. |
| `Esc` | Đóng bảng phím tắt hoặc đóng ngăn đọc tài liệu Docs & Tech. | Dismiss the shortcut legend or Project Docs Drawer. |
