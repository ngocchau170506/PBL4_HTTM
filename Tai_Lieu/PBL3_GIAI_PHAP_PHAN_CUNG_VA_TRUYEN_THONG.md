# BÁO CÁO GIẢI PHÁP PHẦN CỨNG VÀ TÍCH HỢP IOT — HỆ THỐNG GIÁM SÁT AN TOÀN TÀI XẾ (`PI_AI`)

> **Phạm vi báo cáo:** Tài liệu này trình bày trọn vẹn phần **Giải pháp Phần cứng, Nguyên lý mạch, Phần mềm nhúng và Truyền thông IoT** của đồ án **PBL3** (phục vụ kiểm tra, ký duyệt hoàn thành và biện luận). Phần thuật toán/mô hình AI thuộc phân hệ riêng; trong tài liệu này khối xử lý AI trên Raspberry Pi 4 chỉ được thể hiện dưới dạng giao diện tiếp nhận tín hiệu phần cứng đầu vào và xuất lệnh cảnh báo IoT đầu ra.
>
> **Bộ 6 lược đồ kỹ thuật đi kèm báo cáo (đầu vào vẽ hình trực tiếp cho AI Agent / Canva):**
> - **Lược đồ 1:** Sơ đồ khối móc nối các linh kiện phần cứng.
> - **Lược đồ 2:** Sơ đồ khối chức năng và vận hành hệ thống.
> - **Lược đồ 3:** Sơ đồ kiến trúc 5 tầng phát triển chức năng theo tuần tự.
> - **Lược đồ 4:** Lưu đồ giải thuật xử lý phần mềm nhúng trên ESP32 #1 và ESP32 #2.
> - **Lược đồ 5:** Biểu đồ trình tự vận hành thời gian thực (Sequence Diagram).
> - **Lược đồ 6:** Sơ đồ tích hợp Phần cứng – Giao thức Truyền thông IoT.

---

## CHƯƠNG 1. LINH KIỆN PHẦN CỨNG, NGUYÊN LÝ KẾT NỐI VÀ BẢNG KÊ CHI PHÍ

### 1.1. Lược đồ 1 — Sơ đồ khối móc nối các linh kiện phần cứng

```mermaid
flowchart LR
    subgraph POWER["KHỐI CẤP NGUỒN"]
        P1["Nguồn 5V DC Chính"]
        P2["Mạch hạ áp Buck 5V / 3A\n(Chung GND)"]
    end

    subgraph CORE["CỤM LINH KIỆN PHẦN CỨNG TRÊN XE"]
        CAM["Camera IP RTSP\n192.168.1.210:554"]
        PI["Raspberry Pi 4 Model B\n(Bộ xử lý trung tâm biên)\neth0: 192.168.1.209"]

        ESP1["ESP32 #1\nAUDIO_MQ135_NODE\nUSB 1-1.4 (/dev/esp_audio)"]
        SPK["Mạch I2S MAX98357A\n+ Loa Cabin 3W"]
        MQ["Cảm biến MQ-135\n+ Cầu phân áp 10k/20k & 100nF"]

        ESP2["ESP32 #2\nCOMMS_BLE_GPS_HUB\nUSB 1-1.3 (/dev/esp_ble)"]
        GPS["Module GPS/GNSS NEO\n(UART2 9600 baud)"]
    end

    subgraph IOT_EXT["ĐẦU CUỐI KẾT NỐI IOT"]
        PHONE["Điện thoại Tài xế\n(APP_IOT)"]
        SRV["Server Trung tâm\n(FastAPI + SQLite + Dashboard)"]
    end

    P1 ==>|"Nguồn 5V DC"| PI
    P2 ==>|"Nguồn 5V/3A (cô lập dòng loa)"| SPK

    CAM -->|"Ethernet RJ45 (eth0)\nRTSP/TCP"| PI
    PI <-->|"USB-UART (CP2102)\n115200 baud"| ESP1
    ESP1 -->|"Bus I2S\nGPIO26 / 25 / 22"| SPK
    MQ -->|"Analog ADC\nGPIO34 (0–3.33V)"| ESP1

    PI <-->|"USB-UART (CP2102)\n115200 baud"| ESP2
    GPS <-->|"UART2 9600 baud\nGPIO16 (RX2) / GPIO17 (TX2)"| ESP2

    ESP2 <-->|"Bluetooth BLE NUS"| PHONE
    PI <-->|"Wi-Fi / 4G\nHTTP(S)"| SRV
    ESP2 -.->|"Wi-Fi STA (khi Pi ngắt >=3.5s)\nHTTP(S)"| SRV
    PHONE <-->|"Wi-Fi / 4G\nHTTPS REST"| SRV
```

### 1.2. Nguyên lý hoạt động phần cứng dựa trên Lược đồ 1

1. **Nguyên lý cấp nguồn và chống sụt áp (*Brownout*):**
   - **Nguồn 5V DC chính** cấp điện cho **Raspberry Pi 4** và nuôi 2 mạch **ESP32** thông qua hai cổng USB vật lý (`1-1.4` và `1-1.3`).
   - Mạch khuếch đại công suất **MAX98357A** kéo dòng đỉnh lớn khi phát cảnh báo âm lượng `80–100%`, do đó được cấp nguồn từ một **mạch hạ áp Buck 5V/3A riêng biệt** và nối **chung cực âm (GND)** với hệ thống. Cách cô lập nhánh công suất này triệt tiêu hiện tượng sụt áp làm khởi động lại ESP32 hoặc Pi 4.
2. **Nguyên lý phân tách 2 vi điều khiển ESP32:**
   - **ESP32 #1 (`AUDIO_MQ135_NODE`)** chỉ xử lý âm thanh I2S và cảm biến khí `MQ-135`, đồng thời **tắt vật lý hoàn toàn radio Wi-Fi và Bluetooth**. Nhờ loại bỏ xung dòng thu phát vô tuyến (RF), ESP32 #1 đạt độ ổn định cao và bảo đảm thời gian phản xạ phát loa `< 5 ms`.
   - **ESP32 #2 (`COMMS_BLE_GPS_HUB`)** đảm nhiệm toàn bộ kết nối không dây (**BLE NUS** với điện thoại, **Wi-Fi STA** cứu sinh) và đọc trực tiếp **Module GPS NEO** qua `UART2`. Việc đấu GPS vào ESP32 #2 thay vì đấu vào Pi 4 giúp hệ thống vẫn giữ được tín hiệu định vị vệ tinh ngay cả khi Pi 4 gặp sự cố.
3. **Nguyên lý phối hợp mức điện áp và truyền tín hiệu trên xe:**
   - Cảm biến **MQ-135** hoạt động ở `5V`, điện áp ngõ ra `AO` có thể vượt giới hạn `3.3V` của chân ADC ESP32. Tín hiệu `AO` được đưa qua **cầu phân áp `R1 = 10 kΩ / R2 = 20 kΩ`** (giới hạn điện áp tối đa $V_{\text{out}} = 5 \times \frac{20}{10 + 20} \approx 3.33\text{ V}$) mắc song song **tụ lọc nhiễu `100 nF`** trước khi vào chân `GPIO34` (ADC1).
   - **Camera IP RTSP** nối trực tiếp cổng mạng có dây **`eth0`** của Pi 4 (`192.168.1.209` ↔ `192.168.1.210:554`) nhằm tách hoàn toàn lưu lượng hình ảnh khỏi bus USB dùng cho 2 mạch ESP32.

