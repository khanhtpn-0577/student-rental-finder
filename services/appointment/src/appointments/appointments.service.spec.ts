import * as fc from 'fast-check';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { getQueueToken } from '@nestjs/bull';
import { UnprocessableEntityException } from '@nestjs/common';

import {
  AppointmentsService,
  CANCELLATION_WINDOW_MS,
} from './appointments.service';
import {
  Appointment,
  AppointmentStatus,
} from './entities/appointment.entity';
import { Listing } from './entities/listing.entity';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'appointment-uuid',
    listing_id: 'listing-uuid',
    student_id: 'student-uuid',
    scheduled_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    status: AppointmentStatus.PENDING,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  } as Appointment;
}

function makeListing(overrides: Partial<Listing> = {}): Listing {
  return {
    id: 'listing-uuid',
    landlord_id: 'landlord-uuid',
    ...overrides,
  } as Listing;
}

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

const uuidArb = fc.uuid();

/** A timestamp strictly in the future (≥ ~2h ahead), as an ISO string. */
const futureIsoArb = fc
  .integer({ min: 3 * 60 * 60 * 1000, max: 365 * 24 * 60 * 60 * 1000 })
  .map((ms) => new Date(Date.now() + ms).toISOString());

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('AppointmentsService — Property-Based Tests', () => {
  let service: AppointmentsService;

  const mockAppointmentRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    createQueryBuilder: jest.fn(),
  };

  const mockListingRepository = {
    findOne: jest.fn(),
  };

  const mockNotificationsQueue = {
    add: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        {
          provide: getRepositoryToken(Appointment),
          useValue: mockAppointmentRepository,
        },
        {
          provide: getRepositoryToken(Listing),
          useValue: mockListingRepository,
        },
        {
          provide: getQueueToken('notifications'),
          useValue: mockNotificationsQueue,
        },
      ],
    }).compile();

    service = module.get<AppointmentsService>(AppointmentsService);
  });

  // -------------------------------------------------------------------------
  // Property 21: Lịch hẹn mới luôn có trạng thái "Chờ xác nhận"
  // Feature: student-rental-finder, Property 21: Lịch hẹn mới luôn có trạng thái "Chờ xác nhận"
  // Validates: Requirements 6.2
  // -------------------------------------------------------------------------
  describe('Property 21: Lịch hẹn mới luôn có trạng thái "Chờ xác nhận"', () => {
    it('should create an appointment with status="pending" for any valid input', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          uuidArb,
          futureIsoArb,
          async (studentId, listingId, landlordId, scheduledAt) => {
            jest.clearAllMocks();

            // Listing exists
            mockListingRepository.findOne.mockResolvedValue(
              makeListing({ id: listingId, landlord_id: landlordId }),
            );
            // No active appointment yet
            mockAppointmentRepository.findOne.mockResolvedValue(null);
            // create/save echo back the entity
            mockAppointmentRepository.create.mockImplementation((data) => ({
              id: 'new-appointment-uuid',
              ...data,
            }));
            mockAppointmentRepository.save.mockImplementation(async (a) => a);

            const result = await service.create(studentId, {
              listing_id: listingId,
              scheduled_at: scheduledAt,
            });

            expect(result.status).toBe(AppointmentStatus.PENDING);
            expect(result.student_id).toBe(studentId);
            expect(result.listing_id).toBe(listingId);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 22: State transitions của lịch hẹn sau quyết định của chủ trọ
  // Feature: student-rental-finder, Property 22: State transitions của lịch hẹn sau quyết định của chủ trọ
  // Validates: Requirements 6.4, 6.5
  // -------------------------------------------------------------------------
  describe('Property 22: State transitions sau quyết định của chủ trọ', () => {
    it('should transition pending → confirmed when the owning landlord confirms', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          uuidArb,
          async (appointmentId, listingId, landlordId) => {
            jest.clearAllMocks();

            mockAppointmentRepository.findOne.mockResolvedValue(
              makeAppointment({
                id: appointmentId,
                listing_id: listingId,
                status: AppointmentStatus.PENDING,
              }),
            );
            mockListingRepository.findOne.mockResolvedValue(
              makeListing({ id: listingId, landlord_id: landlordId }),
            );
            mockAppointmentRepository.save.mockImplementation(async (a) => a);

            const result = await service.confirm(appointmentId, landlordId);
            expect(result.status).toBe(AppointmentStatus.CONFIRMED);
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should transition pending → rejected when the owning landlord rejects', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          uuidArb,
          async (appointmentId, listingId, landlordId) => {
            jest.clearAllMocks();

            mockAppointmentRepository.findOne.mockResolvedValue(
              makeAppointment({
                id: appointmentId,
                listing_id: listingId,
                status: AppointmentStatus.PENDING,
              }),
            );
            mockListingRepository.findOne.mockResolvedValue(
              makeListing({ id: listingId, landlord_id: landlordId }),
            );
            mockAppointmentRepository.save.mockImplementation(async (a) => a);

            const result = await service.reject(appointmentId, landlordId);
            expect(result.status).toBe(AppointmentStatus.REJECTED);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 23: Tự động hoàn thành lịch hẹn sau giờ hẹn
  // Feature: student-rental-finder, Property 23: Tự động hoàn thành lịch hẹn sau giờ hẹn
  // Validates: Requirements 6.6
  // -------------------------------------------------------------------------
  describe('Property 23: Tự động hoàn thành lịch hẹn sau giờ hẹn', () => {
    it('should mark every overdue confirmed appointment as completed', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(uuidArb, { minLength: 1, maxLength: 10 }),
          async (appointmentIds) => {
            jest.clearAllMocks();

            const now = new Date();
            const overdue = appointmentIds.map((id, i) =>
              makeAppointment({
                id,
                status: AppointmentStatus.CONFIRMED,
                scheduled_at: new Date(now.getTime() - (i + 1) * 60 * 1000),
              }),
            );

            mockAppointmentRepository.find.mockResolvedValue(overdue);
            mockAppointmentRepository.save.mockImplementation(async (a) => a);

            const completed = await service.completeOverdueAppointments(now);

            expect(completed).toHaveLength(overdue.length);
            for (const appt of completed) {
              expect(appt.status).toBe(AppointmentStatus.COMPLETED);
            }
            expect(mockAppointmentRepository.save).toHaveBeenCalledTimes(
              overdue.length,
            );
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 24: Ràng buộc thời gian hủy lịch hẹn
  // Feature: student-rental-finder, Property 24: Ràng buộc thời gian hủy lịch hẹn
  // Validates: Requirements 6.7, 6.8
  // -------------------------------------------------------------------------
  describe('Property 24: Ràng buộc thời gian hủy lịch hẹn', () => {
    it('should reject cancellation when less than 2 hours of notice', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          uuidArb,
          // offset in [-10h, 2h), i.e. strictly less than the 2h window
          fc.integer({
            min: -10 * 60 * 60 * 1000,
            max: CANCELLATION_WINDOW_MS - 1000,
          }),
          async (appointmentId, studentId, listingId, offsetMs) => {
            jest.clearAllMocks();

            mockAppointmentRepository.findOne.mockResolvedValue(
              makeAppointment({
                id: appointmentId,
                listing_id: listingId,
                student_id: studentId,
                status: AppointmentStatus.PENDING,
                scheduled_at: new Date(Date.now() + offsetMs),
              }),
            );
            mockListingRepository.findOne.mockResolvedValue(
              makeListing({ id: listingId }),
            );
            mockAppointmentRepository.save.mockImplementation(async (a) => a);

            await expect(
              service.cancel(appointmentId, studentId),
            ).rejects.toThrow(UnprocessableEntityException);
            expect(mockAppointmentRepository.save).not.toHaveBeenCalled();
          },
        ),
        { numRuns: 100 },
      );
    });

    it('should cancel (→ rejected) when at least 2 hours of notice', async () => {
      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          uuidArb,
          uuidArb,
          // offset ≥ 2h
          fc.integer({
            min: CANCELLATION_WINDOW_MS,
            max: 365 * 24 * 60 * 60 * 1000,
          }),
          async (appointmentId, studentId, listingId, offsetMs) => {
            jest.clearAllMocks();

            mockAppointmentRepository.findOne.mockResolvedValue(
              makeAppointment({
                id: appointmentId,
                listing_id: listingId,
                student_id: studentId,
                status: AppointmentStatus.PENDING,
                scheduled_at: new Date(Date.now() + offsetMs),
              }),
            );
            mockListingRepository.findOne.mockResolvedValue(
              makeListing({ id: listingId }),
            );
            mockAppointmentRepository.save.mockImplementation(async (a) => a);

            const result = await service.cancel(appointmentId, studentId);
            expect(result.status).toBe(AppointmentStatus.REJECTED);
          },
        ),
        { numRuns: 100 },
      );
    });
  });

  // -------------------------------------------------------------------------
  // Property 25: Lịch sử lịch hẹn đầy đủ và chính xác
  // Feature: student-rental-finder, Property 25: Lịch sử lịch hẹn đầy đủ và chính xác
  // Validates: Requirements 6.10
  // -------------------------------------------------------------------------
  describe('Property 25: Lịch sử lịch hẹn đầy đủ và chính xác', () => {
    it('should return exactly the student\'s appointments with their statuses', async () => {
      const statusArb = fc.constantFrom(
        AppointmentStatus.PENDING,
        AppointmentStatus.CONFIRMED,
        AppointmentStatus.REJECTED,
        AppointmentStatus.COMPLETED,
      );

      await fc.assert(
        fc.asyncProperty(
          uuidArb,
          fc.array(
            fc.record({ id: uuidArb, status: statusArb }),
            { minLength: 0, maxLength: 12 },
          ),
          async (studentId, rows) => {
            jest.clearAllMocks();

            const appointments = rows.map((r) =>
              makeAppointment({
                id: r.id,
                student_id: studentId,
                status: r.status,
              }),
            );
            mockAppointmentRepository.find.mockResolvedValue(appointments);

            const result = await service.findMy(studentId);

            expect(result).toHaveLength(appointments.length);
            expect(result.map((a) => [a.id, a.status])).toEqual(
              appointments.map((a) => [a.id, a.status]),
            );
            // Querying is scoped to this student.
            expect(mockAppointmentRepository.find).toHaveBeenCalledWith(
              expect.objectContaining({
                where: { student_id: studentId },
              }),
            );
          },
        ),
        { numRuns: 100 },
      );
    });
  });
});
