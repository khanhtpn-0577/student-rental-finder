# CLAUDE.md — Student Rental Finder (ngữ cảnh cho session mới)

File này tóm tắt project, tiến độ, các thay đổi đã làm, các "bẫy" môi trường và lỗi đang xử lý.
Đọc kỹ phần "GOTCHAS" và "CÁC THAY ĐỔI ĐÃ ÁP DỤNG" trước khi sửa tiếp.

## 1. Tổng quan
- **Student Rental Finder**: nền tảng tìm phòng trọ cho sinh viên. Monorepo **npm workspaces**.
- Kiến trúc microservices: 7 service **NestJS + TypeScript** + frontend **Next.js 14 (App Router)** + **nginx** (api-gateway) + **PostgreSQL / Redis / Elasticsearch / MinIO**. Chạy bằng **Docker Compose** (13+ container).
- Spec: `.kiro/specs/student-rental-finder/{requirements.md, design.md, tasks.md}` (tasks.md là UTF-16, dùng Python để sửa checkbox).
- Services: `services/{auth,listing,media,search,review,appointment,notification}`, frontend ở `web/`.

## 2. Tiến độ (tasks.md)
- ✅ Task 1–14 đã xong và tick: hạ tầng Docker, Auth, Listing, Media, Search, Review, Appointment, Notification (backend); Frontend auth/search/detail/booking/review/dashboard/notifications.
- ⏳ **Task 15** (tổng hợp property/integration/E2E tests) và **Task 16** (CI/CD, ESLint/Prettier, README) — CHƯA làm.
- Property tests của từng service đã có sẵn và pass (auth, media, listing, search, review 11, appointment 7, notification 31...).

## 3. Cách chạy
```
docker compose up -d                      # chạy (dùng image đã build)
docker compose up -d --build <service>    # rebuild service đổi code
docker compose restart api-gateway        # sau khi recreate bất kỳ backend (nginx cache IP cũ)
docker compose logs -f <service>          # xem log
docker compose ps
```
- Web: http://localhost:3000 — Gateway: http://localhost:80
- **Quy tắc**: đổi code → `--build <service>`; đổi `.env` → `up -d <service>` (recreate); container nào tạo lại → `restart api-gateway`.

## 4. GOTCHAS môi trường (quan trọng cho trợ lý)
- **Backend deps hoisted ở `node_modules` gốc** (npm workspaces). Chạy tsc/jest từ thư mục service: `../../node_modules/.bin/tsc --noEmit -p tsconfig.json` và `../../node_modules/.bin/jest`.
- **Frontend (`web`) deps KHÔNG cài được trong sandbox của trợ lý** (proxy npm hay treo) → không build/tsc web trong sandbox được; **nhờ user chạy `npm run build --workspace web`** trên máy họ để verify.
- **bash trong sandbox có cache đọc lệch** với file do Write/Edit tool ghi (file thật trên D:\ thì đúng — dùng Read tool để kiểm chứng). Docker đọc thẳng D:\ nên luôn nhận đúng bản sửa. Khi tsc/jest qua bash báo "truncated/lỗi lạ" mà Read tool thấy file ổn → đó là cache bash, không phải hỏng thật.
- **Nhiều file là CRLF**. Edit tool đôi khi gây false-alarm truncation qua bash; với file lớn nên dùng Write (ghi đè cả file) hoặc python. heredoc bash hay chèn `\!` (escape) → strip bằng `perl -i -pe 's/\\!/!/g'`.
- Lệnh bash timeout 45s; jest lâu thì chạy `nohup ... &` rồi poll, hoặc `setsid`.

## 5. CÁC THAY ĐỔI ĐÃ ÁP DỤNG khi tích hợp (codebase lệch spec ở vài chỗ)
Hạ tầng / cấu hình:
- **Dockerfiles** (7 service + web): đổi `npm ci` → `npm install` (không có lockfile riêng từng service).
- **postgres** trong `docker-compose.yml`: mount `./init-db.sql:/docker-entrypoint-initdb.d/init-db.sql:ro` (trước đó thiếu → bảng không được tạo). Lần đầu cần `docker compose down -v` để init chạy lại.
- **web** compose: thêm `build.args` truyền `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`; `web/Dockerfile` có ARG/ENV. Tạo `web/public/.gitkeep`.
- **Bỏ deadlock**: `web` KHÔNG còn `depends_on api-gateway`; `api-gateway` `depends_on web (service_started)`.
- **nginx/nginx.conf**: mỗi `location /api/...` (đã bỏ dấu `/` cuối để khớp cả không-slash) có thêm `rewrite ^/api/(.*)$ /$1 break;` — vì các service KHÔNG có global prefix `/api`.
- **.env** thêm:
  - `DB_HOST/DB_PORT/DB_USERNAME/DB_PASSWORD/DB_NAME` (service đọc `DB_*`, .env gốc chỉ có `POSTGRES_*`).
  - `MINIO_ENDPOINT=minio, MINIO_PORT=9000, MINIO_USE_SSL=false, MINIO_ACCESS_KEY/SECRET_KEY=minioadmin, MINIO_BUCKET_NAME=rental-media, MINIO_REGION` (media/review đọc `MINIO_*`; provider mặc định endpoint sai = `localhost`).
  - `INTERNAL_API_URL=http://api-gateway` (SSR trong container web phải gọi gateway, không phải localhost).
  - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

