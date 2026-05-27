# Tài Liệu Thiết Kế Kỹ Thuật — Student Rental Finder

## Tổng Quan

**Student Rental Finder** là nền tảng web giúp sinh viên tìm kiếm phòng trọ và chủ trọ đăng tin cho thuê một cách hiệu quả, minh bạch. Ứng dụng giải quyết vấn đề thông tin phòng trọ phân tán, thiếu chuẩn hóa và không được xác thực trên các kênh mạng xã hội hiện tại.

### Mục Tiêu Kỹ Thuật

- Cung cấp giao diện web responsive (Next.js) cho cả hai vai trò: Sinh_Viên và Chủ_Trọ, tối ưu hiển thị trên cả desktop và mobile browser.
- Xây dựng backend RESTful API với khả năng mở rộng theo chiều ngang.
- Đảm bảo thời gian phản hồi tìm kiếm/lọc dưới 2 giây theo yêu cầu.
- Hỗ trợ upload và lưu trữ media (ảnh, video) an toàn và hiệu quả.
- Triển khai hệ thống thông báo real-time (push notification + email).

### Phạm Vi

Phiên bản đầu tiên bao gồm:
- Quản lý tài khoản (đăng ký, đăng nhập, xác thực email, khóa tài khoản)
- Đăng và quản lý tin trọ (biểu mẫu chuẩn, upload media, phê duyệt)
- Tìm kiếm và lọc tin trọ
- Xem chi tiết tin trọ (bản đồ, gallery, liên hệ)
- Đánh giá phòng trọ (có kiểm soát điều kiện)
- Đặt lịch xem trọ (workflow xác nhận, nhắc nhở)
- Thông báo đẩy và email

---

## Kiến Trúc

### Kiến Trúc Tổng Thể

Ứng dụng theo mô hình **Client–Server** với kiến trúc **Layered Architecture** phía backend và **Component-Based Architecture** phía frontend.

```mermaid
graph TB
    subgraph Client["Client Layer"]
        WEB["Web App\n(Next.js — Responsive)"]
    end

    subgraph Gateway["API Gateway / BFF"]
        GW["API Gateway\n(Rate Limiting, Auth)"]
    end

    subgraph Backend["Backend Services"]
        AUTH["Auth Service"]
        LISTING["Listing Service"]
        SEARCH["Search Service"]
        REVIEW["Review Service"]
        APPT["Appointment Service"]
        NOTIFY["Notification Service"]
        MEDIA["Media Service"]
    end

    subgraph Storage["Storage Layer"]
        PG[("PostgreSQL\n(Primary DB)")]
        ES[("Elasticsearch\n(Search Index)")]
        REDIS[("Redis\n(Cache + Session)")]
        S3["Object Storage\n(S3-compatible)"]
    end

    subgraph External["External Services"]
        EMAIL["Email Provider\n(SendGrid)"]
        MAP["Map Provider\n(Google Maps API)"]
    end

    WEB --> GW
    GW --> AUTH
    GW --> LISTING
    GW --> SEARCH
    GW --> REVIEW
    GW --> APPT
    GW --> NOTIFY
    GW --> MEDIA

    AUTH --> PG
    AUTH --> REDIS
    LISTING --> PG
    LISTING --> S3
    LISTING --> ES
    SEARCH --> ES
    SEARCH --> REDIS
    REVIEW --> PG
    APPT --> PG
    APPT --> REDIS
    NOTIFY --> EMAIL
    MEDIA --> S3
```

### Các Quyết Định Kiến Trúc

| Quyết định | Lựa chọn | Lý do |
|---|---|---|
| Backend framework | Node.js + Express / NestJS | Hệ sinh thái phong phú, phù hợp I/O-heavy |
| Frontend web | Next.js (React) | SSR/SSG tốt cho SEO, routing linh hoạt |
| Database chính | PostgreSQL | Hỗ trợ JSON, full-text search, ACID |
| Search engine | Elasticsearch | Tìm kiếm full-text nhanh, hỗ trợ geo-search |
| Cache | Redis | Session, rate limiting, cache kết quả tìm kiếm |
| Object storage | S3-compatible (AWS S3 / MinIO) | Lưu trữ media có thể mở rộng |
| Realtime | WebSocket (Socket.io) | Thông báo real-time cho lịch hẹn |
| Job queue | Bull (Redis-backed) | Xử lý tác vụ bất đồng bộ (email, auto-complete) |
| Containerization | Docker + Docker Compose | Đóng gói nhất quán, dễ triển khai và chạy local |

---

## Các Thành Phần và Giao Diện

### 1. Auth Service

Chịu trách nhiệm đăng ký, đăng nhập, xác thực token, quản lý phiên và khóa tài khoản.