---

### 1.3. Tham số kỹ thuật Đầu vào – Đầu ra và Nguyên tắc hoạt động của từng linh kiện

| STT | Tên linh kiện / Thiết bị | Tham số kỹ thuật Đầu vào (Input) | Tham số kỹ thuật Đầu ra (Output) | Nguyên tắc hoạt động |
|---:|---|---|---|---|
| **1** | **Raspberry Pi 4 Model B** [1] | • Nguồn: `5V DC` (USB-C)<br>• Tín hiệu hình ảnh: `eth0` RJ45 (`192.168.1.209/32`), RTSP `800×448 @ 20 fps`<br>• Dữ liệu biên: USB `1-1.4` (`FDESP` 115200 baud), USB `1-1.3` (`FDBLE` & lệnh BLE 115200 baud)<br>• Lệnh từ xa: HTTP(S) downlink từ Server | • Lệnh phản xạ cảnh báo: UART `115200 baud` sang ESP32 #1 (`VOICE:1..7`, `ALARM:*`, `MUTE`, `VOL:*`)<br>• Nhịp tim & cấu hình: UART `115200 baud` sang ESP32 #2 (`HB` 1.5s, `ALERT`, `CFG_*`)<br>• Dữ liệu IoT: HTTP(S) Telemetry (`1.5s`) & JPEG Burst (`multipart/form-data`) lên Server | Máy tính nhúng ARM Cortex-A72 chạy Linux (`systemd`), thu luồng hình ảnh qua đệm `max_depth=1`, chuyển khung hình sang khối xử lý AI, hợp nhất tín hiệu CO2/GPS, phát lệnh cảnh báo xuống ESP32 và quản lý hàng đợi đồng bộ SQLite Spool (`512 MB`). |
| **2** | **Camera IP RTSP** | • Nguồn cấp DC cho Camera<br>• Ánh sáng quang học vùng cabin & khuôn mặt tài xế | • Luồng video số chuẩn **RTSP over TCP** (`low_delay`), độ phân giải `800×448 @ 20 fps` qua cổng Ethernet RJ45 (IP `192.168.1.210:554`) | Cảm biến ảnh chuyển đổi ánh sáng thành tín hiệu số, bộ mã hóa tích hợp nén khung hình thành dòng RTSP truyền trực tiếp qua cáp mạng LAN về Pi 4 để giảm độ trễ và tránh nghẽn USB. |
| **3** | **Vi điều khiển ESP32 #1 (`ESP32-WROOM-32`, cầu `CP2102`)** [2] | • Nguồn: `5V` qua cổng USB Pi 4 (`1-1.4`)<br>• Lệnh điều khiển: USB-UART0 `115200 baud` từ Pi 4<br>• Tín hiệu cảm biến: Điện áp Analog `0 – 3.33V` tại `GPIO34` (ADC1 12-bit, `0..4095`) | • Tín hiệu âm thanh số **I2S** (`16 kHz / 16-bit`): `BCLK=GPIO26`, `LRC=GPIO25`, `DIN=GPIO22`<br>• Bản tin trạng thái: USB-UART0 `FDESP` JSON (`500 ms`) & `EVT,ACK/NACK`<br>• LED báo trạng thái: `GPIO2` | Tắt vật lý Wi-Fi/Bluetooth. Lấy mẫu ADC `GPIO34` chu kỳ `100 ms`, lọc EMA (`α=0.35`), tự phát cảnh báo CO2 nếu vượt ngưỡng sau `25s` warm-up; giải mã tức thì tệp âm thanh G.711 µ-law từ Flash đẩy qua DMA I2S ra loa khi có lệnh (`<5 ms`). |
| **4** | **Mạch khuếch đại I2S `MAX98357A` + Loa 3W** [3] | • Nguồn công suất: `5V / 3A` từ mạch Buck riêng (chung GND)<br>• Tín hiệu âm thanh số I2S `3.3V logic` (`BCLK`, `LRC`, `DIN`) từ ESP32 #1 | • Tín hiệu công suất khuếch đại Class-D (tối đa `3.2W @ 4Ω`) đưa trực tiếp ra hai cực loa cabin | Tích hợp bộ chuyển đổi số-tương tự (DAC) và mạch khuếch đại Class-D không cần bộ lọc ngoài; nhận trực tiếp xung nhịp và dữ liệu PCM chuẩn Philips I2S từ ESP32 #1 để phát thoại cảnh báo và còi đánh thức. |
| **5** | **Cảm biến khí `MQ-135` + Mạch phân áp (`10kΩ/20kΩ` + `100nF`)** [4] | • Nguồn đốt nóng & mạch đo: `5V DC`<br>• Nồng độ khí CO2 / khí độc trong không khí cabin | • Điện áp tương tự `AO` (`0–5V`), sau cầu phân áp `10kΩ/20kΩ` và tụ `100nF` giảm còn `0 – 3.33V` đưa vào `GPIO34` | Sử dụng lớp bán dẫn oxit thiếc ($\text{SnO}_2$) được đốt nóng ổn định (sau `25s` warm-up); khi nồng độ khí tăng, độ dẫn điện cảm biến tăng làm thay đổi điện áp ngõ ra `AO`, sau đó hạ áp an toàn về ngưỡng ADC 3.3V. |
| **6** | **Vi điều khiển ESP32 #2 (`ESP32-WROOM-32`, cầu `CP2102`)** [2] | • Nguồn: `5V` qua cổng USB Pi 4 (`1-1.3`)<br>• Dữ liệu từ Pi: USB-UART0 `115200 baud` (`HB` 1.5s, `ALERT`, `CFG_*`)<br>• Chuỗi NMEA từ GPS: `UART2` (`GPIO16 RX2 @ 9600 baud`)<br>• Lệnh từ Điện thoại: BLE NUS RX (`6E400002-...`) | • Bản tin GPS & sự kiện BLE: USB-UART0 `FDBLE` (`1s`) & `EVT,BLE_ACTION` về Pi<br>• Thông báo BLE: BLE NUS TX (`6E400003-...`, MTU 185, chia gói 20B) sang Điện thoại<br>• Gói cứu sinh Wi-Fi STA: `POST /api/v1/esp/bridge_telemetry` (`4s` khi Pi im `≥ 3.5s`) | Đọc và kiểm lỗi checksum chuỗi NMEA liên tục; duy trì kết nối BLE NUS tới điện thoại; lưu cấu hình Server/Wi-Fi vào NVS Flash. Khi Pi gửi `HB` đều thì tắt Wi-Fi; nếu mất `HB ≥ 3.5s`, tự bật Wi-Fi STA đẩy GPS sống lên Server. |
| **7** | **Module định vị vệ tinh GPS/GNSS (họ NEO-6M/M8N)** [5] | • Nguồn cấp `3.3V – 5V DC`<br>• Sóng vô tuyến vệ tinh GNSS (băng tần L1 `1575.42 MHz`) qua anten gốm<br>• Lệnh cấu hình (tùy chọn): `GPS RX ← GPIO17 (TX2)` | • Chuỗi bản tin chuẩn **NMEA-0183** (`$GPRMC/$GNRMC/$BDRMC`, `$GPGGA/$GNGGA/$BDGGA`) qua `GPS TX → GPIO16 (RX2)` ở tốc độ `9600 baud` (`1 Hz`) | Bộ thu GNSS giải mã thời gian truyền sóng từ nhiều vệ tinh để tính vị trí địa lý WGS-84 (kinh độ, vĩ độ), vận tốc (`km/h`), độ cao, `HDOP` và số vệ tinh, xuất định kỳ dưới dạng chuỗi ASCII NMEA. |
| **8** | **Khối Nguồn 5V Chính & Mạch hạ áp Buck 5V/3A** | • Nguồn điện áp đầu vào từ lưới / hệ thống điện xe (ví dụ `12V DC` hoặc adapter nguồn) | • Nhánh 1: `5V DC` ổn áp nuôi Raspberry Pi 4 và 2 bo ESP32<br>• Nhánh 2 (Buck): `5V DC / 3A` tách riêng cho `MAX98357A` (chung GND) | Biến đổi điện áp DC-DC hiệu suất cao theo nguyên lý đóng cắt xung (Buck Converter), duy trì điện áp đầu ra `5V` ổn định khi tải dòng loa thay đổi đột ngột, tách nhiễu nguồn khỏi khối vi xử lý. |

