import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/** The signed-in user's id, or null for a guest. Set by UserContextMiddleware. */
export const CurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | null =>
    ctx.switchToHttp().getRequest<{ userId?: string | null }>().userId ?? null,
);
