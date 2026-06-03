import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable global validation pipe for DTO validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      // Reviews accept multipart uploads (images/video) alongside DTO fields.
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );

  // Enable CORS for frontend communication
  app.enableCors();

  const port = process.env.PORT || 3005;
  await app.listen(port);
  console.log(`Review Service is running on port ${port}`);
}

bootstrap();
