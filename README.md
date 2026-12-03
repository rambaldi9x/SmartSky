# HỆ THỐNG QUẢN LÝ & ĐIỀU HÀNH HÀNG KHÔNG THÔNG MINH – SMARTSKY (SAMS v3.0)

**Đơn vị thực hiện:** Nhóm 8 (`Điền Văn Công [PM]`, `Phạm Thị Thanh Huyền`, `Nguyễn Văn Toàn`, `Nguyễn Thị Anh Đào`, `Nguyễn Khánh`, `Cao Hồng Sơn`)  
**Chuẩn tuân thủ:** Thiết kế 02 bước (Dự án Nhóm A – 2.000 tỷ VNĐ, 06 cảng HK trọng điểm) theo **Nghị định 45/2026/NĐ-CP** & Phương án **An toàn thông tin Cấp độ 3** (Nghị định 85/2016/NĐ-CP).

---

## 1. Kiến trúc Công nghệ Full-Stack Containerized (5 Dịch vụ)

| Dịch vụ (Container) | Công nghệ / Phiên bản | Cổng (Port) | Vai trò trong kiến trúc SAMS |
| :--- | :--- | :---: | :--- |
| **`smartsky-frontend`** | **React 18 + Vite 5 + TailwindCSS + Chart.js + Nginx 1.27** | `3000` | SPA Glassmorphism **7 phân hệ** (gồm *Báo cáo & Thống kê*), Tìm kiếm `Ctrl+K`, Bản đồ bay VN, QR Canvas & Proxy `/api/v1` |
| **`smartsky-backend`** | **Java 21 + Spring Boot 3.3.5** (JPA, Security JWT, Validation, Actuator) | `8080` | Xử lý 10 Use Cases (`UC-01`..`UC-10`), `/analytics/report`, `/search`, `/aircrafts`, ký số HMAC-SHA256, IoT 2,5s & Hybrid AI |
| **`smartsky-postgres`** | **PostgreSQL 16 Alpine** (`database/init.sql`) | `5432` | CSDL quan hệ **15 bảng 3NF** (**12 bảng nghiệp vụ cốt lõi** + `app_user`, `ai_prediction_log`, `audit_log`) |
| **`smartsky-redis`** | **Redis 7 Alpine** (AOF Persistence) | `6379` | Khóa ghế phân tán (`SET NX EX 600` TTL 10 phút), cờ chống quét vé QR lần 2 & đếm sai mật khẩu |
| **`smartsky-kafka`** | **Apache Kafka 3.8 KRaft** (Không cần ZooKeeper) | `29092` | Event Streaming bất đồng bộ qua 4 topic: `flight.status`, `booking.qr`, `baggage.rfid`, `ground.iot` |

---

## 2. Cấu trúc Thư mục Mã nguồn

```text
SmartSky/
├── docker-compose.yml              # Điều phối 5 container (PostgreSQL, Redis, Kafka, Backend, Frontend)
├── .env.example                    # Biến môi trường mẫu (JWT Secret, HMAC Secret, DB Credentials)
├── README.md                       # Tài liệu hướng dẫn triển khai & đối chiếu 10 Use Cases
├── database/
│   └── init.sql                    # DDL khởi tạo 15 bảng PostgreSQL 3NF + ràng buộc toàn vẹn + dữ liệu mẫu
├── backend/                        # Ứng dụng Java 21 Spring Boot 3.3.5
│   ├── Dockerfile                  # Multi-stage build (Maven 3.9 Temurin 21 -> JRE 21 Alpine)
│   ├── pom.xml                     # Phụ thuộc Spring Data JPA, Redis, Kafka, Security, JJWT
│   └── src/
│       ├── main/java/.../smartsky/
│       │   ├── config/             # JwtService, SecurityConfig (JWT 401/403 + RBAC), KafkaTopicConfig, DataInitializer
│       │   ├── controller/         # 5 REST Controllers (/auth, /airports, /aircrafts, /flights, /bookings, /qr, /baggage, /iot, /ai, /analytics, /search)
│       │   ├── dto/                # DTO Request/Response kèm Bean Validation (@Valid)
│       │   ├── entity/             # 15 JPA Entities ánh xạ chuẩn CSDL PostgreSQL
│       │   ├── repository/         # 15 Spring Data JPA Repositories
│       │   └── service/            # RedisLockService, KafkaEventStreamService, HMAC-SHA256, AI Hybrid & Analytics
│       └── test/java/...           # JUnit 5 Unit Tests kiểm thử quy tắc nghiệp vụ hàng không
└── frontend/                       # Ứng dụng React 18 Glassmorphism SPA
    ├── Dockerfile                  # Multi-stage build (Node 20 Vite Build -> Nginx 1.27 Alpine)
    ├── nginx.conf                  # Cấu hình SPA fallback & Reverse Proxy /api/ sang backend:8080
    ├── package.json                # React 18, Chart.js, qrcode, TailwindCSS
    └── src/
        ├── api/client.js           # HTTP Fetch wrapper tự động đính kèm Bearer JWT Token
        ├── components/             # Sidebar (7 Tab), Icons, GlobalSearchModal (Ctrl+K), LoginModal, QrTicketModal
        └── pages/                  # 7 phân hệ: DashboardPage, OperationsPage, FleetCrewPage, BookingQrPage, BaggageIotPage, MaintAiPage, ReportsPage
```

