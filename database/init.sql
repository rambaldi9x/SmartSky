-- ==============================================================================
-- HỆ THỐNG QUẢN LÝ & ĐIỀU HÀNH HÀNG KHÔNG THÔNG MINH – SMARTSKY (SAMS)
-- LƯỢC ĐỒ CƠ SỞ DỮ LIỆU POSTGRESQL 16 CHUẨN 3NF: 15 BẢNG (12 BẢNG LÕI + 03 BẢNG HỆ THỐNG)
-- ==============================================================================

-- [Hệ thống 1/3] Bảng Tài khoản & Phân quyền RBAC (5 vai trò: ADMIN, OCC, GROUND, MRO, PASSENGER)
CREATE TABLE IF NOT EXISTS app_user (
    user_id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(30) NOT NULL,
    failed_attempts INT DEFAULT 0,
    locked_until TIMESTAMP NULL,
    active BOOLEAN DEFAULT TRUE
);

-- [Lõi 1/12] Bảng Sân bay (Chuẩn mã IATA 3 ký tự)
CREATE TABLE IF NOT EXISTS airport (
    airport_code VARCHAR(3) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    city VARCHAR(80) NOT NULL,
    country VARCHAR(60) DEFAULT 'Việt Nam',
    gates_count INT NOT NULL CHECK (gates_count > 0),
    status VARCHAR(30) DEFAULT 'Hoạt động'
);

-- [Lõi 2/12] Bảng Đường bay (Điểm đi khác điểm đến)
CREATE TABLE IF NOT EXISTS route (
    route_id SERIAL PRIMARY KEY,
    origin_code VARCHAR(3) NOT NULL REFERENCES airport(airport_code),
    dest_code VARCHAR(3) NOT NULL REFERENCES airport(airport_code),
    distance_km INT NOT NULL CHECK (distance_km > 0),
    std_duration_min INT NOT NULL CHECK (std_duration_min > 0),
    CONSTRAINT chk_route_diff_airports CHECK (origin_code <> dest_code),
    CONSTRAINT uq_route_pair UNIQUE (origin_code, dest_code)
);

-- [Lõi 3/12] Bảng Đội tàu bay (Theo dõi ngưỡng bảo dưỡng định kỳ 1.500h)
CREATE TABLE IF NOT EXISTS aircraft (
    aircraft_id VARCHAR(15) PRIMARY KEY,
    model VARCHAR(60) NOT NULL,
    seat_capacity INT NOT NULL CHECK (seat_capacity > 0),
    flight_hours NUMERIC(8,1) DEFAULT 0,
    hour_limit NUMERIC(8,1) DEFAULT 1500,
    status VARCHAR(30) DEFAULT 'Sẵn sàng'
);

-- [Lõi 4/12] Bảng Nhân sự Tổ bay (Trần giờ bay an toàn FDP <= 100h/tháng)
CREATE TABLE IF NOT EXISTS crew_member (
    crew_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(40) NOT NULL,
    license_no VARCHAR(40) UNIQUE NOT NULL,
    monthly_hours NUMERIC(5,1) DEFAULT 0 CHECK (monthly_hours <= 100),
    status VARCHAR(30) DEFAULT 'Đang trực'
);

-- [Lõi 5/12] Bảng Lịch bay / Chuyến bay
CREATE TABLE IF NOT EXISTS flight (
    flight_id SERIAL PRIMARY KEY,
    flight_no VARCHAR(12) UNIQUE NOT NULL,
    route_id INT NOT NULL REFERENCES route(route_id),
    aircraft_id VARCHAR(15) NOT NULL REFERENCES aircraft(aircraft_id),
    dep_time VARCHAR(25) NOT NULL,
    arr_time VARCHAR(25) NOT NULL,
    gate VARCHAR(10) NOT NULL,
    status VARCHAR(30) DEFAULT 'Đúng giờ'
);