Sửa code / vá lỗi tích hợp:
- **auth**: bỏ xác thực email cho tiện dev → `auth.service.ts` register set `email_verified: true`; login bỏ check `email_verified` (comment lại). (LỆCH yêu cầu 1.x — revert khi nộp.)
- **auth.module.ts**: thêm `JwtAuthGuard` vào `providers` (đang export mà chưa provide → DI lỗi).
- **listing**: `create()` và `update()` set `status: ListingStatus.ACTIVE` (BỎ bước duyệt admin). **LỆCH spec Property 8 & 10** — muốn nộp đúng đề thì revert về `PENDING`.
- **listing**: ĐÃ THÊM favorites endpoints (`POST/DELETE /api/listings/:id/favorite`, `GET /api/listings/favorites/mine`) trong controller + service; `AdminModule` `forFeature([Listing, Favorite])`. (Trước đây chỉ có entity, thiếu endpoint.)
- **appointment**: ĐÃ THÊM `GET /api/appointments/landlord` (controller + service `findForLandlord`). File hiện tại OK (tsc sạch, 7 test pass).
- **search**: tách token `ELASTICSEARCH_CLIENT` ra `elasticsearch.constants.ts` (fix circular import làm token undefined). module re-export lại.
- **review**: `package.json` thêm `multer` + `@types/multer`. `main.ts` `ValidationPipe` `forbidNonWhitelisted: false`.
- **media**: `main.ts` `ValidationPipe` `forbidNonWhitelisted: false` (field `file` của multipart bị reject).
- **web/lib/api.ts**: trong request interceptor, nếu `config.data instanceof FormData` thì `delete config.headers['Content-Type']` — vì default `application/json` khiến axios v1 convert FormData→JSON (mất file). Fix upload ảnh (media + review).
- **web/lib/listing-detail.ts** `getListingDetail`: dùng `INTERNAL_API_URL` khi `typeof window === 'undefined'` (SSR), không thì `API_BASE_URL`. Fix lỗi 404 trang chi tiết.

## 6. LỖI ĐANG XỬ LÝ (chưa xong)
- **[ĐANG DANG] Đăng tin mới → 500 Internal server error** (listing-service). VIỆC TIẾP THEO: lấy log
  `docker compose logs --tail=80 listing-service` để xem stack trace rồi sửa.
  Nghi: listing-service chưa rebuild với `status: ACTIVE`, hoặc lỗi runtime khi save/publish search-sync, hoặc dữ liệu form (latitude/longitude/amenities).
- **Ảnh không hiển thị**: media trả URL `http://minio:9000/...` (hostname nội bộ) → trình duyệt không tải được. Fix dự kiến: thêm `MINIO_PUBLIC_ENDPOINT` build URL công khai (`localhost:9000`) tách khỏi endpoint nội bộ; expose cổng minio `9000:9000`; sửa `media/src/media/media.service.ts` (baseUrl mặc định 'localhost') + storage.service.

## 7. Gap backend còn lại
- `GET /api/listings/:id` trả `media: []` (listing-service chưa lấy media từ media-service) và không có thông tin liên hệ chủ trọ → gallery & contact ở trang chi tiết đang degrade.
- Chưa có UI admin. Duyệt tin (nếu revert về PENDING): `PATCH /api/admin/listings/:id/approve` (role=admin).

## 8. Mẹo test nhanh
- Đăng ký → đăng nhập (email đã bypass). Đăng tin (cần **≥3 ảnh**) → tin tự ACTIVE → hiện ở Tìm phòng.
- Tạo admin: `docker compose exec postgres psql -U postgres -d rental_db -c "UPDATE users SET role='admin', email_verified=true WHERE email='...';"`
- Reset toàn bộ DB/schema: `docker compose down -v && docker compose up -d`.