**API Endpoints:**

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/auth/register` | Đăng ký tài khoản mới |
| POST | `/api/auth/login` | Đăng nhập |
| POST | `/api/auth/logout` | Đăng xuất |
| POST | `/api/auth/refresh` | Làm mới access token |
| POST | `/api/auth/forgot-password` | Yêu cầu đặt lại mật khẩu |
| POST | `/api/auth/reset-password` | Đặt lại mật khẩu bằng token |
| GET | `/api/auth/verify-email/:token` | Xác nhận email |

**Cơ chế bảo mật:**
- JWT (Access Token: 15 phút, Refresh Token: 7 ngày)
- Bcrypt (cost factor 12) để hash mật khẩu
- Rate limiting: tối đa 5 lần đăng nhập sai → khóa 15 phút (lưu trong Redis)
- Email verification token: UUID v4, hết hạn sau 24 giờ
- Password reset token: UUID v4, hết hạn sau 30 phút

### 2. Listing Service

Quản lý vòng đời của Tin_Trọ: tạo, cập nhật, phê duyệt, xóa, gia hạn.

**API Endpoints:**

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/listings` | Tạo tin trọ mới |
| GET | `/api/listings/:id` | Lấy chi tiết tin trọ |
| PUT | `/api/listings/:id` | Cập nhật tin trọ |
| DELETE | `/api/listings/:id` | Xóa tin trọ (soft delete) |
| PATCH | `/api/listings/:id/status` | Cập nhật trạng thái phòng (còn trống/đã thuê) |
| GET | `/api/listings/my` | Danh sách tin trọ của chủ trọ hiện tại |
| POST | `/api/listings/:id/renew` | Gia hạn tin trọ |
| GET | `/api/listings/:id/stats` | Thống kê lượt xem, liên hệ |

**Quy trình phê duyệt:**

```mermaid
stateDiagram-v2
    [*] --> ChoDuyet : Chủ trọ gửi tin
    ChoDuyet --> DangHienThi : Admin phê duyệt
    ChoDuyet --> BiTuChoi : Admin từ chối
    DangHienThi --> ChoDuyet : Chủ trọ cập nhật nội dung
    DangHienThi --> DaXoa : Chủ trọ xóa
    BiTuChoi --> ChoDuyet : Chủ trọ chỉnh sửa và gửi lại
    DangHienThi --> HetHan : Quá 30 ngày không gia hạn
    HetHan --> DangHienThi : Chủ trọ gia hạn
```

### 3. Media Service

Xử lý upload, validate, resize và lưu trữ ảnh/video.

**API Endpoints:**

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/media/upload` | Upload file (ảnh hoặc video) |
| DELETE | `/api/media/:id` | Xóa file media |

**Quy trình xử lý ảnh:**
1. Client upload lên Media Service qua presigned URL (S3)
2. Media Service validate định dạng, kích thước
3. Tạo các phiên bản thumbnail (300×200), medium (800×600), original
4. Lưu metadata vào PostgreSQL, file vào S3
5. Trả về URL CDN cho client

**Giới hạn:**
- Ảnh: JPG, PNG, WEBP — tối đa 10MB/ảnh, tối đa 20 ảnh/tin
- Video: MP4, MOV — tối đa 200MB, tối đa 120 giây/video

### 4. Search Service

Cung cấp tìm kiếm full-text và lọc theo nhiều tiêu chí, tích hợp Elasticsearch.

**API Endpoints:**

| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/search/listings` | Tìm kiếm và lọc tin trọ |
| GET | `/api/search/suggestions` | Gợi ý từ khóa tìm kiếm |

**Query Parameters cho tìm kiếm:**

```
q           : từ khóa tìm kiếm (tiêu đề, địa chỉ)
minPrice    : giá thuê tối thiểu (VNĐ)
maxPrice    : giá thuê tối đa (VNĐ)
district    : quận/huyện
city        : thành phố
minArea     : diện tích tối thiểu (m²)
amenities   : danh sách tiện ích (comma-separated)
roomStatus  : available | rented
sortBy      : price_asc | price_desc | newest | area_desc
page        : số trang (default: 1)
limit       : số kết quả mỗi trang (default: 20, max: 50)
```

**Chiến lược đồng bộ dữ liệu:**
- Listing Service publish event khi tạo/cập nhật/xóa tin → Search Service consume và cập nhật Elasticsearch index
- Cache kết quả tìm kiếm phổ biến trong Redis (TTL: 60 giây)

### 5. Review Service

Quản lý đánh giá, kiểm tra điều kiện, tính điểm trung bình, xử lý báo cáo vi phạm.