---

### 1.4. Bảng kê chi phí linh kiện tổng cộng của đồ án (BOM)

> *Ghi chú: Cột **Đơn giá** và **Thành tiền** để trống mẫu `[Điền theo hóa đơn thực tế]` để nhóm nhập chính xác chi phí đã mua trước khi in báo cáo nộp thầy.*

| STT | Tên linh kiện / Vật tư | Quy cách / Model | Đơn vị | Số lượng | Đơn giá (VNĐ) | Thành tiền (VNĐ) |
|---:|---|---|---|---:|---:|---:|
| 1 | Bo mạch Raspberry Pi 4 Model B + Thẻ nhớ microSD | ARM Cortex-A72 (4GB/8GB RAM) | Bộ | 1 | `[...]` | `[...]` |
| 2 | Camera IP RTSP (hỗ trợ cổng LAN RJ45) | 800×448 / Substream RTSP TCP | Cái | 1 | `[...]` | `[...]` |
| 3 | Kit phát triển ESP32 (`ESP32-WROOM-32`, chip `CP2102`) | Dùng cho Node #1 (Loa/MQ-135) & Node #2 (BLE/GPS) | Cái | 2 | `[...]` | `[...]` |
| 4 | Mạch khuếch đại âm thanh số I2S `MAX98357A` | Class-D 3W, giao tiếp I2S | Mạch | 1 | `[...]` | `[...]` |
| 5 | Loa mini cabin | `4Ω – 3W` (hoặc `8Ω – 2W/3W`) | Cái | 1 | `[...]` | `[...]` |
| 6 | Module cảm biến chất lượng không khí `MQ-135` | Ngõ ra Analog `AO`, nguồn 5V | Module | 1 | `[...]` | `[...]` |
| 7 | Module định vị GPS/GNSS + Anten gốm | Họ `NEO-6M` / `NEO-M8N` (UART 9600) | Bộ | 1 | `[...]` | `[...]` |
| 8 | Mạch hạ áp DC-DC Buck `5V / 3A` | Cấp nguồn riêng cho mạch loa `MAX98357A` | Mạch | 1 | `[...]` | `[...]` |
| 9 | Bộ nguồn chính `5V` cho Raspberry Pi 4 | USB-C 5V / 3A | Bộ | 1 | `[...]` | `[...]` |
| 10 | Linh kiện phụ trợ (Điện trở `10kΩ`, `20kΩ`, tụ `100nF`, dây cáp USB, cáp mạng RJ45, dây nối bus, mạch test/PCB) | Cầu phân áp ADC + kết nối ngoại vi | Gói | 1 | `[...]` | `[...]` |
| | **TỔNG CHI PHÍ LINH KIỆN PHẦN CỨNG** | | | | | **`[TỔNG CỘNG]` VNĐ** |

---

## CHƯƠNG 2. CHỨC NĂNG, CƠ CHẾ QUẢN LÝ VÀ VẬN HÀNH CỦA TỪNG THIẾT BỊ

### 2.1. Lược đồ 2 — Sơ đồ khối chức năng và vận hành hệ thống

```mermaid
flowchart TB
    subgraph S1["1. THU THẬP TÍN HIỆU ĐẦU VÀO"]
        F_CAM["Camera IP RTSP\n• Thu luồng hình ảnh 800x448 @ 20fps\n• Truyền trực tiếp qua Ethernet eth0"]
        F_MQ["Cảm biến MQ-135\n• Đọc nồng độ khí CO2 cabin\n• Phân áp 10k/20k + lọc 100nF (<=3.33V)"]
        F_GPS["Module GPS NEO\n• Thu tín hiệu vệ tinh GNSS\n• Xuất chuỗi NMEA 9600 baud (1 Hz)"]
    end

    subgraph S2["2. QUẢN LÝ & XỬ LÝ TẠI VI ĐIỀU KHIỂN BIÊN"]
        F_ESP1["ESP32 #1 — Quản lý An toàn Nội khoang\n• Đọc ADC 100ms, lọc EMA (a=0.35), warm-up 25s\n• Quản lý 7 câu thoại VOICE:1..7 & ALARM:ON/CONT\n• Lưu mức âm lượng VOL (NVS), MUTE phần mềm 30s\n• Tự cảnh báo CO2 nội bộ khi >=1000 / >=1500 ppm\n• Gửi gói FDESP về Pi mỗi 500ms"]
        F_ESP2["ESP32 #2 — Quản lý Định vị & Giao tiếp\n• Giải mã NMEA, kiểm tra XOR checksum *HH\n• Lọc chống trôi tọa độ Haversine\n• Quản lý BLE NUS (MTU 185, chia gói 20B)\n• Lưu cấu hình động NVS (CFG_SERVER/TOKEN/WIFI)\n• Canh nhịp tim HB từ Pi (>=3.5s bật Wi-Fi cứu sinh)\n• Gửi FDBLE về Pi (1s) & GPS sang ĐT (2s)"]
    end

    subgraph S3["3. ĐIỀU PHỐI TRUNG TÂM TẠI BIÊN (RASPBERRY PI 4)"]
        F_PI["Raspberry Pi 4 — Điều phối Phần cứng & IoT\n• Quản lý hàng đợi camera max_depth=1 (chống trễ khung)\n• Cung cấp dữ liệu cho phân hệ AI & nhận tín hiệu vi phạm\n• Quản lý 3 chế độ giám sát (AUTO / PAUSE 30p / SLEEP)\n• Phát lệnh phản xạ xuống ESP32 #1 (<5ms, hoạt động offline)\n• Đóng gói 10–20 ảnh JPEG (-3s..+7s) vào SQLite Spool 512MB\n• Gửi nhịp tim HB (1.5s) & đồng bộ HTTP(S) Keep-Alive"]
    end

    subgraph S4["4. THỰC THI CẢNH BÁO & VẬN HÀNH ĐẦU CUỐI"]
        F_SPK["MAX98357A + Loa Cabin\n• Nhận luồng I2S 16kHz 16-bit\n• Phát cảnh báo thoại & còi đánh thức"]
        F_APP["Điện thoại Tài xế (APP_IOT)\n• Nhận ALERT tức thì & GPS (2s) qua BLE\n• Gửi lệnh điều khiển buồng lái qua BLE / HTTPS"]
        F_SRV["Server Trung tâm & Dashboard\n• Nhận Telemetry, JPEG Burst & ghép video MP4\n• Nhận GPS cứu sinh khi Pi ngắt kết nối\n• Gửi lệnh điều khiển 2 chiều & phát SSE"]
    end

    F_CAM -->|"Luồng RTSP/TCP"| F_PI
    F_MQ -->|"Analog 0–3.33V"| F_ESP1
    F_GPS -->|"UART2 NMEA"| F_ESP2

    F_ESP1 -->|"FDESP (500ms)"| F_PI
    F_PI -->|"VOICE / ALARM / MUTE / VOL"| F_ESP1
    F_ESP1 -->|"I2S PCM 16kHz"| F_SPK

    F_ESP2 -->|"FDBLE (1s) & EVT,BLE_ACTION"| F_PI
    F_PI -->|"HB (1.5s), ALERT, CFG_*"| F_ESP2

    F_ESP2 <-->|"BLE NUS"| F_APP
    F_PI <-->|"HTTP(S) Keep-Alive"| F_SRV
    F_ESP2 -.->|"On-Demand Wi-Fi Survival"| F_SRV
    F_APP <-->|"HTTPS REST"| F_SRV
```

