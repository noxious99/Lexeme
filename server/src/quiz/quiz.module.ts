import { Module } from '@nestjs/common';

import { QuestionWriterService } from './question-writer.service.js';
import { QuizController } from './quiz.controller.js';
import { QuizService } from './quiz.service.js';

@Module({
  controllers: [QuizController],
  providers: [QuestionWriterService, QuizService],
  exports: [QuestionWriterService, QuizService],
})
export class QuizModule {}
