export type UserRole = "ADMIN" | "STAFF" | "TRAINER" | "MEMBER";

export type ArticleStatus = "DRAFT" | "PUBLISHED";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string | null;
  avatarUrl?: string | null;
  emailVerified?: boolean;
}

export interface AuthMePayload {
  user: AuthUser;
  permissions: string[];
  memberId: string | null;
  trainerId: string | null;
}

export interface MemberAccountMember {
  id: string;
  memberCode: string;
  idCard?: string | null;
  dateOfBirth?: string | null;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  address?: string | null;
  cardPhotoUrl?: string | null;
}

export interface AccountMePayload {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  emailVerified: boolean;
  member: MemberAccountMember | null;
  trainer: { id: string } | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiPaginated<T> {
  success: true;
  message: string;
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorBody {
  success: false;
  message: string;
  code?: string;
  details?: unknown;
}

export interface ArticleAuthor {
  fullName: string;
}

export interface ArticleTopicRef {
  id: string;
  name: string;
  slug: string;
}

export interface ArticleListItem {
  id: string;
  title: string;
  slug?: string | null;
  summary?: string | null;
  status: ArticleStatus;
  createdAt: string;
  updatedAt: string;
  author: ArticleAuthor;
  coverImageUrl?: string | null;
  topicId?: string | null;
  topic?: ArticleTopicRef | null;
  isSaved?: boolean;
}

export interface ArticleDetail extends ArticleListItem {
  content: string;
}

/** Gói trong báo cáo tổng quan hội viên (`GET /reports/member-overview`). */
export type MembershipPackageType =
  | "DAY_PASS"
  | "MONTHLY"
  | "QUARTERLY"
  | "SEMI_ANNUAL"
  | "ANNUAL"
  | "PT_PACKAGE"
  | "GROUP_CLASS_PACKAGE"
  | "CUSTOM";

export interface MemberOverviewPackage {
  id: string;
  name: string;
  slug: string;
  includesGroupClasses: boolean;
  ptSessionsIncluded: number;
  maxGroupClassesPerMonth: number | null;
  packageType: MembershipPackageType;
}

export interface MemberReportOverviewActiveSubscription {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  remainingPtSessions: number | null;
  package: MemberOverviewPackage;
}

export interface MemberReportOverviewPendingSubscription {
  id: string;
  package: { id: string; name: string; slug: string };
  /** Hóa đơn PENDING cần thanh toán để kích hoạt gói — null nếu chưa gán (lỗi dữ liệu). */
  pendingInvoice: { id: string; invoiceNumber: string; totalAmount: unknown } | null;
}

/** Phản hồi `GET /reports/member-overview` */
export interface MemberReportOverview {
  activeSubscriptions: MemberReportOverviewActiveSubscription[];
  pendingPaymentSubscriptions: MemberReportOverviewPendingSubscription[];
  upcomingPtBookings: number;
  pendingTrainerApprovals: number;
}
