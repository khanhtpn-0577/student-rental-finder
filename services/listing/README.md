# Listing Service

Dịch vụ quản lý tin trọ, xây dựng bằng NestJS với TypeScript.

Chịu trách nhiệm: tạo, cập nhật, phê duyệt, xóa và gia hạn tin trọ.

## Cổng mặc định

- **Port**: `3002` (có thể cấu hình qua biến môi trường `PORT`)

## Cấu trúc thư mục

```
services/listing/
├── src/
│   ├── main.ts                  # Bootstrap ứng dụng, lắng nghe port 3002
│   ├── app.module.ts            # Root module
│   ├── app.controller.ts        # Health check endpoint GET /health
│   ├── app.controller.spec.ts   # Unit tests cho AppController
│   └── app.service.ts           # AppService
├── Dockerfile                   # Multi-stage build (builder + production)
├── nest-cli.json
├── package.json
├── tsconfig.json
└── tsconfig.build.json
```

## Endpoints

| Method | Path      | Mô tả                        |
|--------|-----------|------------------------------|
| GET    | `/health` | Kiểm tra trạng thái service  |

## Chạy local

```bash
# Cài dependencies
npm install

# Development (hot reload)
npm run start:dev

# Build production
npm run build
npm run start:prod
```

## Biến môi trường

| Biến          | Mô tả                        | Mặc định |
|---------------|------------------------------|----------|
| `PORT`        | Cổng lắng nghe               | `3002`   |
| `NODE_ENV`    | Môi trường chạy              | -        |

## Chạy tests

```bash
npm run test
npm run test:cov
```
