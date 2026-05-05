export interface PackageDetailTrainer {
  trainerId: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  specialties: string | null;
  isActive: boolean;
  pricePerSession: unknown;
}

export interface MembershipPackageDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ptProgramDescription: string | null;
  packageType: string;
  durationDays: number;
  price: unknown;
  ptSessionsIncluded: number;
  includesGroupClasses: boolean;
  maxGroupClassesPerMonth: number | null;
  isActive: boolean;
  assignedTrainers: PackageDetailTrainer[];
}