**API Endpoints:**

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/reviews` | Gửi đánh giá mới |
| GET | `/api/reviews/listing/:listingId` | Lấy danh sách đánh giá của tin trọ |
| POST | `/api/reviews/:id/reply` | Chủ trọ phản hồi đánh giá |
| POST | `/api/reviews/:id/report` | Báo cáo đánh giá vi phạm |

**Điều kiện gửi đánh giá:**
- Sinh_Viên phải có Lịch_Hẹn_Xem_Trọ với trạng thái "Đã hoàn thành" cho tin trọ đó
- Mỗi Sinh_Viên chỉ được gửi 1 đánh giá cho mỗi Tin_Trọ

**Xử lý báo cáo vi phạm:**
- Đánh giá bị báo cáo bởi ≥ 3 người dùng khác nhau → tự động ẩn và đưa vào hàng đợi kiểm duyệt

### 6. Appointment Service

Quản lý vòng đời Lịch_Hẹn_Xem_Trọ, xử lý xác nhận/từ chối/hủy, tự động hoàn thành.

**API Endpoints:**

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/appointments` | Tạo lịch hẹn xem trọ |
| GET | `/api/appointments/my` | Lịch sử lịch hẹn của người dùng |
| PATCH | `/api/appointments/:id/confirm` | Chủ trọ xác nhận lịch hẹn |
| PATCH | `/api/appointments/:id/reject` | Chủ trọ từ chối lịch hẹn |
| PATCH | `/api/appointments/:id/cancel` | Hủy lịch hẹn (trước 2 tiếng) |

**Vòng đời lịch hẹn:**

```mermaid
stateDiagram-v2
    [*] --> ChoXacNhan : Sinh viên tạo lịch hẹn
    ChoXacNhan --> DaXacNhan : Chủ trọ xác nhận
    ChoXacNhan --> DaTuChoi : Chủ trọ từ chối
    DaXacNhan --> DaHoanThanh : Tự động sau giờ hẹn (≤10 phút)
    DaXacNhan --> DaTuChoi : Hủy trước 2 tiếng
    ChoXacNhan --> DaTuChoi : Hủy (bất kỳ lúc nào)
```

**Tác vụ nền (Scheduled Jobs):**
- Mỗi 5 phút: kiểm tra lịch hẹn đã qua giờ → cập nhật "Đã hoàn thành"
- Mỗi giờ: kiểm tra lịch hẹn còn 24 tiếng → gửi nhắc nhở
- Mỗi 5 phút: kiểm tra lịch hẹn còn 1 tiếng → gửi nhắc nhở

### 7. Notification Service

Gửi thông báo email theo sự kiện, hiển thị thông báo in-app qua WebSocket.

**Các loại thông báo:**

| Sự kiện | Kênh | Người nhận |
|---|---|---|
| Tin trọ được phê duyệt/từ chối | Email + In-app | Chủ trọ |
| Tin trọ sắp hết hạn (7 ngày) | Email + In-app | Chủ trọ |
| Lịch hẹn mới | In-app | Chủ trọ |
| Lịch hẹn được xác nhận/từ chối | Email + In-app | Sinh viên |
| Nhắc nhở lịch hẹn (24h, 1h) | Email + In-app | Cả hai |
| Tin yêu thích thay đổi trạng thái | In-app | Sinh viên |

**Kiến trúc:**
- Notification Service subscribe các event từ message queue (Bull/Redis)
- Hỗ trợ tùy chỉnh loại thông báo theo cài đặt người dùng
- Retry logic: tối đa 3 lần với exponential backoff

---

## Mô Hình Dữ Liệu

### Sơ Đồ ERD

