import { IsString, MinLength } from 'class-validator';

export class CreateReplyDto {
  @IsString()
  @MinLength(1, { message: 'Nội dung phản hồi không được để trống' })
  content: string;
}