---

## 3. Hướng dẫn Khởi chạy Nhanh bằng Docker Compose

```bash
cd SmartSky
docker compose up --build -d
docker compose ps
```

- **Giao diện Web React SmartSky:** `http://localhost:3000`
- **Spring Boot Healthcheck & API:** `http://localhost:8080/actuator/health` | `http://localhost:8080/api/v1/analytics/dashboard`

---

## 4. Danh sách Tài khoản Phân quyền RBAC (UC-01 – ATTT Cấp độ 3)

Mật khẩu mặc định: **`SmartSky@2026`** *(Chuyển nhanh tại menu Avatar **`N8`** góc phải trên; sai mật khẩu 5 lần khóa 15 phút)*.

| Tài khoản | Vai trò RBAC | Tab hiển thị | Nhân sự phụ trách (Nhóm 8) | Quyền hạn nghiệp vụ chính |
| :--- | :---: | :---: | :--- | :--- |
| `admin` | `ADMIN` | `7/7` | Điền Văn Công | Toàn quyền 11 phân hệ, Audit Trail & Xuất CSV Báo cáo |
| `occ` | `OCC` | `5/7` | Phạm Thị Thanh Huyền | Tổng quan, Sân bay/Lịch bay, Tổ bay FDP, Bảo dưỡng/AI & Báo cáo |
| `ground` | `GROUND` | `3/7` | Nguyễn Thị Anh Đào | Quét vé QR tại Gate, Hành lý BAG-QR/RFID, IoT & Trạng thái bay |
| `mro` | `MRO` | `3/7` | Nguyễn Khánh | Bảo dưỡng A/C-Check, Ký CRS mở khóa tàu bay, AI Dự báo & IoT |
| `pax` | `PASSENGER` | `2/7` | Cao Hồng Sơn | Tra cứu lịch bay chỉ đọc, chọn ghế Redis Lock & xem Vé QR cá nhân |

---

## 5. Ma trận Đối chiếu 10 Use Cases với REST API & Phân hệ React

| Mã UC | Tên Use Case trong Báo cáo | Endpoint Backend (Spring Boot) | Phân hệ React | Hạ tầng tích hợp |
| :---: | :--- | :--- | :--- | :--- |
| **UC-01** | Đăng nhập RBAC, Khóa 5 lần & Global Search | `POST /api/v1/auth/login`, `/recover`, `GET /search` | `LoginModal.jsx`, `GlobalSearchModal.jsx` | JWT 401/403 + Redis + AuditLog |
| **UC-02** | Quản trị Sân bay chuẩn IATA & Đường bay | `GET/POST/PUT /api/v1/airports`, `/routes` | `OperationsPage.jsx` | PostgreSQL 3NF |
| **UC-03** | Lập & Điều hành Lịch bay (chặn tàu MRO) | `GET/POST /flights`, `PATCH /flights/{id}/status` | `OperationsPage.jsx` | PostgreSQL + Kafka `flight.status` |
| **UC-04** | Quản lý Đội tàu bay (1.500h) & Tổ bay FDP | `GET/POST /aircrafts`, `POST /crew/assign` | `FleetCrewPage.jsx` | PostgreSQL Check Rules |
| **UC-05** | Đặt chỗ giữ ghế phân tán & Cấp vé PNR/QR | `POST /api/v1/bookings`, `GET /tickets` | `BookingQrPage.jsx` | Redis `SET NX EX 600` + HMAC-SHA256 |
| **UC-06** | Quét xác thực vé QR một lần tại Gate | `POST /api/v1/qr/checkin` | `BookingQrPage.jsx`, `QrTicketModal.jsx` | Redis Atomic One-Time Scan + Kafka |
| **UC-07** | Đăng ký Hành lý QR/RFID & Đối chiếu PPBM | `POST /api/v1/baggage`, `POST /baggage/{tag}/scan-next` | `BaggageIotPage.jsx` | IATA 753 + Kafka `baggage.rfid` |
| **UC-08** | Giám sát Cảm biến Mặt đất IoT live (2,5s) | `GET /api/v1/iot/sensors`, `POST /iot/toggle` | `BaggageIotPage.jsx` | Spring `@Scheduled` + Kafka `ground.iot` |
| **UC-09** | Lập kế hoạch Bảo dưỡng MRO & Ký CRS | `POST /api/v1/maintenance`, `POST /{id}/complete` | `MaintAiPage.jsx` | Khóa chéo khai thác BR-04 |
| **UC-10** | Dự báo AI, Tổng quan BI & Báo cáo Audit | `POST /ai/predict-delay`, `GET /analytics/dashboard`, `/report` | `MaintAiPage`, `DashboardPage`, `ReportsPage` | Hybrid AI + Chart.js + SVG Map + CSV |