### 2.2. Nguyên lý quản lý và vận hành của từng thiết bị

1. **Raspberry Pi 4 Model B (Điều phối trung tâm biên):**
   - Quản lý vòng đời toàn bộ tiến trình qua dịch vụ `driver-monitor.service` (`systemd`) tự khởi chạy khi cấp điện.
   - Đọc khung hình từ **Camera IP** qua bộ đệm đơn (`max_depth=1`) để loại bỏ độ trễ tích lũy, chuyển khung hình vào khối phân tích hành vi và nhận lại trạng thái cảnh báo.
   - Quản lý trạng thái vận hành theo **3 chế độ** (`AUTO`, `MODE_PAUSE` tạm tắt cảnh báo vắng mặt 30 phút, `MODE_SLEEP` nghỉ trên xe và tự kích hoạt lại `AUTO` khi vận tốc GPS `≥ 15 km/h` liên tục `≥ 3s`).
   - Thực hiện tách luồng chặt chẽ: luồng điều khiển **ESP32 #1** chạy độc lập (`< 5 ms`, không bị chặn bởi mạng), trong khi luồng đồng bộ **Server** chạy bất đồng bộ kèm bộ đệm `SQLite Spool` (`512 MB`).
2. **ESP32 #1 (`AUDIO_MQ135_NODE` — Quản lý an toàn nội khoang):**
   - Quản lý đồng thời 2 nhiệm vụ thời gian thực mà không bị nhiễu RF (do Wi-Fi/BT đã tắt): (a) giám sát khí CO2 cabin từ `MQ-135` và tự động cảnh báo nội bộ khi vượt ngưỡng `1000 / 1500 ppm`; (b) quản lý hàng đợi âm thanh `VOICE:1..7` (Buồn ngủ, Ngáp, Mất tập trung, CO2 bí, CO2 nguy hiểm, Điện thoại, Hút thuốc), chế độ báo động liên tục (`ALARM:ON` / `ALARM:CONT`), mức âm lượng `VOL:10..100` lưu trên NVS và `MUTE` phần mềm `30s` (có thể ngắt ngay giữa chừng khi nhận `STOP`/`MUTE`).
3. **ESP32 #2 (`COMMS_BLE_GPS_HUB` — Quản lý định vị và truyền thông đa kênh):**
   - Quản lý luồng dữ liệu định vị trực tiếp từ **Module GPS NEO** trên `UART2`, bảo đảm dữ liệu vị trí độc lập với trạng thái của Pi 4.
   - Quản lý kết nối không dây **BLE NUS** (mở không PIN, MTU `185`, tự chia mảnh 20 byte) để đẩy cảnh báo tức thời và chuyển tiếp lệnh thao tác của tài xế (`MUTE`, `DISMISS_ALARM`, `MODE_*`, `CALIBRATE`, `SOS`) về Pi 4.
   - Quản lý cơ chế giám sát sức khỏe Pi 4 qua nhịp tim `HB` (`1.5s`): tự động chuyển sang chế độ **Wi-Fi cứu sinh** nếu Pi im lặng `≥ 3.5s` và tắt ngay Wi-Fi khi Pi hồi phục.
4. **Điện thoại Tài xế (`APP_IOT`) & Server Trung tâm:**
   - **APP_IOT** quản lý giao tiếp buồng lái cự ly gần (BLE không cần Internet) và tương tác quản lý chuyến đi qua HTTPS.
   - **Server Trung tâm** tiếp nhận luồng Telemetry, ghép chuỗi JPEG thành clip H.264 MP4, lưu CSDL SQLite WAL, đẩy dữ liệu thời gian thực (SSE) ra Dashboard và truyền lệnh điều khiển ngược xuống thiết bị biên.

---

## CHƯƠNG 3. CÁC TẦNG PHÁT TRIỂN CHỨC NĂNG TUẦN TỰ VÀ LƯU ĐỒ GIẢI THUẬT

### 3.1. Lược đồ 3 — Sơ đồ kiến trúc 5 tầng phát triển chức năng theo tuần tự

