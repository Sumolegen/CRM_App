import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasInvPermission } from './inv-rbac';

export const INV_PERMISSIONS_KEY = 'inv_permissions';
export const InvPermissions = (...permissions: string[]) =>
  SetMetadata(INV_PERMISSIONS_KEY, permissions);

@Injectable()
export class InvPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      INV_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Authentication required for Inventory resource');
    }

    const hasAnyRequired = required.some((perm) => hasInvPermission(user, perm));
    if (!hasAnyRequired) {
      const roleName = user.role?.name || user.role || 'UNKNOWN';
      throw new ForbiddenException(
        `Role '${roleName}' lacks required Inventory permission(s): ${required.join(', ')}`,
      );
    }

    return true;
  }
}
