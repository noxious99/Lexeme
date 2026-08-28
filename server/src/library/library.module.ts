import { Module } from '@nestjs/common';

import { LibraryController } from './library.controller.js';
import { LibraryService } from './library.service.js';
import { StudyModule } from '../study/study.module.js';

@Module({
  imports: [StudyModule],
  controllers: [LibraryController],
  providers: [LibraryService],
})
export class LibraryModule {}