```mermaid
flowchart TB
    L1["TẦNG 1: NGUỒN & THU THẬP TÍN HIỆU VẬT LÝ\n• Cấp nguồn 5V chính & Buck 5V/3A cô lập dòng loa\n• Camera IP RTSP (hình ảnh), MQ-135 + phân áp (analog khí), GPS NEO (NMEA vệ tinh)"]

    L2["TẦNG 2: XỬ LÝ VI ĐIỀU KHIỂN & PHẢN XẠ CỤC BỘ\n• ESP32 #1: Số hóa ADC 12-bit, lọc EMA, cảnh báo CO2 nội bộ, xuất I2S MAX98357A (<5ms)\n• ESP32 #2: Giải mã NMEA + XOR checksum, lọc Haversine, quản lý BLE NUS & watchdog HB"]

    L3["TẦNG 3: XỬ LÝ ĐIỀU PHỐI TRUNG TÂM TẠI BIÊN (RASPBERRY PI 4)\n• Đệm khung hình max_depth=1 & giao tiếp với khối nhận diện hành vi\n• Hợp nhất trạng thái đa cảm biến (Hành vi + CO2 + Vận tốc GPS)\n• Quản lý 3 chế độ vận hành & đóng gói chuỗi 10–20 ảnh JPEG vào SQLite Spool 512MB"]

    L4["TẦNG 4: TRUYỀN THÔNG & ĐỒNG BỘ IOT\n• Nội bộ trên xe: Ethernet eth0 (RTSP), USB-UART 115200 (udev KERNELS + WHOAMI)\n• Cự ly gần buồng lái: Bluetooth Low Energy (BLE NUS, MTU 185 / 20B)\n• Tuyến mạng chính: HTTP(S) Keep-Alive (Telemetry + Multipart Burst + ACK lệnh)\n• Tuyến cứu sinh: On-Demand Wi-Fi STA từ ESP32 #2 khi Pi ngưng >=3.5s"]

    L5["TẦNG 5: DỊCH VỤ MÁY CHỦ & ỨNG DỤNG ĐẦU CUỐI\n• Server Trung tâm: SQLite WAL, ghép video MP4, bản đồ tọa độ WGS-84/UTM/ENU\n• APP_IOT (Tài xế): Điều khiển buồng lái qua BLE & tra cứu qua HTTPS\n• Dashboard Quản trị: Theo dõi trực tuyến qua SSE & điều khiển từ xa"]

    L1 ==>|"Tín hiệu vật lý thô"| L2
    L2 ==>|"Bản tin chuẩn hóa (FDESP / FDBLE / BLE)"| L3
    L3 ==>|"Lệnh phản xạ & Gói Spool"| L4
    L4 ==>|"Đồng bộ dữ liệu lên tầng ứng dụng"| L5
    L5 -.->|"Lệnh điều khiển & cấu hình ngược dòng"| L4
    L4 -.->|"Phân phối lệnh xuống Pi / ESP32"| L3
    L3 -.->|"Thực thi loa / cập nhật NVS"| L2
```

---

### 3.2. Lược đồ 4 — Lưu đồ giải thuật xử lý phần mềm nhúng trên ESP32 #1 và ESP32 #2

#### A. Lưu đồ giải thuật trên ESP32 #1 (`AUDIO_MQ135_NODE`)

```mermaid
flowchart TD
    S1([Khởi động ESP32 #1]) --> I1["Tắt Bluetooth (btStop), không bật Wi-Fi\nKhởi tạo UART 115200, I2S 16kHz, đọc VOL từ NVS\nGửi EVT,WHOAMI & ghi nhận mốc bootMs"]
    I1 --> C1{"Có lệnh UART từ Pi?\n(VOICE / ALARM / STOP / MUTE / VOL / WHOAMI)"}
    C1 -- Có --> H1["Xử lý lệnh & phản hồi EVT,ACK\n(Nếu VOICE/ALARM: giải mã G.711 u-law\n-> xuất DMA I2S ra MAX98357A,\nkiểm tra ngắt STOP/MUTE liên tục)"]
    H1 --> C2
    C1 -- Không --> C2{"Đủ chu kỳ 100 ms\nđọc MQ-135?"}
    C2 -- Có --> M1["Đọc ADC GPIO34 (0..4095)\nTính ppm & lọc EMA (a = 0.35)"]
    M1 --> C3{"Đã qua warm-up 25s\n& CO2 >= 1000 ppm\n& hết cooldown 15s\n& không MUTE?"}
    C3 -- Có --> A1["Tự phát cảnh báo CO2 nội bộ\n(>=1500: VOICE:5 | >=1000: VOICE:4)\nGửi EVT,AUTO_ALERT về Pi"]
    A1 --> C4
    C3 -- Không --> C4
    C2 -- Không --> C4{"Đủ chu kỳ 500 ms?"}
    C4 -- Có --> T1["Đóng gói & gửi FDESP JSON\n(co2_ppm, raw_adc, vol, heap) lên Pi"]
    T1 --> C1
    C4 -- Không --> C1
```

#### B. Lưu đồ giải thuật trên ESP32 #2 (`COMMS_BLE_GPS_HUB`)

```mermaid
flowchart TD
    S2([Khởi động ESP32 #2]) --> I2["Khởi tạo UART0 115200, UART2 GPS 9600 (GPIO16/17)\nĐọc cấu hình NVS (CFG_SERVER/TOKEN/WIFI/VEHICLE)\nMở dịch vụ BLE NUS (MTU 185), tắt Wi-Fi ban đầu"]
    I2 --> G1["Đọc UART2 GPS -> Kiểm tra checksum *HH\nGiải mã $GPRMC/$GPGGA -> Lọc tọa độ Haversine"]
    G1 --> B1{"Có lệnh từ ĐT\nqua BLE NUS?"}
    B1 -- Có --> B2["Đẩy ngay EVT,BLE_ACTION,<LỆNH>\nvề Raspberry Pi 4 qua UART0"]
    B2 --> U1
    B1 -- Không --> U1{"Có lệnh UART0 từ Pi?\n(HB / ALERT / CFG_* / WHOAMI)"}
    U1 -- Có --> U2["• Nếu HB: cập nhật lastPiHbMs, TẮT Wi-Fi nếu đang bật\n• Nếu ALERT: chia gói 20B -> BLE Notify tới ĐT\n• Nếu CFG_*: lưu vào NVS Flash"]
    U2 --> W1
    U1 -- Không --> W1{"Pi im lặng >= 3.5s?\n(millis - lastPiHbMs >= 3500)"}
    W1 -- Có --> W2["Bật Wi-Fi STA (On-Demand Survival)\nĐủ 4s -> POST /api/v1/esp/bridge_telemetry\n(GPS sống UART2 + CO2 cuối)"]
    W2 --> P1
    W1 -- Không --> P1["Đủ 1s: gửi FDBLE JSON lên Pi\nĐủ 2s & BLE nối: gửi GPS JSON (20B) sang ĐT"]
    P1 --> G1
```

---

