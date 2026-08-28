import { Module } from '@nestjs/common';

import { ComposeController } from './compose.controller.js';
import { ComposeService } from './compose.service.js';

@Module({
  controllers: [ComposeController],
  providers: [ComposeService],
})
export class ComposeModule {}