```mermaid
erDiagram
    USERS {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        string phone
        enum role "student | landlord"
        boolean email_verified
        boolean is_locked
        timestamp locked_until
        int failed_login_count
        timestamp created_at
        timestamp updated_at
    }

    LISTINGS {
        uuid id PK
        uuid landlord_id FK
        string title
        text address
        string city
        string district
        decimal latitude
        decimal longitude
        decimal price
        decimal area
        int available_rooms
        jsonb amenities
        text house_rules
        text transport_info
        decimal electricity_cost
        decimal water_cost
        enum status "pending | active | rejected | expired | deleted"
        enum room_status "available | rented"
        timestamp expires_at
        int view_count
        int contact_view_count
        timestamp created_at
        timestamp updated_at
    }

    MEDIA {
        uuid id PK
        uuid listing_id FK
        enum type "image | video"
        string original_url
        string thumbnail_url
        string medium_url
        int sort_order
        int file_size_bytes
        int duration_seconds
        timestamp created_at
    }

    REVIEWS {
        uuid id PK
        uuid listing_id FK
        uuid student_id FK
        int overall_score
        int cleanliness_score
        int security_score
        int landlord_score
        int location_score
        text content
        boolean is_hidden
        int report_count
        timestamp created_at
        timestamp updated_at
    }

    REVIEW_REPLIES {
        uuid id PK
        uuid review_id FK
        uuid landlord_id FK
        text content
        timestamp created_at
    }

    REVIEW_REPORTS {
        uuid id PK
        uuid review_id FK
        uuid reporter_id FK
        text reason
        timestamp created_at
    }

    APPOINTMENTS {
        uuid id PK
        uuid listing_id FK
        uuid student_id FK
        timestamp scheduled_at
        enum status "pending | confirmed | rejected | completed"
        timestamp created_at
        timestamp updated_at
    }

    FAVORITES {
        uuid id PK
        uuid student_id FK
        uuid listing_id FK
        timestamp created_at
    }

    NOTIFICATION_SETTINGS {
        uuid id PK
        uuid user_id FK
        boolean listing_approved
        boolean listing_expiry
        boolean appointment_updates
        boolean favorite_status_change
        timestamp updated_at
    }

    DEVICE_TOKENS {
        uuid id PK
        uuid user_id FK
        string token
        enum platform "web"
        timestamp created_at
    }

    USERS ||--o{ LISTINGS : "landlord_id"
    LISTINGS ||--o{ MEDIA : "listing_id"
    LISTINGS ||--o{ REVIEWS : "listing_id"
    LISTINGS ||--o{ APPOINTMENTS : "listing_id"
    LISTINGS ||--o{ FAVORITES : "listing_id"
    USERS ||--o{ REVIEWS : "student_id"
    USERS ||--o{ APPOINTMENTS : "student_id"
    USERS ||--o{ FAVORITES : "student_id"
    REVIEWS ||--o| REVIEW_REPLIES : "review_id"
    REVIEWS ||--o{ REVIEW_REPORTS : "review_id"
    USERS ||--o| NOTIFICATION_SETTINGS : "user_id"
    USERS ||--o{ DEVICE_TOKENS : "user_id"
```

### Mô Tả Các Bảng Chính

**USERS**
- `role`: phân biệt Sinh_Viên (`student`) và Chủ_Trọ (`landlord`)
- `failed_login_count` + `locked_until`: hỗ trợ cơ chế khóa tài khoản sau 5 lần đăng nhập sai
- `email_verified`: tài khoản chỉ được sử dụng đầy đủ sau khi xác thực email

**LISTINGS**
- `status`: vòng đời phê duyệt của tin trọ
- `room_status`: trạng thái phòng (còn trống/đã thuê) — có thể cập nhật mà không cần phê duyệt lại
- `amenities`: lưu dạng JSONB để linh hoạt với danh sách tiện ích
- `expires_at`: tin trọ hết hạn sau 30 ngày, có thể gia hạn thêm 30 ngày
- `latitude`/`longitude`: tọa độ địa lý để hiển thị bản đồ và tìm kiếm theo vị trí

**APPOINTMENTS**
- Ràng buộc: một Sinh_Viên chỉ có thể có 1 lịch hẹn đang hoạt động (pending/confirmed) cho mỗi Tin_Trọ tại một thời điểm
- Trạng thái `completed` là điều kiện để Sinh_Viên gửi đánh giá

**REVIEWS**
- `is_hidden`: đánh giá bị ẩn khi `report_count >= 3`
- Ràng buộc: mỗi Sinh_Viên chỉ được gửi 1 đánh giá cho mỗi Tin_Trọ (UNIQUE constraint trên `listing_id` + `student_id`)
- Điểm trung bình được tính động từ các đánh giá không bị ẩn

### Elasticsearch Index Schema

```json
{
  "listings": {
    "mappings": {
      "properties": {
        "id": { "type": "keyword" },
        "title": { "type": "text", "analyzer": "vietnamese" },
        "address": { "type": "text", "analyzer": "vietnamese" },
        "city": { "type": "keyword" },
        "district": { "type": "keyword" },
        "location": { "type": "geo_point" },
        "price": { "type": "double" },
        "area": { "type": "double" },
        "amenities": { "type": "keyword" },
        "room_status": { "type": "keyword" },
        "status": { "type": "keyword" },
        "created_at": { "type": "date" }
      }
    }
  }
}
```

---

## Correctness Properties

*Một property là đặc tính hoặc hành vi phải đúng trong mọi lần thực thi hợp lệ của hệ thống — về cơ bản là một phát biểu hình thức về những gì hệ thống phải làm. Properties đóng vai trò là cầu nối giữa đặc tả dễ đọc với con người và đảm bảo tính đúng đắn có thể kiểm chứng tự động bằng máy.*


### Property 1: Đăng ký với dữ liệu hợp lệ tạo tài khoản thành công

*Với bất kỳ* bộ dữ liệu đăng ký hợp lệ nào (email chưa tồn tại, mật khẩu ≥ 8 ký tự, họ tên, số điện thoại, vai trò hợp lệ), hàm `register()` phải tạo ra một bản ghi người dùng với đúng các trường dữ liệu đã cung cấp và `email_verified = false`.

**Validates: Requirements 1.2**

