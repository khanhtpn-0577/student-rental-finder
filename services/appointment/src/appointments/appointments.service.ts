import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { In, LessThan, Repository } from 'typeorm';
import { Appointment, AppointmentStatus } from './entities/appointment.entity';
import { Listing } from './entities/listing.entity';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

export interface StudentInfo {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

export type AppointmentWithStudent = Appointment & { student?: StudentInfo };

export const CANCELLATION_WINDOW_MS = 2 * 60 * 60 * 1000;

const ACTIVE_STATUSES = [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED];

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(Listing)
    private readonly listingRepository: Repository<Listing>,
    @InjectQueue('notifications')
    private readonly notificationsQueue: Queue,
  ) {}

  static canCancel(scheduledAt: Date, now: Date): boolean {
    return scheduledAt.getTime() - now.getTime() >= CANCELLATION_WINDOW_MS;
  }

  async create(studentId: string, dto: CreateAppointmentDto): Promise<Appointment> {
    const scheduledAt = new Date(dto.scheduled_at);

    if (scheduledAt.getTime() <= Date.now()) {
      throw new UnprocessableEntityException('Thời gian hẹn phải nằm trong tương lai');
    }

    const listing = await this.listingRepository.findOne({ where: { id: dto.listing_id } });
    if (!listing) {
      throw new NotFoundException(`Không tìm thấy tin trọ với id "${dto.listing_id}"`);
    }

    const existing = await this.appointmentRepository.findOne({
      where: {
        listing_id: dto.listing_id,
        student_id: studentId,
        status: In(ACTIVE_STATUSES),
      },
    });
    if (existing) {
      throw new ConflictException('Bạn đã có một lịch hẹn đang hoạt động cho tin trọ này');
    }

    const appointment = this.appointmentRepository.create({
      listing_id: dto.listing_id,
      student_id: studentId,
      scheduled_at: scheduledAt,
      status: AppointmentStatus.PENDING,
    });
    const saved = await this.appointmentRepository.save(appointment);

    this.publish('appointment_new', {
      appointmentId: saved.id,
      listingId: saved.listing_id,
      studentId: saved.student_id,
      landlordId: listing.landlord_id,
      scheduledAt: saved.scheduled_at,
      recipientId: listing.landlord_id,
    });

    return saved;
  }

  async confirm(appointmentId: string, landlordId: string): Promise<Appointment> {
    const { appointment, listing } = await this.loadWithListing(appointmentId);

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('Chỉ chủ trọ sở hữu tin trọ này mới được xác nhận lịch hẹn');
    }
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new UnprocessableEntityException('Chỉ có thể xác nhận lịch hẹn đang ở trạng thái chờ xác nhận');
    }

    appointment.status = AppointmentStatus.CONFIRMED;
    const saved = await this.appointmentRepository.save(appointment);

    this.publish('appointment_confirmed', {
      appointmentId: saved.id,
      listingId: saved.listing_id,
      studentId: saved.student_id,
      landlordId: listing.landlord_id,
      scheduledAt: saved.scheduled_at,
      recipientId: saved.student_id,
    });

    return saved;
  }

  async reject(appointmentId: string, landlordId: string): Promise<Appointment> {
    const { appointment, listing } = await this.loadWithListing(appointmentId);

    if (listing.landlord_id !== landlordId) {
      throw new ForbiddenException('Chỉ chủ trọ sở hữu tin trọ này mới được từ chối lịch hẹn');
    }
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new UnprocessableEntityException('Chỉ có thể từ chối lịch hẹn đang ở trạng thái chờ xác nhận');
    }

    appointment.status = AppointmentStatus.REJECTED;
    const saved = await this.appointmentRepository.save(appointment);

    this.publish('appointment_rejected', {
      appointmentId: saved.id,
      listingId: saved.listing_id,
      studentId: saved.student_id,
      landlordId: listing.landlord_id,
      scheduledAt: saved.scheduled_at,
      recipientId: saved.student_id,
    });

    return saved;
  }

  async cancel(appointmentId: string, userId: string): Promise<Appointment> {
    const { appointment, listing } = await this.loadWithListing(appointmentId);

    const isStudent = appointment.student_id === userId;
    const isLandlord = listing.landlord_id === userId;
    if (!isStudent && !isLandlord) {
      throw new ForbiddenException('Bạn không có quyền hủy lịch hẹn này');
    }

    if (!ACTIVE_STATUSES.includes(appointment.status)) {
      throw new UnprocessableEntityException('Lịch hẹn không thể hủy ở trạng thái hiện tại');
    }

    if (!AppointmentsService.canCancel(appointment.scheduled_at, new Date())) {
      throw new UnprocessableEntityException('Chỉ có thể hủy lịch hẹn trước ít nhất 2 tiếng');
    }

    appointment.status = AppointmentStatus.REJECTED;
    const saved = await this.appointmentRepository.save(appointment);

    const recipientId = isStudent ? listing.landlord_id : saved.student_id;
    this.publish('appointment_cancelled', {
      appointmentId: saved.id,
      listingId: saved.listing_id,
      studentId: saved.student_id,
      landlordId: listing.landlord_id,
      scheduledAt: saved.scheduled_at,
      cancelledBy: userId,
      recipientId,
    });

    return saved;
  }

  findMy(userId: string): Promise<Appointment[]> {
    return this.appointmentRepository.find({
      where: { student_id: userId },
      order: { created_at: 'DESC' },
    });
  }

  async findForLandlord(landlordId: string): Promise<AppointmentWithStudent[]> {
    const listings = await this.listingRepository.find({ where: { landlord_id: landlordId } });
    const listingIds = listings.map((l) => l.id);
    if (listingIds.length === 0) return [];

    const appointments = await this.appointmentRepository.find({
      where: { listing_id: In(listingIds) },
      order: { created_at: 'DESC' },
    });

    // Enrich with student info from auth-service
    const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';
    const uniqueStudentIds = [...new Set(appointments.map((a) => a.student_id))];

    const studentMap = new Map<string, StudentInfo>();
    await Promise.all(
      uniqueStudentIds.map(async (id) => {
        try {
          const res = await fetch(`${authServiceUrl}/auth/users/${id}`);
          if (res.ok) {
            const data = await res.json() as StudentInfo;
            studentMap.set(id, data);
          }
        } catch (err) {
          this.logger.warn(`Could not fetch student info for ${id}: ${(err as Error).message}`);
        }
      }),
    );

    return appointments.map((a) => Object.assign(Object.create(Object.getPrototypeOf(a)), a, {
      student: studentMap.get(a.student_id),
    }));
  }

  async completeOverdueAppointments(now: Date = new Date()): Promise<Appointment[]> {
    const overdue = await this.appointmentRepository.find({
      where: { status: AppointmentStatus.CONFIRMED, scheduled_at: LessThan(now) },
    });

    const completed: Appointment[] = [];
    for (const appointment of overdue) {
      appointment.status = AppointmentStatus.COMPLETED;
      completed.push(await this.appointmentRepository.save(appointment));
    }

    if (completed.length > 0) {
      this.logger.log(`Auto-completed ${completed.length} appointment(s)`);
    }

    return completed;
  }

  findConfirmedInWindow(fromMs: number, toMs: number, now: Date = new Date()): Promise<Appointment[]> {
    const from = new Date(now.getTime() + fromMs);
    const to = new Date(now.getTime() + toMs);
    return this.appointmentRepository
      .createQueryBuilder('a')
      .where('a.status = :status', { status: AppointmentStatus.CONFIRMED })
      .andWhere('a.scheduled_at >= :from', { from })
      .andWhere('a.scheduled_at < :to', { to })
      .getMany();
  }

  private async loadWithListing(
    appointmentId: string,
  ): Promise<{ appointment: Appointment; listing: Listing }> {
    const appointment = await this.appointmentRepository.findOne({ where: { id: appointmentId } });
    if (!appointment) {
      throw new NotFoundException(`Không tìm thấy lịch hẹn với id "${appointmentId}"`);
    }

    const listing = await this.listingRepository.findOne({ where: { id: appointment.listing_id } });
    if (!listing) {
      throw new NotFoundException(`Không tìm thấy tin trọ gắn với lịch hẹn "${appointmentId}"`);
    }

    return { appointment, listing };
  }

  publish(action: string, payload: Record<string, unknown>): void {
    this.notificationsQueue.add({ action, ...payload }).catch((err) => {
      this.logger.error(`Failed to publish "${action}" notification event`, err as Error);
    });
  }
}