### 3.3. Lược đồ 5 — Biểu đồ trình tự vận hành thời gian thực (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    participant CAM as Camera IP (eth0)
    participant PI as Raspberry Pi 4 (Edge)
    participant ESP1 as ESP32 #1 + Loa + MQ-135
    participant ESP2 as ESP32 #2 + GPS NEO
    participant APP as Điện thoại Tài xế (BLE)
    participant SRV as Server Trung tâm

    Note over PI,ESP2: Pha khởi động: Pi định danh WHOAMI 2 ESP32, đồng bộ CFG_* vào NVS ESP2 & duy trì HB (1.5s)

    loop Vòng lặp giám sát liên tục
        CAM->>PI: Luồng RTSP 800x448 @ 20fps (đệm max_depth=1)
        ESP1-->>PI: FDESP JSON (CO2 ppm, ADC, vol) [500 ms]
        ESP2-->>PI: FDBLE JSON (GPS WGS-84, tốc độ, trạng thái BLE) [1000 ms]
    end

    alt Khi khối xử lý trên Pi kích hoạt cảnh báo vi phạm
        PI->>ESP1: VOICE:1..7 / ALARM:ON (UART 115200, <5ms)
        ESP1->>ESP1: Giải mã G.711 u-law -> DMA I2S -> MAX98357A phát loa
        PI->>ESP2: ALERT:<MÃ_CẢNH_BÁO>
        ESP2->>APP: BLE Notify (chia mảnh 20 byte)
        PI->>PI: Gom 10–20 ảnh JPEG (-3s..+7s) vào SQLite Spool
        PI->>SRV: POST /api/v1/violation_burst (Idempotency-Key)
        SRV-->>PI: HTTP 200 ACK -> Đánh dấu hoàn tất trên Spool
    end

    alt Khi tài xế thao tác trên APP_IOT qua BLE
        APP->>ESP2: BLE Write (MUTE / DISMISS_ALARM / MODE_* / CALIBRATE / SOS)
        ESP2->>PI: EVT,BLE_ACTION,<LỆNH>
        PI->>ESP1: MUTE / ALARM:OFF (khi tắt cảnh báo âm thanh)
        PI->>SRV: Đồng bộ sự kiện qua POST /api/v1/telemetry
    end

    alt Khi Raspberry Pi 4 ngưng phản hồi >= 3.5 giây
        ESP2->>ESP2: Hết thời gian chờ HB (3.5s) -> Bật Wi-Fi STA (đọc NVS)
        ESP2->>SRV: POST /api/v1/esp/bridge_telemetry (GPS sống + CO2) [4s]
    end
```

### 3.4. Nguyên lý hoạt động phần mềm nhúng & điều phối IoT theo các lược đồ

- **Khởi động và nhận diện thiết bị tự động:** Ngay khi cấp điện, hệ điều hành Linux trên Pi 4 ánh xạ 2 chip `CP2102` giống nhau theo địa chỉ cổng USB vật lý (`udev KERNELS 1-1.4` và `1-1.3`), đồng thời phần mềm điều phối gửi lệnh `WHOAMI` kiểm chứng lại vai trò (`AUDIO_MQ135_NODE` và `COMMS_BLE_GPS_HUB`) để chống cắm nhầm dây.
- **Vòng lặp phản xạ thời gian thực không nghẽn:** Trên ESP32 #1, hàm `pollDuringAudio()` liên tục kiểm tra bộ đệm nhận UART trong lúc đang đẩy dữ liệu DMA ra I2S, nhờ đó lệnh `STOP`, `MUTE` hoặc cảnh báo ưu tiên cao hơn có thể ngắt loa ngay lập tức thay vì chờ phát hết câu thoại.
- **Giám sát nhịp tim (*Heartbeat Watchdog*) và chuyển mạch cứu sinh:** Khi Pi 4 hoạt động ổn định, bản tin `HB` gửi sang ESP32 #2 mỗi `1.5s` giữ radio Wi-Fi luôn tắt để tiết kiệm năng lượng và không gây nhiễu kênh BLE. Ngay khi mất `HB ≥ 3.5s`, giải thuật trên ESP32 #2 tự chuyển sang chế độ cứu sinh, đẩy trực tiếp vị trí GPS sống từ UART2 lên Server.

---

## CHƯƠNG 4. TÍCH HỢP IOT ĐỐI VỚI PHẦN CỨNG VÀ KỸ THUẬT XỬ LÝ DỮ LIỆU

### 4.1. Lược đồ 6 — Sơ đồ tích hợp Phần cứng – Giao thức Truyền thông IoT

```mermaid
flowchart LR
    subgraph HW["LỚP PHẦN CỨNG (HARDWARE)"]
        H_CAM["Camera IP\n(RJ45 eth0)"]
        H_ESP1["ESP32 #1\n(I2S Loa + ADC MQ-135)"]
        H_ESP2["ESP32 #2\n(UART2 GPS + BLE + Wi-Fi)"]
        H_PI["Raspberry Pi 4\n(Linux + udev + SQLite)"]
    end

    subgraph PROTO["LỚP GIAO THỨC & TÍCH HỢP IOT"]
        P_ETH["RTSP / TCP\nlow_delay, nobuffer"]
        P_U1["USB-UART 115200\nudev 1-1.4 + WHOAMI\n+ Strict ACK/NACK"]
        P_U2["USB-UART 115200\nudev 1-1.3 + WHOAMI\n+ HB 1.5s + NVS CFG"]
        P_BLE["BLE NUS (UUID 6E400001)\nMTU 185, Chunk 20B"]
        P_HTTP["HTTP(S) Keep-Alive\nBearer Token RBAC\n+ Spool 512MB + Idempotency-Key"]
        P_SURV["On-Demand Wi-Fi STA\n(Khi Pi im >=3.5s)"]
    end

    subgraph CLOUD["LỚP DỊCH VỤ & ỨNG DỤNG IOT"]
        C_SRV["Server Trung tâm\n• /api/v1/telemetry\n• /api/v1/violation_burst\n• /api/v1/commands/ack\n• /api/v1/esp/bridge_telemetry"]
        C_APP["APP_IOT (Tài xế)\n• Điều khiển BLE tức thì\n• /api/v1/phone/*"]
        C_DASH["Dashboard Quản trị\n• SSE Real-time\n• HTTP 206 Video"]
    end

    H_CAM --- P_ETH --- H_PI
    H_ESP1 --- P_U1 --- H_PI
    H_ESP2 --- P_U2 --- H_PI
    H_ESP2 --- P_BLE --- C_APP
    H_PI --- P_HTTP --- C_SRV
    H_ESP2 -.- P_SURV -.- C_SRV
    C_APP --- C_SRV
    C_SRV --- C_DASH
