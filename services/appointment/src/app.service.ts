import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth(): object {
    return {
      status: 'ok',
      service: 'appointment-service',
      timestamp: new Date().toISOString(),
    };
  }
}