### Property 2: Mật khẩu ngắn hơn 8 ký tự bị từ chối

*Với bất kỳ* chuỗi mật khẩu nào có độ dài nhỏ hơn 8 ký tự, yêu cầu đăng ký phải bị từ chối với thông báo lỗi phù hợp, và không có tài khoản nào được tạo ra.

**Validates: Requirements 1.4**

### Property 3: Đăng nhập thành công với thông tin hợp lệ

*Với bất kỳ* tài khoản đã đăng ký và xác thực email nào, đăng nhập với đúng email và mật khẩu phải trả về cặp JWT token hợp lệ (access token + refresh token).

**Validates: Requirements 1.5**

### Property 4: Khóa tài khoản sau 5 lần đăng nhập sai liên tiếp

*Với bất kỳ* tài khoản hợp lệ nào, sau đúng 5 lần đăng nhập sai liên tiếp, mọi lần đăng nhập tiếp theo (kể cả với mật khẩu đúng) đều phải bị từ chối cho đến khi hết thời gian khóa 15 phút.

**Validates: Requirements 1.6**

### Property 5: Validation ảnh upload

*Với bất kỳ* file ảnh nào có định dạng hợp lệ (JPG, PNG, WEBP) và kích thước ≤ 10MB, upload phải thành công. *Với bất kỳ* file ảnh nào có định dạng không hợp lệ hoặc kích thước > 10MB, upload phải bị từ chối với thông báo lỗi phù hợp.

**Validates: Requirements 2.3**

### Property 6: Validation video upload

*Với bất kỳ* file video nào có định dạng hợp lệ (MP4, MOV), kích thước ≤ 200MB và thời lượng ≤ 120 giây, upload phải thành công. *Với bất kỳ* file video nào vi phạm một trong các ràng buộc trên, upload phải bị từ chối.

**Validates: Requirements 2.4**

### Property 7: Tin trọ thiếu trường bắt buộc bị từ chối

*Với bất kỳ* yêu cầu tạo tin trọ nào thiếu một hoặc nhiều trường bắt buộc (tiêu đề, địa chỉ, giá, diện tích, số phòng, tiện ích, ảnh), hệ thống phải từ chối và trả về danh sách các trường còn thiếu, không tạo bản ghi nào.

**Validates: Requirements 2.5**

### Property 8: Tin trọ mới luôn có trạng thái "Chờ duyệt"

*Với bất kỳ* yêu cầu tạo tin trọ hợp lệ nào, tin trọ được tạo ra phải có `status = "pending"`, bất kể nội dung cụ thể của tin.

**Validates: Requirements 2.6**

### Property 9: Phê duyệt tin trọ chuyển sang trạng thái "Đang hiển thị"

*Với bất kỳ* tin trọ nào đang ở trạng thái "pending", sau khi admin phê duyệt, `status` phải chuyển thành `"active"` và tin trọ phải xuất hiện trong kết quả tìm kiếm.

**Validates: Requirements 2.7**

### Property 10: Cập nhật tin trọ — phân biệt trạng thái phòng và nội dung khác

*Với bất kỳ* tin trọ nào đang ở trạng thái `"active"`:
- Cập nhật `room_status` (còn trống / đã thuê) phải không làm thay đổi `status` của tin trọ.
- Cập nhật bất kỳ trường nội dung nào khác (tiêu đề, giá, diện tích, v.v.) phải chuyển `status` về `"pending"` và ẩn tin khỏi kết quả tìm kiếm.

**Validates: Requirements 2.8, 2.9**

### Property 11: Chi tiết tin trọ chứa đầy đủ thông tin bắt buộc

*Với bất kỳ* tin trọ nào có trạng thái `"active"`, response của API chi tiết phải chứa đầy đủ: tiêu đề, địa chỉ, giá thuê, diện tích, `room_status`, danh sách tiện ích, media (ảnh/video), thông tin liên hệ, `created_at`, `updated_at`, và danh sách đánh giá.

**Validates: Requirements 3.1, 3.6**

### Property 12: Kết quả tìm kiếm thỏa mãn bộ lọc và chỉ hiển thị tin đang hoạt động

*Với bất kỳ* tổ hợp bộ lọc nào (giá, khu vực, diện tích, tiện ích, trạng thái phòng), tất cả tin trọ được trả về phải:
1. Thỏa mãn tất cả tiêu chí lọc đã áp dụng.
2. Có `status = "active"`.

**Validates: Requirements 4.2, 4.7**

### Property 13: Sắp xếp kết quả đúng thứ tự

*Với bất kỳ* tùy chọn sắp xếp nào (giá tăng dần, giá giảm dần, mới nhất, diện tích lớn nhất) áp dụng lên một tập kết quả, các tin trọ trả về phải được sắp xếp đúng theo tiêu chí đó — tức là với mọi cặp tin trọ liền kề trong kết quả, thứ tự của chúng phải nhất quán với tiêu chí sắp xếp.

