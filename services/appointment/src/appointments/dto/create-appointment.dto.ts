import { IsISO8601, IsNotEmpty, IsUUID } from 'class-validator';

export class CreateAppointmentDto {
  @IsUUID('4', { message: 'listing_id phải là UUID hợp lệ' })
  @IsNotEmpty({ message: 'listing_id không được để trống' })
  listing_id: string;

  /**
   * Desired viewing date and time, as an ISO-8601 timestamp string
   * (e.g. "2026-06-01T14:30:00.000Z").
   */
  @IsISO8601(
    {},
    { message: 'scheduled_at phải là thời điểm hợp lệ theo định dạng ISO-8601' },
  )
  @IsNotEmpty({ message: 'scheduled_at không được để trống' })
  scheduled_at: string;
}
