import { Body, Controller, ForbiddenException, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsNotEmpty, MinLength } from 'class-validator';
import type { AuthResponseDto } from '@afdip/shared';
import { AuthService } from './auth.service';
import { Public } from './jwt-auth.guard';
import { AuditService } from '../audit/audit.service';

class RegisterDto {
  @IsEmail()
  email!: string;

  @MinLength(8)
  password!: string;

  @IsNotEmpty()
  name!: string;

  @IsNotEmpty()
  organizationName!: string;
}

class LoginDto {
  @IsEmail()
  email!: string;

  @IsNotEmpty()
  password!: string;
}

// M5: auth endpoints get a tight brute-force limit on top of the global one.
@Throttle({ default: { ttl: 60_000, limit: 10 } })
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    const result = await this.auth.register(dto);
    await this.audit.log(result.user.id, 'register', 'user', result.user.id);
    return result;
  }

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    const result = await this.auth.login(dto.email, dto.password);
    await this.audit.log(result.user.id, 'login', 'user', result.user.id);
    return result;
  }

  /** Open-access mode: direct platform use with no registration or email. */
  @Public()
  @Post('guest')
  async guest(): Promise<AuthResponseDto> {
    if (process.env.AUTH_MODE !== 'open') {
      throw new ForbiddenException('Guest access is disabled (AUTH_MODE != open)');
    }
    const result = await this.auth.guestSession();
    await this.audit.log(result.user.id, 'login', 'user', result.user.id, { guest: true });
    return result;
  }
}
