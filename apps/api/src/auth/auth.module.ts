import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { AuditModule } from '../audit/audit.module';

/** C3: a forgotten JWT_SECRET in production would let anyone forge tokens. */
function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret === 'change-me-in-production' || secret === 'dev-secret-change-me') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET must be set to a strong random value in production');
    }
    return 'dev-secret-change-me';
  }
  return secret;
}

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: jwtSecret(),
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN ?? '1d' },
    }),
    AuditModule,
  ],
  controllers: [AuthController, OAuthController],
  providers: [AuthService, OAuthService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AuthModule {}
