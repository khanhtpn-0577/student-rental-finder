import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('GET /health', () => {
    it('should return health status object', () => {
      const result = appController.getHealth();
      expect(result).toBeDefined();
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('service', 'listing-service');
      expect(result).toHaveProperty('timestamp');
    });

    it('should return a valid ISO timestamp', () => {
      const result = appController.getHealth() as { timestamp: string };
      expect(() => new Date(result.timestamp)).not.toThrow();
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });
});
