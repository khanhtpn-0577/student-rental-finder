import { Injectable, OnApplicationBootstrap, Logger, Inject } from '@nestjs/common';
import { Client } from '@elastic/elasticsearch';
import type { IndicesCreateRequest } from '@elastic/elasticsearch/lib/api/types';
import { ELASTICSEARCH_CLIENT } from './elasticsearch.constants';

const LISTINGS_INDEX = 'listings';

const CREATE_INDEX_PARAMS: IndicesCreateRequest = {
  index: LISTINGS_INDEX,
  settings: {
    analysis: {
      analyzer: {
        vietnamese: {
          type: 'standard' as any,
          stopwords: '_none_',
        },
      },
    },
  },
  mappings: {
    properties: {
      id: { type: 'keyword' },
      title: { type: 'text', analyzer: 'vietnamese' },
      address: { type: 'text', analyzer: 'vietnamese' },
      city: { type: 'keyword' },
      district: { type: 'keyword' },
      location: { type: 'geo_point' },
      price: { type: 'double' },
      area: { type: 'double' },
      amenities: { type: 'keyword' },
      room_status: { type: 'keyword' },
      status: { type: 'keyword' },
      created_at: { type: 'date' },
    },
  },
};

@Injectable()
export class ElasticsearchIndexService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ElasticsearchIndexService.name);

  constructor(
    @Inject(ELASTICSEARCH_CLIENT) private readonly esClient: Client,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.initializeIndex();
  }

  async initializeIndex(): Promise<void> {
    try {
      const exists = await this.esClient.indices.exists({ index: LISTINGS_INDEX });

      if (exists) {
        this.logger.log(`Index "${LISTINGS_INDEX}" already exists, skipping creation.`);
        return;
      }

      await this.esClient.indices.create(CREATE_INDEX_PARAMS);

      this.logger.log(`Index "${LISTINGS_INDEX}" created successfully with Vietnamese analyzer.`);
    } catch (error) {
      this.logger.warn(
        `Failed to initialize Elasticsearch index "${LISTINGS_INDEX}": ${(error as Error).message}`,
      );
    }
  }
}