```

### 4.2. Bảng ánh xạ Phần cứng ↔ Giao thức IoT ↔ Bản tin dữ liệu

| Tuyến tích hợp | Thiết bị phần cứng | Giao thức & Lớp vật lý | Định dạng bản tin / API IoT | Cơ chế bảo đảm tin cậy |
|---|---|---|---|---|
| **1. Thu hình biên** | `Camera IP` → `Pi 4` | Ethernet `eth0` (`192.168.1.209` ↔ `192.168.1.210:554`), RTSP/TCP | `rtsp://192.168.1.210:554/...` (`nobuffer`, `low_delay`) | Hàng đợi `max_depth=1`; timeout `2.5s` tự nối lại khi mất luồng |
| **2. Phản xạ loa & Khí cabin** | `Pi 4` ↔ `ESP32 #1` (`MAX98357A`, `MQ-135`) | USB-UART (`CP2102`, `115200 baud`), cổng `1-1.4` → `/dev/esp_audio` | • Xuống: `VOICE:1..7`, `ALARM:ON/CONT/OFF`, `STOP`, `MUTE`, `VOL:10..100`, `WHOAMI`<br>• Lên: `FDESP:{co2_ppm, raw_adc, co2_level, vol, heap}` (`500ms`), `EVT,ACK/NACK` | Ghim cổng `udev KERNELS` + `WHOAMI`; tắt `HUPCL/DTR/RTS` tránh tự reset ESP32 khi mở cổng; ghi non-blocking `< 5 ms` |
| **3. Định vị GPS & Cầu cấu hình** | `Pi 4` ↔ `ESP32 #2` (`GPS NEO`) | • Pi ↔ ESP2: USB-UART `115200`, cổng `1-1.3` → `/dev/esp_ble`<br>• GPS ↔ ESP2: UART2 `9600` (`GPIO16/17`) | • GPS → ESP2: NMEA `$GPRMC/$GNRMC/$GPGGA`<br>• ESP2 → Pi: `FDBLE:{lat, lon, speed, sats, hdop, ble}` (`1s`), `EVT,BLE_ACTION`<br>• Pi → ESP2: `HB:{co2}` (`1.5s`), `ALERT`, `CFG_SERVER/TOKEN/WIFI/VEHICLE` | Kiểm tra XOR checksum `*HH`; đồng bộ cấu hình tự động từ Pi vào NVS Flash của ESP32 #2 (không phải nạp lại firmware khi đổi Server/Wi-Fi) |
| **4. Điều khiển không dây buồng lái** | `ESP32 #2` ↔ `Điện thoại Tài xế` | **BLE NUS** [6] (`6E400001-...`, RX `0002`, TX `0003`), mở không PIN | • ĐT → ESP2: `MUTE`, `DISMISS_ALARM`, `MODE_AUTO/PAUSE/SLEEP`, `CALIBRATE`, `SOS`, `ACK`, `REST_*`<br>• ESP2 → ĐT: `ALERT:...`, `GPS:{...}` (`2s`) | Thiết lập `MTU = 185` kèm chia mảnh `20 byte`/gói notify, tránh cắt cụt gói JSON trên thiết bị Android |
| **5. Đồng bộ Biên – Máy chủ** | `Pi 4` ↔ `Server Trung tâm` | Wi-Fi / 4G → **HTTP(S) Keep-Alive**, xác thực `Bearer Token` | • `POST /api/v1/telemetry` (`1.5s`, kèm nhận lệnh & cấu hình 2 chiều)<br>• `POST /api/v1/violation_burst` (`multipart/form-data` 10–20 ảnh JPEG)<br>• `POST /api/v1/commands/ack` | Giữ kết nối TCP (`requests.Session`); đệm cục bộ `SQLite Spool` (`512 MB`) + `Idempotency-Key` chống mất và chống trùng bằng chứng khi mất mạng; hỗ trợ `RUN_MODE=local\|server` |
| **6. Tuyến truyền cứu sinh** | `ESP32 #2` → `Server Trung tâm` | **On-Demand Wi-Fi STA** → HTTP(S) | `POST /api/v1/esp/bridge_telemetry` (`4s`) | Chỉ bật Wi-Fi khi mất `HB` từ Pi `≥ 3.5s`, dùng cấu hình NVS gửi tọa độ GPS thật; tự tắt Wi-Fi khi Pi hồi phục |

---

### 4.3. Các kỹ thuật xử lý và phân tích dữ liệu tại tầng Phần cứng – IoT

> *(Phân hệ AI được trình bày riêng ở phần của thành viên AI; mục dưới đây tổng hợp ngắn gọn các kỹ thuật xử lý tín hiệu và dữ liệu triển khai trực tiếp trên phần cứng nhúng và kênh truyền IoT.)*

1. **Lọc nhiễu tín hiệu cảm biến khí `MQ-135` bằng bộ lọc EMA và bảo vệ khởi động nguội (`Warm-up Guard`):**
   - Điện áp analog sau cầu phân áp được số hóa bởi ADC 12-bit (`0..4095`) trên ESP32 #1 ở tần số `10 Hz` (`100 ms`), quy đổi tuyến tính sang giá trị ước lượng ban đầu $x_t = \frac{\text{ADC}_{\text{raw}}}{4095} \times 2000\text{ (ppm)}$, sau đó làm mượt bằng bộ lọc trung bình trượt hàm mũ (Exponential Moving Average — EMA) với hệ số $\alpha = 0.35$:
     $$y_t = \alpha \cdot x_t + (1 - \alpha) \cdot y_{t-1}$$
   - Trong `25 giây` đầu sau khi cấp nguồn (`MQ_WARMUP_MS = 25000 ms`), hệ thống chỉ ghi nhận telemetry mà **khóa cờ cảnh báo** để tránh nhiễu nhiệt từ phần tử đốt nóng của cảm biến [4]. Khi kết thúc giai đoạn làm nóng, giá trị $y_t$ được phân 3 mức (`< 1000 ppm`: bình thường; `≥ 1000 ppm`: cảnh báo mức 1; `≥ 1500 ppm`: cảnh báo mức 2) kèm thời gian giãn cách `15s`.
2. **Kiểm lỗi chuỗi NMEA-0183 và lọc chống trôi tọa độ GPS bằng công thức Haversine:**
   - Mọi bản tin từ module GPS NEO đều được kiểm tra toàn vẹn bằng phép toán **XOR Checksum** trên các ký tự giữa `$` và `*` so khớp với 2 ký tự thập lục phân `*HH` theo chuẩn NMEA-0183 [5]; các câu bị cắt cụt hoặc sai checksum bị loại bỏ ngay trên ESP32 #2.
   - Để chống hiện tượng tọa độ nhảy vị trí khi xe dừng nhưng không làm "đóng băng" vị trí khi xe di chuyển chậm, ESP32 #2 tính khoảng cách dịch chuyển $d$ giữa tọa độ cũ và tọa độ mới bằng công thức **Haversine** (bán kính Trái Đất $R = 6\,371\,008.8\text{ m}$): nếu vận tốc $v \ge 1.5\text{ km/h}$ hoặc $d \ge 4.0\text{ m}$ thì cập nhật trực tiếp tọa độ mới; nếu xe đứng yên ($d < 4.0\text{ m}$) thì áp dụng làm mượt EMA ($0.8 \cdot \text{old} + 0.2 \cdot \text{new}$).
3. **Giải nén âm thanh chuẩn ITU-T G.711 µ-law và truyền DMA trên bus I2S:**
   - 7 câu thoại cảnh báo tiếng Việt được nén theo chuẩn **ITU-T G.711 µ-law** (8-bit, tần số lấy mẫu `16 kHz`) [7] để giảm 50% dung lượng bộ nhớ Flash của ESP32 #1 so với PCM 16-bit gốc. Khi có lệnh phát, hàm `ulawDecode()` giải nén trực tiếp từng mẫu sang 16-bit PCM, nhân hệ số âm lượng `VOL` (lưu trong NVS) và đẩy ra mạch `MAX98357A` qua 8 bộ đệm DMA (`8 × 256` mẫu), giúp phát âm thanh liên tục không giật và phản hồi `< 5 ms`.
4. **Cơ chế lưu đệm bất đồng bộ và đảm bảo tính lũy đẳng (`SQLite Spool` + `Idempotency-Key`):**
   - Để thích ứng với mạng di động 4G chập chờn trên xe, thay vì gửi trực tiếp hoặc nén video MP4 nặng CPU tại Pi 4, hệ thống ghi chuỗi 10–20 ảnh JPEG vi phạm vào hàng đợi bền vững **SQLite Spool** (chế độ WAL, giới hạn dung lượng `512 MB`) [8]. Mỗi sự kiện gắn một mã duy nhất `Idempotency-Key`; lỗi mạng không hủy bản ghi mà tự động gửi lại khi có mạng, đồng thời Server dùng khóa này để chống ghi trùng dữ liệu.

