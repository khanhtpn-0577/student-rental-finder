import { IsString, MinLength } from 'class-validator';

export class CreateReportDto {
  @IsString()
  @MinLength(1, { message: 'Lý do báo cáo không được để trống' })
  reason: string;
}
