import { IsEnum } from 'class-validator';
import { RoomStatus } from '../entities/listing.entity';

export class UpdateRoomStatusDto {
  @IsEnum(RoomStatus)
  room_status: RoomStatus;
}
