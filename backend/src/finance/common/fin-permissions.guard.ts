import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasFinPermission } from './fin-rbac';

export const FIN_PERMISSIONS_KEY = 'fin_permissions';
export const FinPermissions = (...permissions: string[]) =>
  SetMetadata(FIN_PERMISSIONS_KEY, permissions);

@Injectable()
export class FinPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      FIN_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Authentication required for Finance resource');
    }

    const hasAnyRequired = required.some((perm) => hasFinPermission(user, perm));
    if (!hasAnyRequired) {
      const roleName = user.role?.name || user.role || 'UNKNOWN';
      throw new ForbiddenException(
        `Role '${roleName}' lacks required Finance permission(s): ${required.join(', ')}`,
      );
    }

    return true;
  }
}
