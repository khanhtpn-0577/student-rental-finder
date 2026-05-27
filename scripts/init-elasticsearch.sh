#!/bin/sh
# =============================================================================
# Student Rental Finder — Elasticsearch Index Initialization
# Tạo index `listings` với Vietnamese analyzer và mapping schema
# =============================================================================
# Script này chạy sau khi Elasticsearch khởi động thành công.
# Có thể chạy nhiều lần (idempotent): nếu index đã tồn tại thì bỏ qua.
# =============================================================================

ES_HOST="${ELASTICSEARCH_HOST:-http://elasticsearch:9200}"
INDEX_NAME="listings"

echo "==> Waiting for Elasticsearch to be ready at ${ES_HOST}..."
until curl -s "${ES_HOST}/_cluster/health" | grep -q '"status":"green"\|"status":"yellow"'; do
  echo "    Elasticsearch not ready yet, retrying in 5s..."
  sleep 5
done
echo "==> Elasticsearch is ready."

# Kiểm tra index đã tồn tại chưa
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${ES_HOST}/${INDEX_NAME}")

if [ "$HTTP_STATUS" = "200" ]; then
  echo "==> Index '${INDEX_NAME}' already exists. Skipping creation."
  exit 0
fi

echo "==> Creating index '${INDEX_NAME}' with Vietnamese analyzer..."

curl -s -X PUT "${ES_HOST}/${INDEX_NAME}" \
  -H "Content-Type: application/json" \
  -d '{
    "settings": {
      "number_of_shards": 1,
      "number_of_replicas": 0,
      "analysis": {
        "analyzer": {
          "vietnamese": {
            "type": "custom",
            "tokenizer": "standard",
            "filter": [
              "lowercase",
              "asciifolding",
              "vietnamese_stop"
            ]
          },
          "vietnamese_search": {
            "type": "custom",
            "tokenizer": "standard",
            "filter": [
              "lowercase",
              "asciifolding",
              "vietnamese_stop"
            ]
          }
        },
        "filter": {
          "vietnamese_stop": {
            "type": "stop",
            "stopwords": [
              "và", "của", "là", "có", "trong", "với", "cho", "được",
              "các", "một", "những", "này", "đó", "tại", "từ", "về",
              "theo", "như", "khi", "đến", "ra", "vào", "lên", "xuống",
              "trên", "dưới", "trước", "sau", "ngoài", "trong", "giữa"
            ]
          }
        }
      }
    },
    "mappings": {
      "properties": {
        "id": {
          "type": "keyword"
        },
        "landlord_id": {
          "type": "keyword"
        },
        "title": {
          "type": "text",
          "analyzer": "vietnamese",
          "search_analyzer": "vietnamese_search",
          "fields": {
            "keyword": {
              "type": "keyword",
              "ignore_above": 500
            }
          }
        },
        "address": {
          "type": "text",
          "analyzer": "vietnamese",
          "search_analyzer": "vietnamese_search",
          "fields": {
            "keyword": {
              "type": "keyword",
              "ignore_above": 1000
            }
          }
        },
        "city": {
          "type": "keyword"
        },
        "district": {
          "type": "keyword"
        },
        "location": {
          "type": "geo_point"
        },
        "price": {
          "type": "double"
        },
        "area": {
          "type": "double"
        },
        "available_rooms": {
          "type": "integer"
        },
        "amenities": {
          "type": "keyword"
        },
        "room_status": {
          "type": "keyword"
        },
        "status": {
          "type": "keyword"
        },
        "expires_at": {
          "type": "date"
        },
        "view_count": {
          "type": "integer"
        },
        "created_at": {
          "type": "date"
        },
        "updated_at": {
          "type": "date"
        }
      }
    }
  }'

# Kiểm tra kết quả
if [ $? -eq 0 ]; then
  echo ""
  echo "==> Index '${INDEX_NAME}' created successfully."
else
  echo ""
  echo "ERROR: Failed to create index '${INDEX_NAME}'."
  exit 1
fi
