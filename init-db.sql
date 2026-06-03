-- =============================================================================
-- Student Rental Finder — Database Schema Initialization
-- PostgreSQL 16+
-- =============================================================================
-- Chạy script này để khởi tạo toàn bộ schema cho ứng dụng Student Rental Finder.
-- Script có thể chạy nhiều lần (idempotent) nhờ IF NOT EXISTS.
-- =============================================================================

-- Bật extension uuid-ossp để sinh UUID tự động
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- ENUM TYPES
-- Tạo tất cả enum trước khi tạo bảng
-- =============================================================================

-- Vai trò người dùng
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('student', 'landlord');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Trạng thái vòng đời tin trọ
DO $$ BEGIN
    CREATE TYPE listing_status AS ENUM ('pending', 'active', 'rejected', 'expired', 'deleted');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Trạng thái phòng (còn trống / đã thuê)
DO $$ BEGIN
    CREATE TYPE room_status AS ENUM ('available', 'rented');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Loại media (ảnh / video)
DO $$ BEGIN
    CREATE TYPE media_type AS ENUM ('image', 'video');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Trạng thái lịch hẹn xem trọ
DO $$ BEGIN
    CREATE TYPE appointment_status AS ENUM ('pending', 'confirmed', 'rejected', 'completed');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Nền tảng thiết bị nhận thông báo
DO $$ BEGIN
    CREATE TYPE device_platform AS ENUM ('web');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- =============================================================================
