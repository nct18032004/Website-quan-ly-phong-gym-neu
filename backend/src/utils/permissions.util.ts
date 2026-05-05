import type { UserRole } from "@prisma/client";

/** Permission codes aligned with SPECIFICATION.md §12 — used by GET /auth/me for UI guards. */
export function permissionsForRole(role: UserRole): string[] {
  const base = ["auth:change-password:own", "notifications:read:own"] as const;

  switch (role) {
    case "ADMIN":
      return [
        ...base,
        "admin:users:manage",
        "members:view:any",
        "members:create",
        "members:update",
        "members:lock",
        "members:export",
        "members:verify:gate",
        "packages:manage",
        "content:package-announcements:manage:any",
        "packages:apply-promo:any",
        "subscriptions:cancel:any",
        "trainers:profile:manage",
        "trainers:assignments:manage:any",
        "pt:schedule:manage:any",
        "pt:booking:confirm:any",
        "pt:booking:cancel:any",
        "checkin:pt:approve:assigned",
        "pt:attendance:mark:any",
        "pt:commission:view:any",
        "classes:schedule:manage:any",
        "classes:attendance:mark:any",
        "classes:schedule:cancel:any",
        "payments:view:any",
        "payments:process:cash",
        "payments:create:vnpay",
        "payments:refund:any",
        "reports:view:any",
        "reports:export:any",
        "notifications:send:any",
        "articles:manage:any",
        "articles:read:public",
        "chatbot:use:own",
      ];
    case "STAFF":
      return [
        ...base,
        "members:view:any",
        "members:create",
        "members:update",
        "members:verify:gate",
        "packages:apply-promo:any",
        "subscriptions:cancel:any",
        "classes:schedule:manage:any",
        "classes:attendance:mark:any",
        "payments:view:any",
        "payments:process:cash",
        "payments:create:vnpay",
        "reports:view:any",
        "reports:export:any",
        "notifications:send:any",
        "articles:read:public",
      ];
    case "TRAINER":
      return [
        ...base,
        "trainers:profile:view:any",
        "trainers:members:approve:own",
        "notifications:send:trainer-group",
        "pt:schedule:manage:any",
        "pt:booking:confirm:any",
        "pt:booking:cancel:any",
        "checkin:pt:approve:assigned",
        "pt:attendance:mark:any",
        "pt:commission:view:any",
        "articles:read:public",
        "chatbot:use:own",
      ];
    case "MEMBER":
      return [
        ...base,
        "members:view:own",
        "subscriptions:view:own",
        "subscriptions:create:own",
        "subscriptions:update:own",
        "payments:view:own",
        "pt:booking:create:own",
        "checkin:request:own",
        "classes:enroll:create:own",
        "classes:enroll:cancel:own",
        "classes:enrollments:view:own",
        "reports:view:own",
        "articles:read:public",
        "chatbot:use:own",
      ];
    default:
      return [...base];
  }
}
