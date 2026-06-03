import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import Redis from 'ioredis';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { User } from '../users/entities/user.entity';
import { REDIS_CLIENT } from '../redis/redis.constants';
import { MailService } from '../mail/mail.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { LogoutDto } from './dto/logout.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{ message: string }> {
    // Check if email already exists
    const existing = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email đã được sử dụng');
    }

    // Hash password with bcrypt cost 12
    const password_hash = await bcrypt.hash(dto.password, 12);

    // Email verification disabled for now — accounts are active immediately.
    const user = this.userRepository.create({
      email: dto.email,
      password_hash,
      full_name: dto.full_name,
      phone: dto.phone ?? null,
      role: dto.role,
      email_verified: true,
    });
    await this.userRepository.save(user);

    // Generate UUID v4 token and store in Redis with 24h TTL
    const token = uuidv4();
    await this.redis.set(`email_verify:${token}`, user.id, 'EX', 86400);

    // Fire-and-forget: send verification email (don't await)
    void this.mailService.sendVerificationEmail(dto.email, token);

    return {
      message:
        'Đăng ký thành công. Vui lòng kiểm tra email để xác nhận tài khoản.',
    };
  }

  async verifyEmail(token: string): Promise<{ message: string }> {
    // Look up token in Redis
    const userId = await this.redis.get(`email_verify:${token}`);
    if (!userId) {
      throw new BadRequestException(
        'Token xác thực không hợp lệ hoặc đã hết hạn',
      );
    }

    // Find user by userId
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('Người dùng không tồn tại');
    }

    // Idempotent: already verified
    if (user.email_verified) {
      return {
        message:
          'Xác nhận email thành công. Bạn có thể đăng nhập ngay bây giờ.',
      };
    }

    // Set email_verified = true and save
    user.email_verified = true;
    await this.userRepository.save(user);

    // Delete token from Redis
    await this.redis.del(`email_verify:${token}`);

    return {
      message: 'Xác nhận email thành công. Bạn có thể đăng nhập ngay bây giờ.',
    };
  }

  async login(dto: LoginDto): Promise<{
    access_token: string;
    refresh_token: string;
    user: { id: string; email: string; full_name: string; role: string };
  }> {
    // Find user by email
    const user = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    // Email verification disabled — login is allowed without a verified email.
    // (Original gate kept here for reference.)
    // if (!user.email_verified) {
    //   throw new ForbiddenException(
    //     'Vui lòng xác nhận email trước khi đăng nhập',
    //   );
    // }

    // Check account lock status
    const now = new Date();
    if (user.is_locked && user.locked_until) {
      if (user.locked_until > now) {
        const remainingMs = user.locked_until.getTime() - now.getTime();
        const remainingMinutes = Math.ceil(remainingMs / 60000);
        throw new ForbiddenException(
          `Tài khoản bị khóa. Vui lòng thử lại sau ${remainingMinutes} phút.`,
        );
      } else {
        // Lock has expired — reset lock state
        user.is_locked = false;
        user.locked_until = null;
        user.failed_login_count = 0;
        await this.userRepository.save(user);
      }
    }

    // Compare password
    const passwordMatch = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );

    if (!passwordMatch) {
      user.failed_login_count += 1;

      if (user.failed_login_count >= 5) {
        user.is_locked = true;
        user.locked_until = new Date(Date.now() + 15 * 60 * 1000);
        user.failed_login_count = 0;
      }

      await this.userRepository.save(user);
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    // Password correct — reset failed login state
    user.failed_login_count = 0;
    user.is_locked = false;
    user.locked_until = null;
    await this.userRepository.save(user);

    // Generate access token (15m)
    const jwtSecret = this.configService.get<string>('JWT_ACCESS_SECRET');
    const jwtRefreshSecret = this.configService.get<string>('JWT_REFRESH_SECRET');

    const access_token = this.jwtService.sign(
      { sub: user.id, email: user.email, role: user.role },
      { expiresIn: '15m', secret: jwtSecret },
    );

    // Generate refresh token (7d)
    const refresh_token = this.jwtService.sign(
      { sub: user.id },
      { expiresIn: '7d', secret: jwtRefreshSecret },
    );

    // Store refresh token in Redis: key refresh_token:{userId}, TTL 7 days
    await this.redis.set(
      `refresh_token:${user.id}`,
      refresh_token,
      'EX',
      7 * 24 * 3600,
    );

    return {
      access_token,
      refresh_token,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
    };
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    const jwtRefreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET');

    let userId: string;
    try {
      const payload = this.jwtService.verify<{ sub: string }>(
        dto.refresh_token,
        { secret: jwtRefreshSecret },
      );
      userId = payload.sub;
    } catch {
      // Silently succeed — idempotent logout
      return { message: 'Đăng xuất thành công.' };
    }

    await this.redis.del(`refresh_token:${userId}`);

    return { message: 'Đăng xuất thành công.' };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const successMessage =
      'Nếu email tồn tại trong hệ thống, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu trong vài phút.';

    // Find user by email — always return success to avoid revealing if email exists
    const user = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (!user) {
      return { message: successMessage };
    }

    // Generate UUID v4 reset token
    const token = uuidv4();

    // Store in Redis: key password_reset:{token} → userId, TTL 30 minutes
    await this.redis.set(`password_reset:${token}`, user.id, 'EX', 1800);

    // Fire-and-forget: send password reset email
    void this.mailService.sendPasswordResetEmail(dto.email, token);

    return { message: successMessage };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    // Look up token in Redis
    const userId = await this.redis.get(`password_reset:${dto.token}`);
    if (!userId) {
      throw new BadRequestException(
        'Token đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
      );
    }

    // Find user by userId
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('Người dùng không tồn tại');
    }

    // Hash new password with bcrypt cost 12
    const password_hash = await bcrypt.hash(dto.new_password, 12);

    // Update password and save
    user.password_hash = password_hash;
    await this.userRepository.save(user);

    // Delete reset token from Redis (one-time use)
    await this.redis.del(`password_reset:${dto.token}`);

    // Invalidate existing refresh tokens (force re-login)
    await this.redis.del(`refresh_token:${userId}`);

    return {
      message:
        'Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập lại.',
    };
  }

  async refresh(dto: RefreshDto): Promise<{ access_token: string }> {
    const jwtRefreshSecret =
      this.configService.get<string>('JWT_REFRESH_SECRET');

    // Verify the refresh token signature and expiry
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(dto.refresh_token, {
        secret: jwtRefreshSecret,
      });
    } catch {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã hết hạn',
      );
    }

    const userId = payload.sub;

    // Check Redis: stored token must match the provided token
    const storedToken = await this.redis.get(`refresh_token:${userId}`);
    if (!storedToken || storedToken !== dto.refresh_token) {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã hết hạn',
      );
    }

    // Find user
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã hết hạn',
      );
    }

    // Generate new access token (15m)
    const jwtSecret = this.configService.get<string>('JWT_ACCESS_SECRET');
    const access_token = this.jwtService.sign(
      { sub: user.id, email: user.email, role: user.role },
      { expiresIn: '15m', secret: jwtSecret },
    );

    return { access_token };
  }

  async getUserById(id: string): Promise<{ id: string; full_name: string; email: string; phone: string | null; role: string }> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`Không tìm thấy người dùng với id "${id}"`);
    }
    return { id: user.id, full_name: user.full_name, email: user.email, phone: user.phone, role: user.role };
  }
}