**Validates: Requirements 4.3**

### Property 14: Tìm kiếm từ khóa trong tiêu đề và địa chỉ

*Với bất kỳ* từ khóa tìm kiếm nào, tất cả tin trọ được trả về phải chứa từ khóa đó trong `title` hoặc `address` (không phân biệt hoa thường).

**Validates: Requirements 4.4**

### Property 15: Từ chối đánh giá khi chưa có lịch hẹn hoàn thành

*Với bất kỳ* sinh viên nào không có Lịch_Hẹn_Xem_Trọ với `status = "completed"` cho một tin trọ cụ thể, mọi yêu cầu gửi đánh giá cho tin trọ đó phải bị từ chối.

**Validates: Requirements 5.2**

### Property 16: Validation nội dung đánh giá

*Với bất kỳ* yêu cầu gửi đánh giá nào có nội dung nhận xét ít hơn 20 ký tự hoặc điểm tổng thể nằm ngoài khoảng [1, 5], hệ thống phải từ chối và trả về thông báo lỗi phù hợp, không lưu đánh giá.

**Validates: Requirements 5.3, 5.5**

### Property 17: Đánh giá hợp lệ được lưu và hiển thị

*Với bất kỳ* đánh giá hợp lệ nào được gửi thành công, truy vấn danh sách đánh giá của tin trọ đó phải trả về đánh giá vừa gửi với đầy đủ nội dung.

**Validates: Requirements 5.6**

### Property 18: Điểm trung bình tính đúng từ tất cả đánh giá không bị ẩn

*Với bất kỳ* tập hợp đánh giá nào của một tin trọ, điểm trung bình tổng thể được hiển thị phải bằng trung bình cộng của `overall_score` của tất cả đánh giá có `is_hidden = false`.

**Validates: Requirements 5.7**

### Property 19: Chủ trọ chỉ được phản hồi mỗi đánh giá một lần

*Với bất kỳ* đánh giá nào, sau khi chủ trọ đã gửi một phản hồi thành công, mọi yêu cầu gửi phản hồi tiếp theo cho cùng đánh giá đó phải bị từ chối.

**Validates: Requirements 5.8**

### Property 20: Ẩn đánh giá khi nhận đủ 3 báo cáo từ người dùng khác nhau

*Với bất kỳ* đánh giá nào, sau khi nhận được báo cáo vi phạm từ ít nhất 3 người dùng khác nhau, đánh giá đó phải có `is_hidden = true` và không xuất hiện trong danh sách đánh giá công khai.

**Validates: Requirements 5.9**

### Property 21: Lịch hẹn mới luôn có trạng thái "Chờ xác nhận"

*Với bất kỳ* yêu cầu tạo lịch hẹn hợp lệ nào, lịch hẹn được tạo ra phải có `status = "pending"`.

**Validates: Requirements 6.2**

### Property 22: State transitions của lịch hẹn sau quyết định của chủ trọ

*Với bất kỳ* lịch hẹn nào đang ở trạng thái `"pending"`:
- Sau khi chủ trọ xác nhận, `status` phải chuyển thành `"confirmed"`.
- Sau khi chủ trọ từ chối, `status` phải chuyển thành `"rejected"`.

**Validates: Requirements 6.4, 6.5**

### Property 23: Tự động hoàn thành lịch hẹn sau giờ hẹn

*Với bất kỳ* lịch hẹn nào có `status = "confirmed"` và `scheduled_at` đã qua, sau khi job tự động chạy, `status` phải chuyển thành `"completed"`.

**Validates: Requirements 6.6**

### Property 24: Ràng buộc thời gian hủy lịch hẹn

*Với bất kỳ* lịch hẹn nào:
- Yêu cầu hủy được gửi ít hơn 2 tiếng trước `scheduled_at` phải bị từ chối.
- Yêu cầu hủy được gửi ít nhất 2 tiếng trước `scheduled_at` phải thành công và `status` chuyển thành `"rejected"`.

**Validates: Requirements 6.7, 6.8**

### Property 25: Lịch sử lịch hẹn đầy đủ và chính xác

*Với bất kỳ* sinh viên nào có lịch hẹn, truy vấn lịch sử lịch hẹn phải trả về tất cả lịch hẹn của sinh viên đó kèm `status` hiện tại chính xác — không thiếu, không thừa.

**Validates: Requirements 6.10**

### Property 26: Tin trọ đã xóa không xuất hiện trong kết quả tìm kiếm

*Với bất kỳ* tin trọ nào đã bị xóa (soft delete), mọi truy vấn tìm kiếm đều không được trả về tin trọ đó, trong khi dữ liệu vẫn được lưu trữ trong cơ sở dữ liệu.

