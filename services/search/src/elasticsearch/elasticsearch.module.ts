import { Module, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@elastic/elasticsearch';
import { ElasticsearchIndexService } from './elasticsearch-index.service';
import { ELASTICSEARCH_CLIENT } from './elasticsearch.constants';

// Re-exported so existing importers keep working with the same import path.
export { ELASTICSEARCH_CLIENT };

@Global()
@Module({
  providers: [
    {
      provide: ELASTICSEARCH_CLIENT,
      useFactory: (configService: ConfigService): Client => {
        const node =
          configService.get<string>('ELASTICSEARCH_NODE') ||
          'http://localhost:9200';
        const username = configService.get<string>('ELASTICSEARCH_USERNAME');
        const password = configService.get<string>('ELASTICSEARCH_PASSWORD');

        const clientOptions: any = { node };

        if (username && password) {
          clientOptions.auth = { username, password };
        }

        return new Client(clientOptions);
      },
      inject: [ConfigService],
    },
    ElasticsearchIndexService,
  ],
  exports: [ELASTICSEARCH_CLIENT, ElasticsearchIndexService],
})
export class ElasticsearchClientModule {}
