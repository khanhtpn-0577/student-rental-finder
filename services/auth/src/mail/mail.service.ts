import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('MAIL_HOST', 'localhost'),
      port: this.configService.get<number>('MAIL_PORT', 587),
      auth: {
        user: this.configService.get<string>('MAIL_USER', ''),
        pass: this.configService.get<string>('MAIL_PASS', ''),
      },
    });
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const frontendUrl = this.configService.get<string>(
      'FRONTEND_URL',
      'http://localhost:3000',
    );
    const from = this.configService.get<string>(
      'MAIL_FROM',
      'no-reply@student-rental-finder.com',
    );
    const resetLink = `${frontendUrl}/reset-password?token=${token}`;

    try {
      await this.transporter.sendMail({
        from,
        to: email,
        subject: 'Đặt lại mật khẩu — Student Rental Finder',
        html: `
          <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
          <p>Vui lòng nhấn vào liên kết bên dưới để đặt lại mật khẩu:</p>
          <p><a href="${resetLink}">${resetLink}</a></p>
          <p>Liên kết này sẽ hết hạn sau 30 phút.</p>
          <p>Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.</p>
        `,
      });
    } catch (error) {
      // Log but don't throw — email failure should not block the request
      this.logger.error(
        `Failed to send password reset email to ${email}: ${(error as Error).message}`,
      );
    }
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const frontendUrl = this.configService.get<string>(
      'FRONTEND_URL',
      'http://localhost:3000',
    );
    const from = this.configService.get<string>(
      'MAIL_FROM',
      'no-reply@student-rental-finder.com',
    );
    const verificationLink = `${frontendUrl}/verify-email?token=${token}`;

    try {
      await this.transporter.sendMail({
        from,
        to: email,
        subject: 'Xác nhận tài khoản — Student Rental Finder',
        html: `
          <p>Chào mừng bạn đến với Student Rental Finder!</p>
          <p>Vui lòng nhấn vào liên kết bên dưới để xác nhận địa chỉ email của bạn:</p>
          <p><a href="${verificationLink}">${verificationLink}</a></p>
          <p>Liên kết này sẽ hết hạn sau 24 giờ.</p>
        `,
      });
    } catch (error) {
      // Log but don't throw — email failure should not block registration
      this.logger.error(
        `Failed to send verification email to ${email}: ${(error as Error).message}`,
      );
    }
  }
}