**Validates: Requirements 7.3**

### Property 27: Gia hạn tin trọ tăng thời hạn đúng 30 ngày và không cần phê duyệt

*Với bất kỳ* tin trọ nào có `status = "active"` và còn dưới 7 ngày trước khi hết hạn, sau khi gia hạn, `expires_at` phải tăng thêm đúng 30 ngày so với giá trị hiện tại và `status` phải vẫn là `"active"`.

**Validates: Requirements 7.5**

---

## Xử Lý Lỗi

### Chiến Lược Xử Lý Lỗi Tổng Quát

Tất cả API response lỗi tuân theo cấu trúc chuẩn:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Mô tả lỗi thân thiện với người dùng",
    "details": {}
  }
}
```

### Phân Loại Lỗi

| HTTP Status | Mã lỗi | Tình huống |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Dữ liệu đầu vào không hợp lệ |
| 401 | `UNAUTHORIZED` | Chưa đăng nhập hoặc token hết hạn |
| 403 | `FORBIDDEN` | Không có quyền thực hiện hành động |
| 404 | `NOT_FOUND` | Tài nguyên không tồn tại |
| 409 | `CONFLICT` | Xung đột dữ liệu (email đã tồn tại, đánh giá trùng lặp) |
| 422 | `BUSINESS_RULE_VIOLATION` | Vi phạm quy tắc nghiệp vụ (hủy lịch quá muộn, chưa có lịch hẹn hoàn thành) |
| 429 | `RATE_LIMIT_EXCEEDED` | Vượt quá giới hạn request |
| 500 | `INTERNAL_ERROR` | Lỗi server nội bộ |

### Xử Lý Lỗi Theo Tính Năng

**Xác thực tài khoản:**
- Email đã tồn tại → 409 CONFLICT, giữ nguyên form data
- Mật khẩu < 8 ký tự → 400 VALIDATION_ERROR (validate phía client trước)
- Tài khoản bị khóa → 403 FORBIDDEN kèm thời gian còn lại
- Token đặt lại mật khẩu hết hạn → 400 VALIDATION_ERROR

**Upload media:**
- Định dạng không hợp lệ → 400 VALIDATION_ERROR
- Vượt kích thước → 400 VALIDATION_ERROR
- Vượt số lượng ảnh tối đa → 400 VALIDATION_ERROR
- Upload thất bại (S3 lỗi) → 500 INTERNAL_ERROR với retry suggestion

**Đặt lịch hẹn:**
- Hủy quá muộn (< 2 tiếng) → 422 BUSINESS_RULE_VIOLATION
- Tạo lịch hẹn trùng → 409 CONFLICT

**Đánh giá:**
- Chưa có lịch hẹn hoàn thành → 422 BUSINESS_RULE_VIOLATION
- Nội dung < 20 ký tự → 400 VALIDATION_ERROR
- Đánh giá trùng lặp → 409 CONFLICT

### Resilience

- **Retry logic**: Notification Service retry tối đa 3 lần với exponential backoff (1s, 2s, 4s)
- **Circuit breaker**: Ngắt kết nối đến external services (email) sau 5 lần thất bại liên tiếp
- **Graceful degradation**: Nếu Elasticsearch không khả dụng, fallback về PostgreSQL full-text search
- **Idempotency keys**: Các API tạo tài nguyên hỗ trợ idempotency key để tránh tạo trùng khi retry

---

## Containerization (Docker)

### Tổng Quan

Toàn bộ hệ thống được đóng gói bằng Docker. Mỗi service có Dockerfile riêng, và Docker Compose được dùng để orchestrate tất cả các container trong môi trường development và staging.

### Cấu Trúc Docker

```
project-root/
├── docker-compose.yml          # Compose cho toàn bộ hệ thống
├── docker-compose.dev.yml      # Override cho development (hot reload)
├── .env.example                # Template biến môi trường
├── services/
│   ├── auth/
│   │   └── Dockerfile
│   ├── listing/
│   │   └── Dockerfile
│   ├── media/
│   │   └── Dockerfile
│   ├── search/
│   │   └── Dockerfile
│   ├── review/
│   │   └── Dockerfile
│   ├── appointment/
│   │   └── Dockerfile
│   └── notification/
│       └── Dockerfile
└── web/
    └── Dockerfile              # Next.js frontend
```

### Dockerfile Chuẩn (Backend Services)

Mỗi backend service dùng multi-stage build để giảm kích thước image production:

```dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Production
FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

### Dockerfile Frontend (Next.js)

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

### Docker Compose

Tất cả services, infrastructure và dependencies được định nghĩa trong `docker-compose.yml`:

