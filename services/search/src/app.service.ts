import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth(): object {
    return {
      status: 'ok',
      service: 'search-service',
      timestamp: new Date().toISOString(),
    };
  }
}
