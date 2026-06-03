import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable global validation pipe for DTO validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      // Multipart uploads carry the file field alongside DTO fields; with
      // forbidNonWhitelisted the file field would be rejected. whitelist:true
      // still strips unknown fields, so validation stays safe.
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );

  // Enable CORS for frontend communication
  app.enableCors();

  const port = process.env.PORT || 3003;
  await app.listen(port);
  console.log(`Media Service is running on port ${port}`);
}

bootstrap();
