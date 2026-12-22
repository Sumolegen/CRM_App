import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasHrmPermission } from './hrm-rbac';

export const HRM_PERMISSIONS_KEY = 'hrm_permissions';
export const HrmPermissions = (...permissions: string[]) =>
  SetMetadata(HRM_PERMISSIONS_KEY, permissions);

@Injectable()
export class HrmPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      HRM_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Authentication required for HRMS resource');
    }

    const hasAnyRequired = required.some((perm) => hasHrmPermission(user, perm));
    if (!hasAnyRequired) {
      const roleName = user.role?.name || user.role || 'UNKNOWN';
      throw new ForbiddenException(
        `Role '${roleName}' lacks required HRMS permission(s): ${required.join(', ')}`,
      );
    }

    return true;
  }
}