| Container | Image | Port | Mô tả |
|---|---|---|---|
| `web` | build: ./web | 3000 | Next.js frontend |
| `api-gateway` | nginx:alpine | 80 | Reverse proxy / API Gateway |
| `auth-service` | build: ./services/auth | 3001 | Auth Service |
| `listing-service` | build: ./services/listing | 3002 | Listing Service |
| `media-service` | build: ./services/media | 3003 | Media Service |
| `search-service` | build: ./services/search | 3004 | Search Service |
| `review-service` | build: ./services/review | 3005 | Review Service |
| `appointment-service` | build: ./services/appointment | 3006 | Appointment Service |
| `notification-service` | build: ./services/notification | 3007 | Notification Service |
| `postgres` | postgres:16-alpine | 5432 | PostgreSQL |
| `redis` | redis:7-alpine | 6379 | Redis |
| `elasticsearch` | elasticsearch:8.x | 9200 | Elasticsearch |
| `minio` | minio/minio | 9000/9001 | Object Storage (S3-compatible) |

### Networking

Tất cả containers thuộc cùng một Docker network (`rental-network`). Các backend services giao tiếp với nhau qua tên container (DNS nội bộ). Chỉ `api-gateway` và `web` được expose ra ngoài.

```
Internet → api-gateway:80 → {auth,listing,media,...}-service
                          → web:3000
```

### Quản Lý Biến Môi Trường

- Mỗi service đọc cấu hình từ biến môi trường (không hardcode)
- File `.env` được inject vào container qua `env_file` trong Compose
- Secrets nhạy cảm (DB password, JWT secret) không được commit vào repo — dùng `.env.example` làm template

### Health Checks

Mỗi service định nghĩa `healthcheck` trong Compose để đảm bảo dependency ordering:

```yaml
healthcheck:
  test: ["CMD", "wget", "-qO-", "http://localhost:3001/health"]
  interval: 30s
  timeout: 10s
  retries: 3
  start_period: 40s
```

---

## Chiến Lược Kiểm Thử

### Phương Pháp Kiểm Thử Kép

Ứng dụng sử dụng hai loại kiểm thử bổ sung cho nhau:

1. **Unit tests / Example-based tests**: Kiểm tra các ví dụ cụ thể, edge cases, và điều kiện lỗi.
2. **Property-based tests**: Kiểm tra các thuộc tính phổ quát trên nhiều đầu vào được sinh ngẫu nhiên.

### Thư Viện Property-Based Testing

- **Backend (Node.js/TypeScript)**: [fast-check](https://github.com/dubzzz/fast-check)
- **Frontend (Next.js/TypeScript)**: fast-check (cùng thư viện)

Mỗi property test phải chạy tối thiểu **100 iterations**.

### Cấu Hình Property Tests

Mỗi property test phải được gắn tag theo định dạng:

```typescript
// Feature: student-rental-finder, Property {N}: {property_text}
```

Ví dụ:

```typescript
// Feature: student-rental-finder, Property 8: Tin trọ mới luôn có trạng thái "Chờ duyệt"
it('should create listing with pending status for any valid input', () => {
  fc.assert(
    fc.property(validListingArbitrary, async (listingData) => {
      const result = await listingService.create(listingData);
      expect(result.status).toBe('pending');
    }),
    { numRuns: 100 }
  );
});
```

### Phân Bổ Kiểm Thử Theo Tầng

**Unit Tests (Logic thuần túy):**
- Validation functions (mật khẩu, email, kích thước file)
- Tính toán điểm trung bình đánh giá
- Logic kiểm tra thời gian hủy lịch hẹn
- Serialization/deserialization của data models

**Integration Tests (Tích hợp với DB/Cache):**
- CRUD operations cho tất cả entities
- Search và filter với Elasticsearch
- State machine transitions (listing, appointment)
- Notification event publishing**Property-Based Tests (Các properties trong thiết kế):**
- Property 1–4: Auth service logic
- Property 5–6: Media validation logic
- Property 7–11: Listing service logic
- Property 12–14: Search service logic
- Property 15–20: Review service logic
- Property 21–25: Appointment service logic
- Property 26–27: Listing management logic

**End-to-End Tests (Luồng người dùng quan trọng):**
- Đăng ký → Xác thực email → Đăng nhập
- Tạo tin trọ → Phê duyệt → Hiển thị trong tìm kiếm
- Tìm kiếm → Xem chi tiết → Đặt lịch hẹn → Hoàn thành → Gửi đánh giá

### Môi Trường Kiểm Thử

- **Unit/Property tests**: Chạy in-memory, không cần external services
- **Integration tests**: Docker Compose (`docker-compose.dev.yml`) với PostgreSQL, Redis, Elasticsearch, MinIO
- **E2E tests**: Toàn bộ stack chạy qua `docker-compose.yml` với mock email provider
- **CI/CD**: Chạy unit + property tests trên mỗi PR; integration + E2E tests trên merge vào main — tất cả đều chạy trong Docker để đảm bảo môi trường nhất quán