-- TABLE: users
-- Lưu thông tin tài khoản người dùng (sinh viên và chủ trọ)
-- =============================================================================
CREATE TABLE IF NOT EXISTS users (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    email               VARCHAR(255)    NOT NULL UNIQUE,
    password_hash       VARCHAR(255)    NOT NULL,
    full_name           VARCHAR(255)    NOT NULL,
    phone               VARCHAR(20),
    role                user_role       NOT NULL,
    email_verified      BOOLEAN         NOT NULL DEFAULT FALSE,
    is_locked           BOOLEAN         NOT NULL DEFAULT FALSE,
    locked_until        TIMESTAMP WITH TIME ZONE,
    failed_login_count  INTEGER         NOT NULL DEFAULT 0,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index cho tìm kiếm theo email (đăng nhập, kiểm tra trùng)
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- Index cho lọc theo vai trò
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- =============================================================================
-- TABLE: listings
-- Lưu thông tin tin trọ do chủ trọ đăng
-- =============================================================================
CREATE TABLE IF NOT EXISTS listings (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    landlord_id         UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title               VARCHAR(500)    NOT NULL,
    address             TEXT            NOT NULL,
    city                VARCHAR(100)    NOT NULL,
    district            VARCHAR(100)    NOT NULL,
    latitude            DECIMAL(10, 7),
    longitude           DECIMAL(10, 7),
    price               DECIMAL(15, 2)  NOT NULL,
    area                DECIMAL(8, 2)   NOT NULL,
    available_rooms     INTEGER         NOT NULL DEFAULT 1,
    amenities           JSONB           NOT NULL DEFAULT '[]',
    house_rules         TEXT,
    transport_info      TEXT,
    electricity_cost    DECIMAL(10, 2),
    water_cost          DECIMAL(10, 2),
    status              listing_status  NOT NULL DEFAULT 'pending',
    room_status         room_status     NOT NULL DEFAULT 'available',
    expires_at          TIMESTAMP WITH TIME ZONE,
    view_count          INTEGER         NOT NULL DEFAULT 0,
    contact_view_count  INTEGER         NOT NULL DEFAULT 0,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index cho truy vấn theo chủ trọ
CREATE INDEX IF NOT EXISTS idx_listings_landlord_id ON listings (landlord_id);

-- Index cho lọc theo trạng thái (tìm kiếm chỉ trả về active)
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings (status);

-- Index cho lọc theo trạng thái phòng
CREATE INDEX IF NOT EXISTS idx_listings_room_status ON listings (room_status);

-- Index cho lọc theo thành phố và quận
CREATE INDEX IF NOT EXISTS idx_listings_city_district ON listings (city, district);

-- Index cho sắp xếp theo giá
CREATE INDEX IF NOT EXISTS idx_listings_price ON listings (price);

-- Index cho kiểm tra tin hết hạn (scheduled job)
CREATE INDEX IF NOT EXISTS idx_listings_expires_at ON listings (expires_at) WHERE status = 'active';

-- Index kết hợp cho tìm kiếm phổ biến (active + city)
CREATE INDEX IF NOT EXISTS idx_listings_status_city ON listings (status, city);

-- =============================================================================
-- TABLE: media
-- Lưu metadata ảnh và video đính kèm tin trọ
-- =============================================================================
CREATE TABLE IF NOT EXISTS media (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id          UUID            NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
    type                media_type      NOT NULL,
    original_url        TEXT            NOT NULL,
    thumbnail_url       TEXT,
    medium_url          TEXT,
    sort_order          INTEGER         NOT NULL DEFAULT 0,
    file_size_bytes     INTEGER,
    duration_seconds    INTEGER,        -- Chỉ dùng cho video
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index cho truy vấn media theo tin trọ, sắp xếp theo thứ tự hiển thị
CREATE INDEX IF NOT EXISTS idx_media_listing_id_sort ON media (listing_id, sort_order);

-- Index cho lọc theo loại media
CREATE INDEX IF NOT EXISTS idx_media_type ON media (type);

-- =============================================================================
-- TABLE: reviews
-- Lưu đánh giá của sinh viên về tin trọ
-- =============================================================================
CREATE TABLE IF NOT EXISTS reviews (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id          UUID            NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
    student_id          UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    overall_score       INTEGER         NOT NULL CHECK (overall_score BETWEEN 1 AND 5),
    cleanliness_score   INTEGER         NOT NULL CHECK (cleanliness_score BETWEEN 1 AND 5),
    security_score      INTEGER         NOT NULL CHECK (security_score BETWEEN 1 AND 5),
    landlord_score      INTEGER         NOT NULL CHECK (landlord_score BETWEEN 1 AND 5),
    location_score      INTEGER         NOT NULL CHECK (location_score BETWEEN 1 AND 5),
    content             TEXT            NOT NULL,
    is_hidden           BOOLEAN         NOT NULL DEFAULT FALSE,
    report_count        INTEGER         NOT NULL DEFAULT 0,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    -- Mỗi sinh viên chỉ được đánh giá một lần cho mỗi tin trọ
    CONSTRAINT uq_reviews_listing_student UNIQUE (listing_id, student_id)
);

-- Index cho truy vấn đánh giá theo tin trọ (lấy danh sách đánh giá)
CREATE INDEX IF NOT EXISTS idx_reviews_listing_id ON reviews (listing_id);

-- Index cho truy vấn đánh giá theo sinh viên
CREATE INDEX IF NOT EXISTS idx_reviews_student_id ON reviews (student_id);

-- Index cho lọc đánh giá không bị ẩn (tính điểm trung bình)
CREATE INDEX IF NOT EXISTS idx_reviews_listing_not_hidden ON reviews (listing_id) WHERE is_hidden = FALSE;

-- =============================================================================
-- TABLE: review_replies
-- Lưu phản hồi của chủ trọ cho đánh giá
-- =============================================================================
CREATE TABLE IF NOT EXISTS review_replies (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    review_id           UUID            NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
    landlord_id         UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    content             TEXT            NOT NULL,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    -- Mỗi đánh giá chỉ có tối đa một phản hồi từ chủ trọ
    CONSTRAINT uq_review_replies_review UNIQUE (review_id)
);

-- Index cho truy vấn phản hồi theo đánh giá
CREATE INDEX IF NOT EXISTS idx_review_replies_review_id ON review_replies (review_id);

-- =============================================================================
-- TABLE: review_reports
-- Lưu báo cáo vi phạm của người dùng về đánh giá
-- =============================================================================
CREATE TABLE IF NOT EXISTS review_reports (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    review_id           UUID            NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
    reporter_id         UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    reason              TEXT            NOT NULL,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    -- Mỗi người dùng chỉ báo cáo một lần cho mỗi đánh giá
    CONSTRAINT uq_review_reports_review_reporter UNIQUE (review_id, reporter_id)
);

-- Index cho đếm số báo cáo theo đánh giá
CREATE INDEX IF NOT EXISTS idx_review_reports_review_id ON review_reports (review_id);

-- =============================================================================
-- TABLE: review_media
-- Lưu ảnh/video đính kèm theo đánh giá
-- =============================================================================
CREATE TABLE IF NOT EXISTS review_media (
    id                  UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    review_id           UUID                NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
    type                VARCHAR(10)         NOT NULL CHECK (type IN ('image', 'video')),
    original_url        TEXT                NOT NULL,
    thumbnail_url       TEXT,
    medium_url          TEXT,
    sort_order          INTEGER             NOT NULL DEFAULT 0,
    file_size_bytes     BIGINT,
    duration_seconds    INTEGER,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_media_review_id ON review_media (review_id);

-- =============================================================================
-- TABLE: appointments
-- Lưu lịch hẹn xem trọ giữa sinh viên và chủ trọ
-- =============================================================================
CREATE TABLE IF NOT EXISTS appointments (
    id                  UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
    listing_id          UUID                NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
    student_id          UUID                NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    scheduled_at        TIMESTAMP WITH TIME ZONE NOT NULL,
    status              appointment_status  NOT NULL DEFAULT 'pending',
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index cho truy vấn lịch hẹn theo tin trọ
CREATE INDEX IF NOT EXISTS idx_appointments_listing_id ON appointments (listing_id);

-- Index cho truy vấn lịch sử lịch hẹn của sinh viên
CREATE INDEX IF NOT EXISTS idx_appointments_student_id ON appointments (student_id);

-- Index cho lọc theo trạng thái (scheduled job tự động hoàn thành)
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments (status);

-- Index cho scheduled job kiểm tra lịch hẹn sắp tới
CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at ON appointments (scheduled_at) WHERE status IN ('pending', 'confirmed');

-- Partial unique index: một sinh viên chỉ có 1 lịch hẹn đang hoạt động (pending/confirmed)
-- cho mỗi tin trọ tại một thời điểm
CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_active_per_student_listing
    ON appointments (listing_id, student_id)
    WHERE status IN ('pending', 'confirmed');

-- =============================================================================
-- TABLE: favorites
-- Lưu danh sách tin trọ yêu thích của sinh viên
-- =============================================================================
CREATE TABLE IF NOT EXISTS favorites (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id          UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    listing_id          UUID            NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
    created_at          TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),

    -- Mỗi sinh viên chỉ lưu yêu thích một lần cho mỗi tin trọ
    CONSTRAINT uq_favorites_student_listing UNIQUE (student_id, listing_id)
);

-- Index cho truy vấn danh sách yêu thích của sinh viên
CREATE INDEX IF NOT EXISTS idx_favorites_student_id ON favorites (student_id);

-- Index cho truy vấn số lượt yêu thích của tin trọ
CREATE INDEX IF NOT EXISTS idx_favorites_listing_id ON favorites (listing_id);

-- =============================================================================
-- TABLE: notification_settings
-- Lưu cài đặt thông báo của từng người dùng
-- =============================================================================
CREATE TABLE IF NOT EXISTS notification_settings (
    id                      UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id                 UUID        NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    listing_approved        BOOLEAN     NOT NULL DEFAULT TRUE,
    listing_expiry          BOOLEAN     NOT NULL DEFAULT TRUE,
    appointment_updates     BOOLEAN     NOT NULL DEFAULT TRUE,
    favorite_status_change  BOOLEAN     NOT NULL DEFAULT TRUE,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index cho truy vấn cài đặt theo người dùng (đã có UNIQUE constraint, index tự động)

-- =============================================================================
-- TABLE: device_tokens
-- Lưu token thiết bị để gửi push notification
-- =============================================================================
CREATE TABLE IF NOT EXISTS device_tokens (
    id          UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID            NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token       TEXT            NOT NULL,
    platform    device_platform NOT NULL DEFAULT 'web',
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index cho truy vấn token theo người dùng (gửi thông báo)
CREATE INDEX IF NOT EXISTS idx_device_tokens_user_id ON device_tokens (user_id);

-- Index để tránh lưu trùng token
CREATE UNIQUE INDEX IF NOT EXISTS uq_device_tokens_token ON device_tokens (token);

-- =============================================================================
-- Kết thúc script khởi tạo schema
-- =============================================================================
