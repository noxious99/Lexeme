import { Controller, Get } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

type DbHealth = {
  status: 'ok';
  latencyMs: number;
  version: string;
};

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('db')
  async db(): Promise<DbHealth> {
    const startedAt = performance.now();
    const rows = await this.prisma.$queryRaw<
      { version: string }[]
    >`SELECT version() AS version`;

    return {
      status: 'ok',
      latencyMs: Math.round(performance.now() - startedAt),
      version: rows[0]?.version ?? 'unknown',
    };
  }
}