---

## CHƯƠNG 5. DANH MỤC LƯỢC ĐỒ, TÀI LIỆU THAM KHẢO VÀ QUY CHUẨN VẼ HÌNH

### 5.1. Danh mục 6 Lược đồ chuẩn đưa vào báo cáo ký duyệt và biện luận

| Mã lược đồ | Tên lược đồ | Vị trí | Giá trị trình bày & biện luận |
|---|---|---|---|
| **Lược đồ 1** | Sơ đồ khối móc nối các linh kiện phần cứng | Mục 1.1 | Chứng minh kiến trúc đấu nối vật lý: nguồn Buck 5V/3A cô lập loa, phân áp MQ-135, tách 2 ESP32, Ethernet riêng cho Camera, UART2 trực tiếp cho GPS. |
| **Lược đồ 2** | Sơ đồ khối chức năng và vận hành hệ thống | Mục 2.1 | Chỉ rõ vai trò quản lý, tín hiệu vào/ra và cơ chế phối hợp vận hành của từng thiết bị. |
| **Lược đồ 3** | Sơ đồ kiến trúc 5 tầng phát triển chức năng tuần tự | Mục 3.1 | Thể hiện tư duy thiết kế phân tầng từ lớp phần cứng vật lý đến lớp ứng dụng và dòng điều khiển ngược. |
| **Lược đồ 4** | Lưu đồ giải thuật phần mềm nhúng trên ESP32 #1 & ESP32 #2 | Mục 3.2 | Chứng minh nguyên lý lập trình nhúng thời gian thực: lọc EMA + warm-up 25s + ngắt âm thanh I2S; giải mã NMEA + BLE NUS + watchdog HB `3.5s`. |
| **Lược đồ 5** | Biểu đồ trình tự vận hành thời gian thực (Sequence Diagram) | Mục 3.3 | Làm rõ thứ tự trao đổi bản tin giữa 6 thành phần trong kịch bản cảnh báo `<5ms`, thao tác BLE tài xế và cứu sinh khi Pi ngắt. |
| **Lược đồ 6** | Sơ đồ tích hợp Phần cứng – Giao thức Truyền thông IoT | Mục 4.1 | Khẳng định tính IoT của hệ thống qua sự khớp nối đồng bộ giữa phần cứng, giao thức chuẩn và các API dịch vụ. |

---

### 5.2. Danh mục Tài liệu tham khảo (TLTK)

- **[1]** Raspberry Pi Ltd., *Raspberry Pi 4 Model B Datasheet*, Official Hardware Documentation, 2023.
- **[2]** Espressif Systems, *ESP32 Series Datasheet & ESP32 Technical Reference Manual (ADC, UART, I2S, NVS, BLE/Wi-Fi)*, Version 4.x.
- **[3]** Analog Devices / Maxim Integrated, *MAX98357A/MAX98357B Tiny, Low-Cost, PCM Class D Amplifier with Class AB Performance Datasheet*, Rev. 12.
- **[4]** Winsen Electronics / Hanwei Electronics, *MQ-135 Air Quality Gas Sensor Technical Data Manual*.
- **[5]** u-blox AG, *NEO-6 / NEO-M8 u-blox GNSS Modules Data Sheet & Receiver Description Including Protocol Specification (NMEA-0183)*.
- **[6]** Nordic Semiconductor, *Nordic UART Service (NUS) — Bluetooth Low Energy GATT Service Specification (UUID `6E400001-B5A3-F393-E0A9-E50E24DCCA9E`)*.
- **[7]** ITU-T Recommendation G.711, *Pulse Code Modulation (PCM) of Voice Frequencies (µ-law Companding)*, International Telecommunication Union.
- **[8]** SQLite Consortium, *Write-Ahead Logging (WAL) & Atomic Commit in SQLite*, Official Technical Documentation.

---

### 5.3. Quy chuẩn vẽ hình tối giản dành cho AI Agent (Canva / Diagram Generator)

> **Chỉ thị bắt buộc khi dựng 6 lược đồ trên Canva:** Giữ phong cách **sơ đồ kỹ thuật học thuật tối giản (IEEE / Technical Report Style)** để in và đóng báo cáo nộp giảng viên — **không dùng nhiều màu sắc lòe loẹt**.

1. **Giới hạn bảng màu (Tối đa 2–3 tông màu trung tính/học thuật):**
   - **Nền bản vẽ:** Trắng tinh `#FFFFFF`.
   - **Màu chính (Viền khối, chữ, mũi tên chuẩn):** Xanh navy đậm `#1E3A5F` hoặc Xám than `#1F2937`.
   - **Màu nền phân vùng nhóm lớn:** Xám rất nhạt `#F3F4F6` hoặc Xanh dương cực nhạt `#EFF6FF` (không tô mỗi khối con một màu riêng).
   - **Màu nhấn (tối đa 1 màu, dùng tiết chế):** Đỏ sẫm `#B91C1C` hoặc Cam sẫm `#C2410C` — *chỉ* dùng khi cần tách biệt rõ nét đường cấp nguồn công suất hoặc đường cứu sinh nét đứt.
2. **Phân biệt loại đường nối bằng KIỂU NÉT (thay vì thêm màu):**
   - **Đường cấp nguồn:** Nét liền dày (`2.5–3 px`).
   - **Đường dữ liệu & điều khiển chính:** Nét liền chuẩn (`1.5 px`), đúng chiều mũi tên (1 chiều / 2 chiều).
   - **Đường cứu sinh (On-Demand Wi-Fi) / dòng điều khiển ngược tầng:** Nét đứt (`dashed 1.5 px`).
   - **Lưu đồ giải thuật (Lược đồ 4):** Dùng đúng ký hiệu tiêu chuẩn (Oval = Bắt đầu, Hình chữ nhật = Xử lý, Hình thoi = Điều kiện rẽ nhánh Có/Không).
3. **Bố cục & Kỷ luật nội dung:**
   - Khổ ngang **16:9** hoặc tỷ lệ rộng vừa trang A4, font không chân rõ nét (`Inter`/`Roboto`/`Arial`), căn lưới thẳng hàng, nhãn trên mũi tên ngắn gọn 1–2 dòng không đè chéo lên nhau.
   - **Không tự ý thêm linh kiện ngoài danh sách Chương 1** và **không đi sâu vẽ kiến trúc bên trong mô hình AI** (khối AI thuộc phần báo cáo riêng).

---

## PHỤ LỤC: MÔ HÌNH ĐÓNG GÓI THIẾT BỊ `[CHỜ BỔ SUNG TỪ BẢN VẼ]`

*(Sẽ bổ sung hình ảnh/bản vẽ cơ khí hộp đóng gói, kích thước tổng thể, bố trí các mặt cổng kết nối và phương án lắp đặt trên xe sau khi hoàn thiện bản vẽ.)*
