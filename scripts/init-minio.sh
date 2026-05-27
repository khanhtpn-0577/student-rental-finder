#!/bin/sh
# =============================================================================
# Student Rental Finder — MinIO Bucket Initialization
# Tạo bucket và cấu hình policy cho lưu trữ media (ảnh, video)
# =============================================================================
# Script này dùng MinIO Client (mc) để:
#   1. Tạo bucket `rental-media` (nếu chưa tồn tại)
#   2. Đặt policy public-read cho thư mục public/ (ảnh thumbnail, medium)
#   3. Giữ thư mục private/ yêu cầu presigned URL (ảnh gốc, video)
# =============================================================================

MINIO_HOST="${S3_ENDPOINT:-http://minio:9000}"
MINIO_ACCESS_KEY="${S3_ACCESS_KEY:-minioadmin}"
MINIO_SECRET_KEY="${S3_SECRET_KEY:-minioadmin}"
BUCKET_NAME="${S3_BUCKET_NAME:-rental-media}"
ALIAS="local"

echo "==> Waiting for MinIO to be ready at ${MINIO_HOST}..."
until mc alias set "${ALIAS}" "${MINIO_HOST}" "${MINIO_ACCESS_KEY}" "${MINIO_SECRET_KEY}" --api S3v4 > /dev/null 2>&1; do
  echo "    MinIO not ready yet, retrying in 3s..."
  sleep 3
done
echo "==> MinIO is ready."
echo "==> mc alias '${ALIAS}' configured."

# Tạo bucket nếu chưa tồn tại
if mc ls "${ALIAS}/${BUCKET_NAME}" > /dev/null 2>&1; then
  echo "==> Bucket '${BUCKET_NAME}' already exists. Skipping creation."
else
  echo "==> Creating bucket '${BUCKET_NAME}'..."
  mc mb "${ALIAS}/${BUCKET_NAME}"
  echo "==> Bucket '${BUCKET_NAME}' created."
fi

# Đặt policy public-read cho thư mục public/ (thumbnail và medium images)
# Các file này được truy cập trực tiếp qua URL mà không cần presigned URL
echo "==> Setting public-read policy for '${BUCKET_NAME}/public/'..."
cat > /tmp/public-read-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": ["*"]
      },
      "Action": ["s3:GetObject"],
      "Resource": ["arn:aws:s3:::${BUCKET_NAME}/public/*"]
    }
  ]
}
EOF

mc anonymous set-json /tmp/public-read-policy.json "${ALIAS}/${BUCKET_NAME}"
echo "==> Public-read policy applied to '${BUCKET_NAME}/public/'."

# Tạo cấu trúc thư mục trong bucket
# MinIO tạo thư mục khi upload file đầu tiên, nhưng ta tạo placeholder để rõ ràng
echo "==> Creating folder structure in bucket..."

# public/images/thumbnails/ — ảnh thumbnail (300x200), truy cập công khai
echo "" | mc pipe "${ALIAS}/${BUCKET_NAME}/public/images/thumbnails/.keep"

# public/images/medium/ — ảnh medium (800x600), truy cập công khai
echo "" | mc pipe "${ALIAS}/${BUCKET_NAME}/public/images/medium/.keep"

# private/images/original/ — ảnh gốc, yêu cầu presigned URL
echo "" | mc pipe "${ALIAS}/${BUCKET_NAME}/private/images/original/.keep"

# private/videos/ — video, yêu cầu presigned URL
echo "" | mc pipe "${ALIAS}/${BUCKET_NAME}/private/videos/.keep"

echo "==> Folder structure created:"
echo "    ${BUCKET_NAME}/"
echo "    ├── public/"
echo "    │   └── images/"
echo "    │       ├── thumbnails/   (public-read, 300x200)"
echo "    │       └── medium/       (public-read, 800x600)"
echo "    └── private/"
echo "        ├── images/"
echo "        │   └── original/     (presigned URL required)"
echo "        └── videos/           (presigned URL required)"

# Dọn dẹp file tạm
rm -f /tmp/public-read-policy.json

echo "==> MinIO initialization complete."
