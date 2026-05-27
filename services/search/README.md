# Search Service

Dịch vụ tìm kiếm tin trọ, xây dựng bằng NestJS với TypeScript.

Chịu trách nhiệm: tìm kiếm full-text, lọc theo nhiều tiêu chí, gợi ý từ khóa, tích hợp Elasticsearch với fallback về PostgreSQL.

## Cổng mặc định

- **Port**: `3004` (có thể cấu hình qua biến môi trường `PORT`)

## Cấu trúc thư mục

```
services/search/
├── src/
│   ├── main.ts                  # Bootstrap ứng dụng, lắng nghe port 3004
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

| Biến                    | Mô tả                              | Mặc định      |
|-------------------------|------------------------------------|---------------|
| `PORT`                  | Cổng lắng nghe                     | `3004`        |
| `NODE_ENV`              | Môi trường chạy                    | -             |
| `ELASTICSEARCH_NODE`    | URL Elasticsearch                  | -             |
| `REDIS_HOST`            | Redis host                         | `localhost`   |
| `REDIS_PORT`            | Redis port                         | `6379`        |
| `REDIS_PASSWORD`        | Redis password (nếu có)            | -             |

## Chạy tests

```bash
npm run test
npm run test:cov
```
