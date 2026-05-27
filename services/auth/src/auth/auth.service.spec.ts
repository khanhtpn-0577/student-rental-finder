import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import * as bcrypt from 'bcrypt';

import { AuthService } from './auth.service';
import { User, UserRole } from '../users/entities/user.entity';
import { REDIS_CLIENT } from '../redis/redis.constants';
import { MailService } from '../mail/mail.service';
import { RegisterDto } from './dto/register.dto';

// ─── Mock bcrypt ────────────────────────────────────────────────────────────
jest.mock('bcrypt');
const bcryptMock = bcrypt as jest.Mocked<typeof bcrypt>;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-uuid-1234',
    email: 'test@example.com',
    password_hash: '$2b$12$hashedpassword',
    full_name: 'Test User',
    phone: null,
    role: UserRole.STUDENT,
    email_verified: true,
    is_locked: false,
    locked_until: null,
    failed_login_count: 0,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as User;
}

// ─── Test Suite ───────────────────────────────────────────────────────────────
describe('AuthService - Property-Based Tests', () => {
  let authService: AuthService;
  let userRepository: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let redis: {
    set: jest.Mock;
    get: jest.Mock;
    del: jest.Mock;
  };
  let mailService: { sendVerificationEmail: jest.Mock; sendPasswordResetEmail: jest.Mock };
  let jwtService: { sign: jest.Mock; verify: jest.Mock };
  let configService: { get: jest.Mock };

  beforeEach(async () => {
    userRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    redis = {
      set: jest.fn().mockResolvedValue('OK'),
      get: jest.fn(),
      del: jest.fn().mockResolvedValue(1),
    };

    mailService = {
      sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
    };

    jwtService = {
      sign: jest.fn().mockReturnValue('fake-jwt-token'),
      verify: jest.fn(),
    };

    configService = {
      get: jest.fn().mockReturnValue('test-secret'),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: userRepository },
        { provide: REDIS_CLIENT, useValue: redis },
        { provide: MailService, useValue: mailService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ─── Property 1 ────────────────────────────────────────────────────────────
  // Feature: student-rental-finder, Property 1: Valid registration data creates user with correct fields and email_verified=false
  describe('Property 1: Đăng ký với dữ liệu hợp lệ tạo tài khoản thành công', () => {
    it('should create user with email_verified=false for any valid registration data', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.emailAddress(),
            password: fc.string({ minLength: 8, maxLength: 50 }),
            full_name: fc.string({ minLength: 1, maxLength: 100 }),
            phone: fc.option(fc.string({ minLength: 10, maxLength: 15 }), { nil: undefined }),
            role: fc.constantFrom<'student' | 'landlord'>('student', 'landlord'),
          }),
          async (dto) => {
            // Reset mocks for each iteration
            jest.clearAllMocks();

            // No existing user
            userRepository.findOne.mockResolvedValue(null);

            // bcrypt.hash returns a fake hash
            (bcryptMock.hash as jest.Mock).mockResolvedValue('$2b$12$fakehashedpassword');

            // userRepository.create returns an object with the provided fields
            const createdUser = makeUser({
              email: dto.email,
              full_name: dto.full_name,
              phone: dto.phone ?? null,
              role: dto.role as UserRole,
              email_verified: false,
            });
            userRepository.create.mockReturnValue(createdUser);
            userRepository.save.mockResolvedValue(createdUser);
            redis.set.mockResolvedValue('OK');

            const result = await authService.register(dto as any);

            // Verify result has a message
            expect(result).toHaveProperty('message');
            expect(typeof result.message).toBe('string');

            // Verify userRepository.create was called with email_verified: false
            expect(userRepository.create).toHaveBeenCalledWith(
              expect.objectContaining({
                email: dto.email,
                full_name: dto.full_name,
                role: dto.role,
                email_verified: false,
              }),
            );

            // Verify userRepository.save was called
            expect(userRepository.save).toHaveBeenCalledWith(
              expect.objectContaining({ email_verified: false }),
            );

            // Verify redis.set was called with key matching email_verify:*
            expect(redis.set).toHaveBeenCalledWith(
              expect.stringMatching(/^email_verify:/),
              expect.anything(),
              'EX',
              86400,
            );
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // ─── Property 2 ────────────────────────────────────────────────────────────
  // Feature: student-rental-finder, Property 2: Password shorter than 8 chars must be rejected
  describe('Property 2: Mật khẩu ngắn hơn 8 ký tự bị từ chối', () => {
    it('should reject registration DTO when password is shorter than 8 characters', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ maxLength: 7 }),
          async (shortPassword) => {
            const dto = plainToInstance(RegisterDto, {
              email: 'valid@example.com',
              password: shortPassword,
              full_name: 'Test User',
              role: 'student',
            });

            const errors = await validate(dto);

            // There must be validation errors
            expect(errors.length).toBeGreaterThan(0);

            // The password field must have a minLength constraint error
            const passwordError = errors.find((e) => e.property === 'password');
            expect(passwordError).toBeDefined();
            expect(passwordError!.constraints).toBeDefined();
            expect(
              Object.keys(passwordError!.constraints!).some(
                (key) => key === 'minLength' || key === 'isNotEmpty',
              ),
            ).toBe(true);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // ─── Property 3 ────────────────────────────────────────────────────────────
  // Feature: student-rental-finder, Property 3: Valid login returns JWT token pair
  describe('Property 3: Đăng nhập thành công với thông tin hợp lệ', () => {
    it('should return access_token, refresh_token, and user info for any valid credentials', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.emailAddress(),
            password: fc.string({ minLength: 8 }),
          }),
          async (dto) => {
            jest.clearAllMocks();

            const userId = 'user-uuid-' + Math.random().toString(36).slice(2);
            const mockUser = makeUser({
              id: userId,
              email: dto.email,
              email_verified: true,
              is_locked: false,
              locked_until: null,
              failed_login_count: 0,
            });

            userRepository.findOne.mockResolvedValue(mockUser);

            // bcrypt.compare returns true (correct password)
            (bcryptMock.compare as jest.Mock).mockResolvedValue(true);

            userRepository.save.mockResolvedValue(mockUser);

            // jwtService.sign returns distinct tokens
            jwtService.sign
              .mockReturnValueOnce('fake-access-token')
              .mockReturnValueOnce('fake-refresh-token');

            configService.get
              .mockReturnValueOnce('test-access-secret')
              .mockReturnValueOnce('test-refresh-secret');

            redis.set.mockResolvedValue('OK');

            const result = await authService.login(dto as any);

            // Verify token pair is returned
            expect(result).toHaveProperty('access_token');
            expect(result).toHaveProperty('refresh_token');
            expect(result).toHaveProperty('user');

            expect(typeof result.access_token).toBe('string');
            expect(typeof result.refresh_token).toBe('string');

            // Verify user object has required fields
            expect(result.user).toHaveProperty('id');
            expect(result.user).toHaveProperty('email');
            expect(result.user).toHaveProperty('full_name');
            expect(result.user).toHaveProperty('role');

            // Verify redis.set was called with refresh_token:{userId}
            expect(redis.set).toHaveBeenCalledWith(
              `refresh_token:${userId}`,
              expect.any(String),
              'EX',
              expect.any(Number),
            );
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // ─── Property 4 ────────────────────────────────────────────────────────────
  // Feature: student-rental-finder, Property 4: After 5 failed logins, account locked (even correct password rejected)
  describe('Property 4: Khóa tài khoản sau 5 lần đăng nhập sai liên tiếp', () => {
    it('should lock account after 5th failed login and reject subsequent logins', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            email: fc.emailAddress(),
            password: fc.string({ minLength: 8 }),
          }),
          async (dto) => {
            jest.clearAllMocks();

            // User with failed_login_count = 4 (one more wrong attempt will lock)
            const userId = 'user-uuid-' + Math.random().toString(36).slice(2);
            const mockUser = makeUser({
              id: userId,
              email: dto.email,
              email_verified: true,
              is_locked: false,
              locked_until: null,
              failed_login_count: 4,
            });

            userRepository.findOne.mockResolvedValue(mockUser);

            // bcrypt.compare returns false (wrong password)
            (bcryptMock.compare as jest.Mock).mockResolvedValue(false);

            // save will be called to persist the lock
            userRepository.save.mockImplementation(async (user: User) => user);

            // 5th failed attempt — should lock the account
            await expect(authService.login(dto as any)).rejects.toThrow(
              UnauthorizedException,
            );

            // Verify save was called with is_locked: true and locked_until set
            expect(userRepository.save).toHaveBeenCalledWith(
              expect.objectContaining({
                is_locked: true,
                locked_until: expect.any(Date),
              }),
            );

            // Now simulate a locked user (subsequent login attempt)
            jest.clearAllMocks();

            const lockedUser = makeUser({
              id: userId,
              email: dto.email,
              email_verified: true,
              is_locked: true,
              locked_until: new Date(Date.now() + 15 * 60 * 1000), // locked for 15 min
              failed_login_count: 0,
            });

            userRepository.findOne.mockResolvedValue(lockedUser);

            // Even with correct password, should throw ForbiddenException
            (bcryptMock.compare as jest.Mock).mockResolvedValue(true);

            await expect(authService.login(dto as any)).rejects.toThrow(
              ForbiddenException,
            );
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
