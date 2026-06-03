import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { Appointment } from './entities/appointment.entity';

type AuthUser = { id: string; email: string; role: string };

@Controller('appointments')
@UseGuards(JwtAuthGuard)
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAppointmentDto,
  ): Promise<Appointment> {
    return this.appointmentsService.create(user.id, dto);
  }

  @Get('my')
  findMy(@CurrentUser() user: AuthUser): Promise<Appointment[]> {
    return this.appointmentsService.findMy(user.id);
  }

  @Get('landlord')
  findForLandlord(@CurrentUser() user: AuthUser): Promise<Appointment[]> {
    return this.appointmentsService.findForLandlord(user.id);
  }

  @Patch(':id/confirm')
  confirm(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<Appointment> {
    return this.appointmentsService.confirm(id, user.id);
  }

  @Patch(':id/reject')
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<Appointment> {
    return this.appointmentsService.reject(id, user.id);
  }

  @Patch(':id/cancel')
  cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<Appointment> {
    return this.appointmentsService.cancel(id, user.id);
  }
}