-- [Lõi 6/12] Bảng Phân công Tổ bay theo chuyến
CREATE TABLE IF NOT EXISTS flight_crew (
    assignment_id SERIAL PRIMARY KEY,
    flight_id INT NOT NULL REFERENCES flight(flight_id) ON DELETE CASCADE,
    crew_id INT NOT NULL REFERENCES crew_member(crew_id),
    assigned_role VARCHAR(40) NOT NULL,
    duty_hours NUMERIC(4,1) DEFAULT 2.5
);

-- [Lõi 7/12] Bảng Hành khách
CREATE TABLE IF NOT EXISTS passenger (
    passenger_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    id_card VARCHAR(40) UNIQUE NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    loyalty_tier VARCHAR(25) DEFAULT 'Bạc'
);

-- [Lõi 8/12] Bảng Đặt chỗ PNR (Chống trùng số ghế trên cùng chuyến bay, cho phép đặt lại ghế sau khi hủy)
CREATE TABLE IF NOT EXISTS booking (
    pnr_code VARCHAR(12) PRIMARY KEY,
    passenger_id INT NOT NULL REFERENCES passenger(passenger_id),
    flight_id INT NOT NULL REFERENCES flight(flight_id),
    seat_no VARCHAR(6) NOT NULL,
    cabin_class VARCHAR(25) NOT NULL,
    fare_vnd BIGINT NOT NULL,
    status VARCHAR(30) DEFAULT 'Đã xác nhận',
    booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_flight_seat
    ON booking (flight_id, seat_no)
    WHERE status <> 'Đã hủy';

-- [Lõi 9/12] Bảng Vé điện tử & Mã QR ký số HMAC-SHA256
CREATE TABLE IF NOT EXISTS ticket_qr (
    ticket_id VARCHAR(25) PRIMARY KEY,
    pnr_code VARCHAR(12) UNIQUE NOT NULL REFERENCES booking(pnr_code) ON DELETE CASCADE,
    qr_payload TEXT NOT NULL,
    hmac_sig VARCHAR(128) NOT NULL,
    checkin_status VARCHAR(30) DEFAULT 'Chờ Check-in',
    checkin_time TIMESTAMP NULL
);

-- [Lõi 10/12] Bảng Hành lý ký gửi QR / RFID 4 chặng chuẩn IATA 753
CREATE TABLE IF NOT EXISTS baggage_qr (
    baggage_tag VARCHAR(20) PRIMARY KEY,
    pnr_code VARCHAR(12) NOT NULL REFERENCES booking(pnr_code) ON DELETE CASCADE,
    weight_kg NUMERIC(5,1) NOT NULL CHECK (weight_kg > 0),
    is_overweight BOOLEAN DEFAULT FALSE,
    stage_idx INT DEFAULT 0 CHECK (stage_idx BETWEEN 0 AND 3),
    rfid_epc VARCHAR(40),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- [Lõi 11/12] Bảng Cảm biến Dịch vụ mặt đất IoT (Chu kỳ 2,5s)
CREATE TABLE IF NOT EXISTS ground_service_iot (
    sensor_id VARCHAR(20) PRIMARY KEY,
    flight_id INT NOT NULL REFERENCES flight(flight_id),
    sensor_name VARCHAR(80) NOT NULL,
    service_type VARCHAR(40) NOT NULL, -- FUEL, ENGINE_TEMP, STAIR, CATERING
    telemetry_val NUMERIC(6,1) NOT NULL,
    unit VARCHAR(10) NOT NULL,
    alert_threshold NUMERIC(6,1) NOT NULL,
    status VARCHAR(30) DEFAULT 'Bình thường',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- [Lõi 12/12] Bảng Lịch Bảo dưỡng tàu bay định kỳ A-Check / C-Check
CREATE TABLE IF NOT EXISTS maintenance_schedule (
    maint_id SERIAL PRIMARY KEY,
    aircraft_id VARCHAR(15) NOT NULL REFERENCES aircraft(aircraft_id),
    check_type VARCHAR(50) NOT NULL,
    scheduled_date VARCHAR(20) NOT NULL,
    technician_lead VARCHAR(80) DEFAULT 'Tổ Kỹ thuật MRO SmartSky',
    status VARCHAR(30) DEFAULT 'Đang bảo dưỡng',
    notes TEXT
);

-- [Hệ thống 2/3] Bảng Nhật ký Dự báo Trễ chuyến AI
CREATE TABLE IF NOT EXISTS ai_prediction_log (
    log_id SERIAL PRIMARY KEY,
    flight_id INT NOT NULL REFERENCES flight(flight_id),
    weather VARCHAR(40) NOT NULL,
    traffic_density VARCHAR(40) NOT NULL,
    ground_pct INT NOT NULL,
    delay_prob INT NOT NULL,
    risk_level VARCHAR(25) NOT NULL,
    advice TEXT NOT NULL,
    predicted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- [Hệ thống 3/3] Bảng Nhật ký Giám sát Hệ thống (Audit Trail)
CREATE TABLE IF NOT EXISTS audit_log (
    audit_id SERIAL PRIMARY KEY,
    actor VARCHAR(80) NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    detail TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ==============================================================================
-- DỮ LIỆU KHỞI TẠO MẪU (06 CẢNG HÀNG KHÔNG TRỌNG ĐIỂM)
-- ==============================================================================
INSERT INTO airport (airport_code, name, city, country, gates_count, status) VALUES
('HAN', 'Cảng HKQT Nội Bài', 'Hà Nội', 'Việt Nam', 24, 'Hoạt động'),
('SGN', 'Cảng HKQT Tân Sơn Nhất', 'TP. Hồ Chí Minh', 'Việt Nam', 28, 'Hoạt động'),
('DAD', 'Cảng HKQT Đà Nẵng', 'Đà Nẵng', 'Việt Nam', 16, 'Hoạt động'),
('CXR', 'Cảng HKQT Cam Ranh', 'Khánh Hòa', 'Việt Nam', 12, 'Hoạt động'),
('PQC', 'Cảng HKQT Phú Quốc', 'Kiên Giang', 'Việt Nam', 10, 'Hoạt động'),
('VCA', 'Cảng HKQT Cần Thơ', 'Cần Thơ', 'Việt Nam', 8, 'Hoạt động')
ON CONFLICT DO NOTHING;

INSERT INTO route (origin_code, dest_code, distance_km, std_duration_min) VALUES
('HAN', 'SGN', 1160, 130),
('SGN', 'HAN', 1160, 130),
('HAN', 'DAD', 630, 80),
('SGN', 'DAD', 610, 80),
('HAN', 'PQC', 1240, 135),
('SGN', 'CXR', 320, 60)
ON CONFLICT DO NOTHING;

INSERT INTO aircraft (aircraft_id, model, seat_capacity, flight_hours, hour_limit, status) VALUES
('VN-A881', 'Boeing 787-9 Dreamliner', 274, 1390.0, 1500.0, 'Sẵn sàng'),
('VN-A882', 'Airbus A350-900', 305, 860.0, 1500.0, 'Sẵn sàng'),
('VN-A883', 'Airbus A321neo', 203, 1120.0, 1500.0, 'Sẵn sàng'),
('VN-A884', 'Airbus A321ceo', 184, 640.0, 1500.0, 'Sẵn sàng'),
('VN-A885', 'Airbus A321neo', 203, 1485.0, 1500.0, 'Đang bảo dưỡng')
ON CONFLICT DO NOTHING;

INSERT INTO crew_member (full_name, role, license_no, monthly_hours, status) VALUES
('Cơ trưởng Lê Hoàng Nam', 'Cơ trưởng', 'VN-ATPL-1088', 78.0, 'Đang trực'),
('Cơ trưởng Vũ Minh Quân', 'Cơ trưởng', 'VN-ATPL-1092', 94.0, 'Sắp chạm trần'),
('Cơ phó Trần Quốc Bảo', 'Cơ phó', 'VN-CPL-2041', 66.0, 'Đang trực'),
('TV Trưởng Nguyễn Mai Lan', 'Tiếp viên trưởng', 'VN-CAB-3015', 72.0, 'Đang trực'),
('Tiếp viên Phạm Thu Hà', 'Tiếp viên', 'VN-CAB-3089', 92.5, 'Sắp chạm trần'),
('Cơ phó Đặng Hải Đăng', 'Cơ phó', 'VN-CPL-2099', 45.0, 'Đang nghỉ')
ON CONFLICT DO NOTHING;

INSERT INTO flight (flight_no, route_id, aircraft_id, dep_time, arr_time, gate, status) VALUES
('SS801', 1, 'VN-A881', '08:00', '10:10', 'G04', 'Đúng giờ'),
('SS802', 2, 'VN-A882', '09:30', '11:40', 'G12', 'Đang lên tàu'),
('SS803', 3, 'VN-A883', '11:15', '12:35', 'G06', 'Đúng giờ'),
('SS804', 4, 'VN-A884', '14:00', '15:20', 'G09', 'Trễ chuyến'),
('SS805', 5, 'VN-A882', '16:30', '18:45', 'G02', 'Đúng giờ')
ON CONFLICT DO NOTHING;

INSERT INTO passenger (full_name, id_card, email, phone, loyalty_tier) VALUES
('Điền Văn Công', '001098012420', 'cong.dv@smartsky.vn', '0337752555', 'Bạch Kim'),
('Phạm Thị Thanh Huyền', '001195005005', 'huyen.ptt@smartsky.vn', '0965842633', 'Vàng'),
('Nguyễn Văn Toàn', '001091045800', 'toan.nv@smartsky.vn', '0976650734', 'Vàng'),
('Nguyễn Thị Anh Đào', '001192042500', 'dao.nta@smartsky.vn', '0376411624', 'Bạc')
ON CONFLICT DO NOTHING;

-- 4 xe/cảm biến dịch vụ mặt đất cho từng chuyến bay trọng điểm
INSERT INTO ground_service_iot (sensor_id, flight_id, sensor_name, service_type, telemetry_val, unit, alert_threshold, status) VALUES
('IOT-801-FUEL', 1, 'Xe tiếp nhiên liệu Jet A-1', 'FUEL', 82.0, '%', 100.0, 'Đang phục vụ'),
('IOT-801-ENG', 1, 'Cảm biến nhiệt động cơ', 'ENGINE_TEMP', 88.5, '°C', 95.0, 'Bình thường'),
('IOT-801-STR', 1, 'Xe thang / Cầu ống lồng G04', 'STAIR', 100.0, '%', 100.0, 'Hoàn tất'),
('IOT-801-CAT', 1, 'Xe cung ứng suất ăn mặt đất', 'CATERING', 74.0, '%', 100.0, 'Đang phục vụ'),
('IOT-802-FUEL', 2, 'Xe tiếp nhiên liệu Jet A-1', 'FUEL', 95.0, '%', 100.0, 'Đang phục vụ'),
('IOT-802-ENG', 2, 'Cảm biến nhiệt động cơ', 'ENGINE_TEMP', 84.0, '°C', 95.0, 'Bình thường'),
('IOT-802-STR', 2, 'Xe thang / Cầu ống lồng G12', 'STAIR', 100.0, '%', 100.0, 'Hoàn tất'),
('IOT-802-CAT', 2, 'Xe cung ứng suất ăn mặt đất', 'CATERING', 100.0, '%', 100.0, 'Hoàn tất')
ON CONFLICT DO NOTHING;

INSERT INTO maintenance_schedule (aircraft_id, check_type, scheduled_date, technician_lead, status, notes) VALUES
('VN-A885', 'C-Check (Bảo dưỡng định kỳ 1500h)', '2026-11-20', 'Kỹ sư Nguyễn Khánh & Tổ MRO', 'Đang bảo dưỡng', 'Khóa tự động gán lịch bay thương mại theo BR-04'),
('VN-A882', 'A-Check (Kiểm tra định kỳ trước mùa cao điểm)', '2026-11-05', 'Tổ Kỹ thuật Nội Bài', 'Hoàn tất', 'Đã nghiệm thu CRS và mở khóa khai thác')
ON CONFLICT DO NOTHING;
