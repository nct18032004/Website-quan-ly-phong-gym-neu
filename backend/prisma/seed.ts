import path from "path";
import { config } from "dotenv";
config({ path: path.resolve(__dirname, "../.env") });
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const PASSWORD = "Admin@123456";
  const STAFF_PASSWORD = "Staff@123456";
  const TRAINER_PASSWORD = "Trainer@123456";
  const MEMBER_PASSWORD = "Member@123456";

  // Pre-hash passwords once so we don't need `await` inside non-async callbacks.
  const adminPasswordHash = await bcrypt.hash(PASSWORD, 12);
  const staffPasswordHash = await bcrypt.hash(STAFF_PASSWORD, 12);
  const trainerPasswordHash = await bcrypt.hash(TRAINER_PASSWORD, 12);
  const memberPasswordHash = await bcrypt.hash(MEMBER_PASSWORD, 12);

  /** Lịch demo (lớp nhóm, PT, check-in cửa) bám theo ngày chạy seed — luôn có buổi “hôm nay”. */
  function seedLocalDate(dayOffset: number, hour: number, minute: number) {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    d.setMilliseconds(0);
    return d;
  }

  /** Ảnh PNG 1×1 — demo lưu base64 trong CSDL */
  const IMG_1X1_PNG =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@gym.local" },
    update: { emailVerified: true },
    create: {
      email: "admin@gym.local",
      passwordHash: adminPasswordHash,
      fullName: "Quản trị viên",
      role: "ADMIN",
      emailVerified: true,
    },
  });

  // --- Users (STAFF / TRAINER / MEMBER) ---
  const staffUsers = await Promise.all(
    [
      { email: "staff1@gym.local", fullName: "Nhân viên A", phone: "0901000001" },
      { email: "staff2@gym.local", fullName: "Nhân viên B", phone: "0901000002" },
    ].map((u) =>
      prisma.user.upsert({
        where: { email: u.email },
        update: { emailVerified: true },
        create: {
          email: u.email,
          passwordHash: staffPasswordHash,
          fullName: u.fullName,
          phone: u.phone,
          role: "STAFF",
          emailVerified: true,
        },
      })
    )
  );

  const trainerUsers = await Promise.all(
    [
      { email: "trainer1@gym.local", fullName: "HLV Nam", phone: "0912000001", seed: "hlv-nam" },
      { email: "trainer2@gym.local", fullName: "HLV Nữ", phone: "0912000002", seed: "hlv-nu" },
      { email: "trainer3@gym.local", fullName: "HLV Huy", phone: "0912000003", seed: "hlv-huy" },
    ].map((u) => {
      const avatarUrl = `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(u.seed)}&size=128`;
      return prisma.user.upsert({
        where: { email: u.email },
        update: {
          emailVerified: true,
          fullName: u.fullName,
          phone: u.phone,
          avatarUrl,
        },
        create: {
          email: u.email,
          passwordHash: trainerPasswordHash,
          fullName: u.fullName,
          phone: u.phone,
          role: "TRAINER",
          emailVerified: true,
          avatarUrl,
        },
      });
    })
  );

  const memberUsers = await Promise.all(
    [
      { email: "member1@gym.local", fullName: "Hội viên Minh", phone: "0923000001", memberCode: "HV-1001" },
      { email: "member2@gym.local", fullName: "Hội viên An", phone: "0923000002", memberCode: "HV-1002" },
      { email: "member3@gym.local", fullName: "Hội viên Khoa", phone: "0923000003", memberCode: "HV-1003" },
      { email: "member4@gym.local", fullName: "Hội viên Hạnh", phone: "0923000004", memberCode: "HV-1004" },
      { email: "member5@gym.local", fullName: "Hội viên Linh", phone: "0923000005", memberCode: "HV-1005" },
      { email: "member6@gym.local", fullName: "Hội viên Long", phone: "0923000006", memberCode: "HV-1006" },
    ].map((u) =>
      prisma.user.upsert({
        where: { email: u.email },
        update: { emailVerified: true },
        create: {
          email: u.email,
          passwordHash: memberPasswordHash,
          fullName: u.fullName,
          phone: u.phone,
          role: "MEMBER",
          emailVerified: true,
        },
      })
    )
  );

  // --- Members + Trainers profiles ---
  await prisma.user.update({
    where: { id: memberUsers[0].id },
    data: { avatarUrl: IMG_1X1_PNG },
  });

  const members = await Promise.all(
    [
      { user: memberUsers[0], memberCode: "HV-1001", dateOfBirth: new Date(1998, 2, 10), gender: "MALE" },
      { user: memberUsers[1], memberCode: "HV-1002", dateOfBirth: new Date(1999, 6, 21), gender: "FEMALE" },
      { user: memberUsers[2], memberCode: "HV-1003", dateOfBirth: new Date(2000, 10, 5), gender: "MALE" },
      { user: memberUsers[3], memberCode: "HV-1004", dateOfBirth: new Date(1997, 0, 15), gender: "FEMALE" },
      { user: memberUsers[4], memberCode: "HV-1005", dateOfBirth: new Date(2001, 3, 28), gender: "FEMALE" },
      { user: memberUsers[5], memberCode: "HV-1006", dateOfBirth: new Date(1996, 8, 3), gender: "MALE" },
    ].map((m) =>
      prisma.member.upsert({
        where: { memberCode: m.memberCode },
        update: {},
        create: {
          userId: m.user.id,
          memberCode: m.memberCode,
          dateOfBirth: m.dateOfBirth,
          gender: m.gender as any,
          address: "TP. Hồ Chí Minh",
          notes: "Seed demo",
        },
      })
    )
  );

  const trainerProfiles: {
    user: (typeof trainerUsers)[0];
    price: number;
    bio: string;
    specialties: string;
    certificateSummary: string;
  }[] = [
    {
      user: trainerUsers[0],
      price: 180000,
      bio: `<h2>HLV Nam — Giảm mỡ &amp; thể lực</h2>
<p>Hơn <strong>5 năm</strong> đồng hành cùng hội viên tại phòng tập NEU, tập trung <em>an toàn</em> và tiến bộ bền vững.</p>
<ul><li>HIIT, cardio vùng target</li><li>Tư vấn dinh dưỡng cơ bản</li></ul>
<blockquote>Ưu tiên kỹ thuật động tác và phục hồi giữa các buổi.</blockquote>`,
      specialties: `<p><strong>Thế mạnh:</strong> giảm mỡ, tăng thể lực nền, chạy bộ &amp; máy elliptical.</p><ul><li>Nhóm nhỏ &amp; PT 1–1</li></ul>`,
      certificateSummary: `<p>ACE CPT · First aid · Workshop mobility (2024)</p>`,
    },
    {
      user: trainerUsers[1],
      price: 200000,
      bio: `<h2>HLV Nữ — Strength &amp; Hypertrophy</h2>
<p>Chương trình <strong>tăng cơ</strong> có cấu trúc: chu kỳ tải, volume, deload. Phù hợp mục tiêu hình thể và sức mạnh.</p>
<ol><li>Đánh giá 1RM / RPE</li><li>Kế hoạch 4–8 tuần</li><li>Theo dõi tiến độ hàng tuần</li></ol>`,
      specialties: `<p>Powerlifting nhập môn, hypertrophy, kỹ thuật squat / bench / deadlift.</p>`,
      certificateSummary: `<p>NSCA-CPT · Khóa biomechanics barbell · 350+ giờ coaching</p>`,
    },
    {
      user: trainerUsers[2],
      price: 160000,
      bio: `<h2>HLV Huy — Mobility &amp; phục hồi</h2>
<p>Hỗ trợ <strong>giãn cơ — ổn định khớp</strong> sau ngồi lâu hoặc chấn thương nhẹ (theo chỉ định bác sĩ).</p>
<ul><li>Foam rolling, PNF cơ bản</li><li>Bài tập nhà ngắn gọn</li></ul>`,
      specialties: `<p>Thả lỏng cơ cố định, tư thế làm việc, phục hồi nhẹ sau tập.</p>`,
      certificateSummary: `<p>Chứng chỉ corrective exercise · Yoga therapy nhập môn</p>`,
    },
  ];

  const trainers = await Promise.all(
    trainerProfiles.map((t) =>
      prisma.trainer.upsert({
        where: { userId: t.user.id },
        update: {
          bio: t.bio,
          specialties: t.specialties,
          certificateSummary: t.certificateSummary,
          pricePerSession: t.price,
          commissionPercent: 10,
          isActive: true,
        },
        create: {
          userId: t.user.id,
          bio: t.bio,
          specialties: t.specialties,
          certificateSummary: t.certificateSummary,
          pricePerSession: t.price,
          commissionPercent: 10,
          isActive: true,
        },
      })
    )
  );

  // --- Membership packages ---
  const packages = await Promise.all(
    [
      {
        slug: "goi-ngay-1",
        name: "Day Pass (1 ngày)",
        packageType: "DAY_PASS",
        durationDays: 1,
        price: 99000,
        ptSessionsIncluded: 0,
        includesGroupClasses: true,
        description: "Vé tập trong ngày — phù hợp trải nghiệm nhanh hoặc khách vãng lai.",
        ptProgramDescription: null as string | null,
      },
      {
        slug: "goi-thang-1",
        name: "Gói Tháng",
        packageType: "MONTHLY",
        durationDays: 30,
        price: 499000,
        ptSessionsIncluded: 2,
        includesGroupClasses: true,
        description: "Gói tháng linh hoạt, kèm 2 buổi PT 1-1 để HLV đồng hành định hướng buổi đầu.",
        ptProgramDescription:
          "2 buổi PT dùng để đánh giá thể trạng, hướng dẫn kỹ thuật cơ bản và gợi ý lịch tập phòng gym. Buổi PT có hiệu lực trong thời hạn gói; vui lòng đặt lịch trước với HLV được phân công.",
      },
      {
        slug: "goi-3thang",
        name: "Gói 3 tháng",
        packageType: "QUARTERLY",
        durationDays: 90,
        price: 1199000,
        ptSessionsIncluded: 6,
        includesGroupClasses: true,
        description: "Lộ trình 3 tháng — 6 buổi PT xen kẽ theo dõi tiến độ và điều chỉnh chương trình.",
        ptProgramDescription:
          "6 buổi PT được khuyến nghị phân bổ 2 buổi/tháng để duy trì tiến độ. Mỗi buổi 60 phút (theo lịch phòng), gồm khởi động, phần chính và giãn cơ. HLV ghi nhận mục tiêu và phản hồi sau mỗi phase.",
      },
      {
        slug: "goi-6thang",
        name: "Gói 6 tháng",
        packageType: "SEMI_ANNUAL",
        durationDays: 180,
        price: 2199000,
        ptSessionsIncluded: 14,
        includesGroupClasses: true,
        description: "Ưu đãi 6 tháng với 14 buổi PT — phù hợp mục tiêu thay đổi hình thể rõ rệt.",
        ptProgramDescription:
          "14 buổi PT: giai đoạn 1 tập trung nền tảng và thói quen; giai đoạn 2 tăng cường cường độ/chuyên môn theo chuyên môn HLV. Có thể phối hợp lớp nhóm trong cùng thời hạn gói.",
      },
      {
        slug: "goi-nam",
        name: "Gói Năm",
        packageType: "ANNUAL",
        durationDays: 365,
        price: 3999000,
        ptSessionsIncluded: 30,
        includesGroupClasses: true,
        description: "Gói dài hạn 12 tháng — 30 buổi PT và quyền lợi lớp nhóm theo điều kiện phòng tập.",
        ptProgramDescription:
          "30 buổi PT linh hoạt trong năm; khuyến nghị lịch định kỳ với HLV phụ trách. Hỗ trợ điều chỉnh chương trình theo mùa hoặc mục tiêu mới (giảm mỡ, tăng cơ, sức bền).",
      },
      {
        slug: "goi-pt-10-buoi",
        name: "Gói PT 10 buổi",
        packageType: "PT_PACKAGE",
        durationDays: 60,
        price: 3500000,
        ptSessionsIncluded: 10,
        includesGroupClasses: false,
        description: "Gói chuyên sâu Personal Training — 10 buổi 1-1 trong 60 ngày.",
        ptProgramDescription:
          "10 buổi PT 1-1, tập trung mục tiêu cá nhân (giảm mỡ, tăng cơ, phục hồi…). Trước buổi đầu: khảo sát nhanh và thống nhất lịch. Buổi tập gồm demo động tác, theo dõi tư thế và tải tập phù hợp trình độ. Không bao gồm lớp nhóm; vé phòng gym theo chính sách gói.",
      },
    ].map((p) =>
      prisma.membershipPackage.upsert({
        where: { slug: p.slug },
        update: {
          name: p.name,
          description: p.description,
          ptProgramDescription: p.ptProgramDescription,
          packageType: p.packageType as any,
          durationDays: p.durationDays,
          price: p.price,
          ptSessionsIncluded: p.ptSessionsIncluded,
          includesGroupClasses: p.includesGroupClasses,
          maxGroupClassesPerMonth: p.includesGroupClasses ? 8 : null,
          isActive: true,
        },
        create: {
          name: p.name,
          slug: p.slug,
          description: p.description,
          ptProgramDescription: p.ptProgramDescription,
          packageType: p.packageType as any,
          durationDays: p.durationDays,
          price: p.price,
          ptSessionsIncluded: p.ptSessionsIncluded,
          includesGroupClasses: p.includesGroupClasses,
          maxGroupClassesPerMonth: p.includesGroupClasses ? 8 : null,
          isActive: true,
        },
      })
    )
  );

  const pkgPt10 = packages.find((p) => p.slug === "goi-pt-10-buoi");
  const pkgThang = packages.find((p) => p.slug === "goi-thang-1");
  const trainerAssignPairs: { packageId: string; trainerId: string }[] = [];
  if (pkgPt10) {
    trainerAssignPairs.push(
      { packageId: pkgPt10.id, trainerId: trainers[0].id },
      { packageId: pkgPt10.id, trainerId: trainers[1].id }
    );
  }
  if (pkgThang) {
    trainerAssignPairs.push({ packageId: pkgThang.id, trainerId: trainers[0].id });
  }
  for (const a of trainerAssignPairs) {
    await prisma.packageTrainerAssignment.upsert({
      where: { packageId_trainerId: { packageId: a.packageId, trainerId: a.trainerId } },
      update: {},
      create: { packageId: a.packageId, trainerId: a.trainerId },
    });
  }

  // --- Discount codes ---
  const discountCodes = await Promise.all(
    [
      { code: "NEU10", isPercent: true, value: 10, maxUses: 100, validFrom: new Date(2026, 0, 1), validTo: new Date(2026, 11, 31) },
      { code: "NEU200K", isPercent: false, value: 200000, maxUses: 50, validFrom: new Date(2026, 0, 1), validTo: new Date(2026, 11, 30) },
      { code: "FLASH5", isPercent: true, value: 5, maxUses: 200, validFrom: new Date(2026, 0, 1), validTo: new Date(2026, 11, 31) },
    ].map((d) =>
      prisma.discountCode.upsert({
        where: { code: d.code },
        update: {},
        create: {
          code: d.code,
          isPercent: d.isPercent,
          value: d.value,
          maxUses: d.maxUses,
          validFrom: d.validFrom,
          validTo: d.validTo,
          isActive: true,
        },
      })
    )
  );

  // --- Subscriptions + Invoices + Payments ---
  const sub1Start = new Date(2026, 2, 1);
  const sub1End = new Date(2026, 2, 31);
  const sub1 = await prisma.memberSubscription.findFirst({
    where: { memberId: members[0].id, packageId: packages[1].id, startDate: sub1Start },
  });
  const sub1Row =
    sub1 ??
    (await prisma.memberSubscription.create({
      data: {
        memberId: members[0].id,
        packageId: packages[1].id,
        discountCodeId: discountCodes[0].id,
        startDate: sub1Start,
        endDate: sub1End,
        status: "ACTIVE",
        remainingPtSessions: 1,
      },
    }));

  const subtotal1 = Number(packages[1].price);
  const discount1 = subtotal1 * 0.1;
  const total1 = subtotal1 - discount1;
  const invoice1 = await prisma.invoice.upsert({
    where: { invoiceNumber: "INV-NEU-0001" },
    update: {},
    create: {
      invoiceNumber: "INV-NEU-0001",
      memberId: members[0].id,
      subscriptionId: sub1Row.id,
      subtotal: subtotal1,
      discountAmount: discount1,
      taxAmount: 0,
      totalAmount: total1,
      status: "PAID",
      dueDate: sub1Start,
    },
  });

  const existingPayment1 = await prisma.payment.findFirst({
    where: { invoiceId: invoice1.id, method: "CASH", status: "COMPLETED" },
  });
  if (!existingPayment1) {
    await prisma.payment.create({
      data: {
        invoiceId: invoice1.id,
        amount: invoice1.totalAmount,
        method: "CASH",
        status: "COMPLETED",
        paidAt: new Date(2026, 2, 2),
      },
    });
  }

  const sub2Start = new Date(2026, 2, 15);
  const sub2End = new Date(2026, 4, 13);
  const sub2 = await prisma.memberSubscription.findFirst({
    where: { memberId: members[1].id, packageId: packages[5].id, startDate: sub2Start },
  });
  const sub2Row =
    sub2 ??
    (await prisma.memberSubscription.create({
      data: {
        memberId: members[1].id,
        packageId: packages[5].id,
        discountCodeId: discountCodes[1].id,
        startDate: sub2Start,
        endDate: sub2End,
        status: "PENDING_PAYMENT",
        remainingPtSessions: 10,
      },
    }));

  const subtotal2 = Number(packages[5].price);
  const discount2 = 200000;
  const total2 = subtotal2 - discount2;
  const invoice2 = await prisma.invoice.upsert({
    where: { invoiceNumber: "INV-NEU-0002" },
    update: {},
    create: {
      invoiceNumber: "INV-NEU-0002",
      memberId: members[1].id,
      subscriptionId: sub2Row.id,
      subtotal: subtotal2,
      discountAmount: discount2,
      taxAmount: 0,
      totalAmount: total2,
      status: "PENDING",
      dueDate: new Date(2026, 2, 16),
    },
  });
  // No payment for PENDING invoice.

  const sub3Start = new Date(2025, 10, 1);
  const sub3End = new Date(2026, 2, 31);
  const sub3 = await prisma.memberSubscription.findFirst({
    where: { memberId: members[2].id, packageId: packages[2].id, startDate: sub3Start },
  });
  const sub3Row =
    sub3 ??
    (await prisma.memberSubscription.create({
      data: {
        memberId: members[2].id,
        packageId: packages[2].id,
        discountCodeId: discountCodes[2].id,
        startDate: sub3Start,
        endDate: sub3End,
        status: "EXPIRED",
        remainingPtSessions: 0,
      },
    }));

  const subtotal3 = Number(packages[2].price);
  const discount3 = subtotal3 * 0.05;
  const total3 = subtotal3 - discount3;
  const invoice3 = await prisma.invoice.upsert({
    where: { invoiceNumber: "INV-NEU-0003" },
    update: {},
    create: {
      invoiceNumber: "INV-NEU-0003",
      memberId: members[2].id,
      subscriptionId: sub3Row.id,
      subtotal: subtotal3,
      discountAmount: discount3,
      taxAmount: 0,
      totalAmount: total3,
      status: "PAID",
      dueDate: new Date(2025, 11, 1),
    },
  });

  const existingPayment3 = await prisma.payment.findFirst({
    where: { invoiceId: invoice3.id, method: "BANK_TRANSFER", status: "COMPLETED" },
  });
  if (!existingPayment3) {
    await prisma.payment.create({
      data: {
        invoiceId: invoice3.id,
        amount: invoice3.totalAmount,
        method: "BANK_TRANSFER",
        status: "COMPLETED",
        transactionRef: "VNB-NEU-2026-01",
        paidAt: new Date(2025, 11, 5),
      },
    });
  }

  // --- Check-ins phòng gym (quầy ghi / HV tự xác nhận — không dùng thẻ/QR) ---
  const checkIns = [
    { member: members[0], at: seedLocalDate(0, 8, 15), source: "STAFF_MANUAL" as const },
    { member: members[0], at: seedLocalDate(0, 17, 40), source: "MEMBER_GYM_VISIT" as const },
    { member: members[1], at: seedLocalDate(0, 9, 10), source: "STAFF_MANUAL" as const },
    { member: members[2], at: seedLocalDate(0, 7, 55), source: "MEMBER_GYM_VISIT" as const },
    { member: members[3], at: seedLocalDate(-1, 19, 20), source: "STAFF_MANUAL" as const },
    { member: members[4], at: seedLocalDate(-1, 18, 5), source: "MEMBER_GYM_VISIT" as const },
    { member: members[5], at: seedLocalDate(-1, 16, 10), source: "STAFF_MANUAL" as const },
  ];
  for (const c of checkIns) {
    const exists = await prisma.checkIn.findFirst({
      where: { memberId: c.member.id, checkedInAt: c.at },
    });
    if (exists) continue;
    await prisma.checkIn.create({
      data: {
        memberId: c.member.id,
        checkedInAt: c.at,
        checkedOutAt: new Date(c.at.getTime() + 60 * 60 * 1000),
        source: c.source as any,
        note: "Seed demo",
      },
    });
  }

  // --- PT bookings + PT sessions ---
  const ptBookings = [
    {
      member: members[0],
      trainer: trainers[0],
      start: seedLocalDate(-1, 10, 0),
      end: seedLocalDate(-1, 11, 0),
      status: "COMPLETED" as const,
    },
    {
      member: members[1],
      trainer: trainers[1],
      start: seedLocalDate(0, 14, 0),
      end: seedLocalDate(0, 15, 0),
      status: "CONFIRMED" as const,
    },
    {
      member: members[2],
      trainer: trainers[2],
      start: seedLocalDate(1, 9, 0),
      end: seedLocalDate(1, 10, 0),
      status: "PENDING" as const,
    },
    {
      member: members[3],
      trainer: trainers[0],
      start: seedLocalDate(1, 16, 0),
      end: seedLocalDate(1, 17, 0),
      status: "COMPLETED" as const,
    },
    {
      member: members[4],
      trainer: trainers[1],
      start: seedLocalDate(-2, 8, 30),
      end: seedLocalDate(-2, 9, 30),
      status: "REJECTED" as const,
    },
  ];

  const createdPtBookings: { id: string }[] = [];
  for (const b of ptBookings) {
    const exists = await prisma.ptBooking.findFirst({
      where: {
        memberId: b.member.id,
        trainerId: b.trainer.id,
        scheduledStart: b.start,
      },
    });
    const row =
      exists ??
      (await prisma.ptBooking.create({
        data: {
          memberId: b.member.id,
          trainerId: b.trainer.id,
          scheduledStart: b.start,
          scheduledEnd: b.end,
          status: b.status as any,
          notes: "Seed demo PT",
        },
      }));
    createdPtBookings.push({ id: row.id });

    if (b.status === "COMPLETED") {
      const already = await prisma.ptSession.findUnique({ where: { bookingId: row.id } });
      if (!already) {
        await prisma.ptSession.create({
          data: {
            bookingId: row.id,
            trainerId: b.trainer.id,
            memberId: b.member.id,
            completedAt: b.end,
            trainerRating: 5,
            memberFeedback: "Buổi tập tốt, tăng sức bền.",
          },
        });
      }
    }
  }

  // --- Group classes + Class schedules + Enrollments ---
  const groupClasses = await Promise.all(
    [
      { name: "Yoga", description: "Giãn cơ - thả lỏng", defaultDurationMinutes: 60 },
      { name: "Boxing", description: "Tăng sức bền & phản xạ", defaultDurationMinutes: 60 },
      { name: "Pilates", description: "Cải thiện form & core", defaultDurationMinutes: 55 },
      { name: "Zumba", description: "Nhảy đốt mỡ", defaultDurationMinutes: 45 },
      { name: "Strength", description: "Tập sức mạnh toàn thân", defaultDurationMinutes: 50 },
    ].map(async (gc) => {
      const existing = await prisma.groupClass.findFirst({ where: { name: gc.name } });
      if (existing) return existing;
      return prisma.groupClass.create({
        data: {
          name: gc.name,
          description: gc.description,
          defaultDurationMinutes: gc.defaultDurationMinutes,
          isActive: true,
        },
      });
    })
  );

  // Gói ↔ môn lớp nhóm (hội viên chỉ thấy lịch các môn được gói cho phép)
  const linkPackageGroupClasses: Record<string, string[]> = {
    "goi-ngay-1": ["Yoga", "Boxing"],
    "goi-thang-1": ["Yoga", "Boxing", "Pilates"],
    "goi-3thang": ["Yoga", "Boxing", "Pilates", "Zumba"],
    "goi-6thang": ["Yoga", "Boxing", "Pilates", "Zumba", "Strength"],
    "goi-nam": ["Yoga", "Boxing", "Pilates", "Zumba", "Strength"],
  };
  for (const [slug, names] of Object.entries(linkPackageGroupClasses)) {
    const pkg = packages.find((p) => p.slug === slug);
    if (!pkg) continue;
    await prisma.packageGroupClassAccess.deleteMany({ where: { packageId: pkg.id } });
    const rows = names
      .map((n) => {
        const gc = groupClasses.find((g) => g.name === n);
        return gc ? { packageId: pkg.id, groupClassId: gc.id } : null;
      })
      .filter((r): r is { packageId: string; groupClassId: string } => r !== null);
    if (rows.length) {
      await prisma.packageGroupClassAccess.createMany({ data: rows, skipDuplicates: true });
    }
  }

  const seedGroupClassIds = groupClasses.map((g) => g.id);
  await prisma.classCheckInRequest.deleteMany({
    where: { schedule: { groupClassId: { in: seedGroupClassIds } } },
  });
  await prisma.classEnrollment.deleteMany({
    where: { schedule: { groupClassId: { in: seedGroupClassIds } } },
  });
  await prisma.classSchedule.deleteMany({
    where: { groupClassId: { in: seedGroupClassIds } },
  });

  const stStrengthAm = seedLocalDate(0, 8, 0);
  const stYogaPm = seedLocalDate(0, 18, 0);
  const stBoxingPm = seedLocalDate(0, 19, 15);
  const stPilates = seedLocalDate(1, 18, 0);
  const stZumba = seedLocalDate(1, 19, 0);
  const stStrengthEarly = seedLocalDate(2, 8, 0);

  const schedulesToCreate: Array<{
    groupClassId: string;
    trainerId?: string;
    roomName: string;
    startTime: Date;
    endTime: Date;
    maxCapacity: number;
    status: "SCHEDULED" | "CANCELLED";
  }> = [
    {
      groupClassId: groupClasses[4].id,
      trainerId: trainers[1].id,
      roomName: "Room B",
      startTime: stStrengthAm,
      endTime: new Date(stStrengthAm.getTime() + 50 * 60_000),
      maxCapacity: 20,
      status: "SCHEDULED",
    },
    {
      groupClassId: groupClasses[0].id,
      trainerId: trainers[2].id,
      roomName: "Room A",
      startTime: stYogaPm,
      endTime: new Date(stYogaPm.getTime() + 60 * 60_000),
      maxCapacity: 25,
      status: "SCHEDULED",
    },
    {
      groupClassId: groupClasses[1].id,
      trainerId: trainers[0].id,
      roomName: "Room B",
      startTime: stBoxingPm,
      endTime: new Date(stBoxingPm.getTime() + 60 * 60_000),
      maxCapacity: 18,
      status: "SCHEDULED",
    },
    {
      groupClassId: groupClasses[2].id,
      trainerId: trainers[1].id,
      roomName: "Room A",
      startTime: stPilates,
      endTime: new Date(stPilates.getTime() + 55 * 60_000),
      maxCapacity: 20,
      status: "SCHEDULED",
    },
    {
      groupClassId: groupClasses[3].id,
      trainerId: trainers[0].id,
      roomName: "Room C",
      startTime: stZumba,
      endTime: new Date(stZumba.getTime() + 45 * 60_000),
      maxCapacity: 30,
      status: "SCHEDULED",
    },
    {
      groupClassId: groupClasses[4].id,
      trainerId: trainers[1].id,
      roomName: "Room D",
      startTime: stStrengthEarly,
      endTime: new Date(stStrengthEarly.getTime() + 50 * 60_000),
      maxCapacity: 20,
      status: "SCHEDULED",
    },
  ];

  const schedules = [];
  for (const s of schedulesToCreate) {
    const row = await prisma.classSchedule.create({
      data: {
        groupClassId: s.groupClassId,
        trainerId: s.trainerId ?? null,
        roomName: s.roomName,
        startTime: s.startTime,
        endTime: s.endTime,
        maxCapacity: s.maxCapacity,
        minCapacity: 1,
        status: s.status as any,
      },
    });
    schedules.push(row);
  }

  for (const [i, sch] of schedules.entries()) {
    const memberIds = members
      .slice(i % members.length, (i % members.length) + 3)
      .map((m) => m.id);
    for (const mid of memberIds) {
      await prisma.classEnrollment.create({
        data: {
          scheduleId: sch.id,
          memberId: mid,
          status: "ENROLLED",
          enrolledAt: sch.startTime,
        },
      });
    }
  }

  await prisma.classEnrollment.upsert({
    where: {
      scheduleId_memberId: { scheduleId: schedules[1].id, memberId: members[0].id },
    },
    update: {},
    create: {
      scheduleId: schedules[1].id,
      memberId: members[0].id,
      status: "ENROLLED",
      enrolledAt: schedules[1].startTime,
    },
  });

  const enrStrengthAm = await prisma.classEnrollment.findUnique({
    where: { scheduleId_memberId: { scheduleId: schedules[0].id, memberId: members[0].id } },
  });
  if (enrStrengthAm) {
    await prisma.classEnrollment.update({
      where: { id: enrStrengthAm.id },
      data: { status: "ATTENDED" },
    });
    await prisma.classCheckInRequest.upsert({
      where: { enrollmentId: enrStrengthAm.id },
      create: {
        enrollmentId: enrStrengthAm.id,
        memberId: members[0].id,
        scheduleId: schedules[0].id,
        trainerId: trainers[1].id,
        status: "APPROVED",
        memberNote: "Có mặt buổi sáng",
        trainerNote: "Đã xác nhận",
        reviewedAt: new Date(stStrengthAm.getTime() + 20 * 60_000),
        reviewedByTrainerId: trainers[1].id,
      },
      update: {
        status: "APPROVED",
        memberNote: "Có mặt buổi sáng",
        trainerNote: "Đã xác nhận",
        reviewedAt: new Date(stStrengthAm.getTime() + 20 * 60_000),
        reviewedByTrainerId: trainers[1].id,
      },
    });
  }

  const enrYogaPm = await prisma.classEnrollment.findUnique({
    where: { scheduleId_memberId: { scheduleId: schedules[1].id, memberId: members[0].id } },
  });
  if (enrYogaPm) {
    await prisma.classCheckInRequest.upsert({
      where: { enrollmentId: enrYogaPm.id },
      create: {
        enrollmentId: enrYogaPm.id,
        memberId: members[0].id,
        scheduleId: schedules[1].id,
        trainerId: trainers[2].id,
        status: "PENDING",
        memberNote: "Đã đến phòng, chờ HLV duyệt",
      },
      update: {
        status: "PENDING",
        trainerNote: null,
        reviewedAt: null,
        reviewedByTrainerId: null,
        memberNote: "Đã đến phòng, chờ HLV duyệt",
      },
    });
  }

  // --- Body metrics ---
  for (const m of members) {
    for (const rec of [
      { date: seedLocalDate(-2, 10, 30), w: 60 + Math.random() * 10, h: 165 + Math.random() * 10 },
      { date: seedLocalDate(-1, 10, 30), w: 60 + Math.random() * 10, h: 165 + Math.random() * 10 },
    ]) {
      const exists = await prisma.bodyMetric.findFirst({
        where: { memberId: m.id, recordedAt: rec.date },
      });
      if (exists) continue;
      const bmi = rec.w / Math.pow(rec.h / 100, 2);
      await prisma.bodyMetric.create({
        data: {
          memberId: m.id,
          weightKg: Number(rec.w.toFixed(2)),
          heightCm: Number(rec.h.toFixed(2)),
          bmi: Number(bmi.toFixed(2)),
          recordedAt: rec.date,
          note: "Seed demo",
        },
      });
    }
  }

  // --- Equipment ---
  const equipments = [
    { name: "Treadmill NEU T1", serialNumber: "EQ-TM-0001", status: "OK", lastMaintenance: new Date(2026, 2, 20) },
    { name: "Dumbbell Set 20kg", serialNumber: "EQ-DB-0020", status: "OK", lastMaintenance: new Date(2026, 1, 28) },
    { name: "Barbell 20kg", serialNumber: "EQ-BB-0003", status: "OK", lastMaintenance: new Date(2026, 2, 5) },
    { name: "Leg Press", serialNumber: "EQ-LP-0007", status: "OK", lastMaintenance: new Date(2026, 0, 18) },
    { name: "Yoga Mat", serialNumber: null, status: "OK", lastMaintenance: new Date(2026, 1, 10) },
    { name: "Cable Station", serialNumber: "EQ-CB-0012", status: "OK", lastMaintenance: new Date(2025, 11, 20) },
    { name: "Kettlebell 16kg", serialNumber: null, status: "OK", lastMaintenance: null },
    { name: "Pull-up Bar", serialNumber: null, status: "OK", lastMaintenance: null },
  ];
  for (const e of equipments) {
    const exists = await prisma.equipment.findFirst({
      where: { name: e.name },
    });
    if (exists) continue;
    await prisma.equipment.create({
      data: {
        name: e.name,
        serialNumber: e.serialNumber,
        status: e.status,
        lastMaintenance: e.lastMaintenance ?? null,
        notes: "Seed demo",
      },
    });
  }

  // --- Workout plans + Trainer payroll ---
  for (const t of trainers) {
    // one workout plan per member
    for (const m of members.slice(0, 3)) {
      const title = `Plan 4 tuần - ${m.memberCode}`;
      const exists = await prisma.workoutPlan.findFirst({
        where: { trainerId: t.id, memberId: m.id, title },
      });
      if (exists) continue;
      await prisma.workoutPlan.create({
        data: {
          trainerId: t.id,
          memberId: m.id,
          title,
          content: {
            week: 1,
            focus: "Full body",
            notes: "Seed demo",
          },
        },
      });
    }

    const payrollWhere = { trainerId: t.id, periodYear: 2026, periodMonth: 4 };
    await prisma.trainerPayroll.upsert({
      where: { trainerId_periodYear_periodMonth: payrollWhere },
      update: {},
      create: {
        trainerId: t.id,
        periodYear: payrollWhere.periodYear,
        periodMonth: payrollWhere.periodMonth,
        totalSessions: 24,
        grossAmount: 2400000,
        notes: "Seed demo payroll",
      },
    });
  }

  // --- Notifications ---
  const notifPayload = [
    { title: "Báo cáo hệ thống", body: "Seed demo thông báo hệ thống.", type: "SYSTEM" as const },
    { title: "Nhắc gia hạn", body: "Seed demo nhắc gia hạn gói.", type: "RENEWAL" as const },
    { title: "Nhắc lớp Yoga", body: "Seed demo nhắc lớp nhóm.", type: "CLASS_REMINDER" as const },
    { title: "Nhắc buổi PT", body: "Seed demo nhắc buổi PT.", type: "PT_REMINDER" as const },
    { title: "Thanh toán thành công", body: "Seed demo nhắc thanh toán.", type: "PAYMENT" as const },
  ];

  for (const n of notifPayload) {
    const exists = await prisma.notification.findFirst({
      where: { userId: adminUser.id, title: n.title, body: n.body, type: n.type as any },
    });
    if (exists) continue;
    await prisma.notification.create({
      data: {
        userId: adminUser.id,
        title: n.title,
        body: n.body,
        type: n.type as any,
      },
    });
  }

  // --- Chủ đề & bài viết (ảnh bìa base64 demo) ---
  const topicFitness = await prisma.articleTopic.upsert({
    where: { slug: "the-luc-dinh-duong" },
    update: {},
    create: {
      name: "Thể lực & dinh dưỡng",
      slug: "the-luc-dinh-duong",
      description: "Ăn uống, phục hồi",
      sortOrder: 1,
    },
  });
  const topicTapLuyen = await prisma.articleTopic.upsert({
    where: { slug: "tap-luyen" },
    update: {},
    create: {
      name: "Tập luyện",
      slug: "tap-luyen",
      description: "Kỹ thuật & gợi ý buổi tập",
      sortOrder: 2,
    },
  });
  const topicPhucHoi = await prisma.articleTopic.upsert({
    where: { slug: "phuc-hoi-chan-thuong-nhe" },
    update: {},
    create: {
      name: "Phục hồi & phòng ngừa",
      slug: "phuc-hoi-chan-thuong-nhe",
      description: "Giãn cơ, ngủ nghỉ, hạn chế quá tải",
      sortOrder: 3,
    },
  });
  const topicThoiQuen = await prisma.articleTopic.upsert({
    where: { slug: "thoi-quen-ky-luat" },
    update: {},
    create: {
      name: "Thói quen & kỷ luật",
      slug: "thoi-quen-ky-luat",
      description: "Duy trì tập luyện bền vững",
      sortOrder: 4,
    },
  });
  const topicThietBi = await prisma.articleTopic.upsert({
    where: { slug: "thiet-bi-an-toan-tap" },
    update: {},
    create: {
      name: "Thiết bị & an toàn tập",
      slug: "thiet-bi-an-toan-tap",
      description: "Sử dụng máy tập đúng cách",
      sortOrder: 5,
    },
  });

  const articleSeeds = [
    {
      slug: "dinh-duong-co-ban-hoi-vien",
      title: "Dinh dưỡng cơ bản cho hội viên",
      summary: "Protein, nước và thời điểm ăn quanh buổi tập.",
      topicId: topicFitness.id,
      content:
        "<p>Uống đủ nước, ưu tiên protein sau tập, hạn chế đồ ngọt ngay trước giờ luyện tập.</p><p><em>Bài viết seed — NEU FitHub</em></p>",
    },
    {
      slug: "khoi-dong-tranh-chan-thuong",
      title: "Khởi động để giảm chấn thương",
      summary: "5-10 phút mobility và tăng dần cường độ.",
      topicId: topicTapLuyen.id,
      content:
        "<p>Luôn khởi động nhẹ 5 phút, sau đó động tác đặc thù theo buổi tập (chân, vai, core).</p>",
    },
    {
      slug: "ghi-nhan-tien-bo",
      title: "Ghi nhận tiến bộ mỗi tuần",
      summary: "Cân, vòng eo hoặc mức tạ - chọn 1-2 chỉ số.",
      topicId: topicFitness.id,
      content: "<p>Ghi lại sau mỗi tuần giúp duy trì động lực và điều chỉnh chương trình kịp thời.</p>",
    },
    {
      slug: "thuc-don-1-ngay-cho-nguoi-moi-tap",
      title: "Thực đơn 1 ngày cho người mới tập",
      summary: "Gợi ý 3 bữa chính + 1 bữa phụ, dễ chuẩn bị, đủ protein.",
      topicId: topicFitness.id,
      content:
        "<p>Bữa sáng: yến mạch + trứng. Bữa trưa: cơm gạo lứt + ức gà + rau. Bữa tối: cá hồi + khoai + salad. Bữa phụ: sữa chua không đường.</p><p>Điều chỉnh khẩu phần theo mục tiêu giảm mỡ hoặc tăng cơ.</p>",
    },
    {
      slug: "an-truoc-buoi-tap-bao-lau",
      title: "Nên ăn trước buổi tập bao lâu?",
      summary: "Mốc 60-90 phút giúp tối ưu năng lượng và giảm khó chịu dạ dày.",
      topicId: topicFitness.id,
      content:
        "<p>Nếu bữa chính: ăn trước 2-3 giờ. Nếu bữa nhẹ: ăn trước 45-90 phút với carb dễ tiêu + một ít protein.</p><p>Tránh đồ nhiều dầu mỡ ngay trước giờ tập.</p>",
    },
    {
      slug: "ky-thuat-squat-co-ban",
      title: "Kỹ thuật squat cơ bản cho người mới",
      summary: "Giữ cột sống trung lập, đầu gối theo hướng mũi chân, kiểm soát nhịp thở.",
      topicId: topicTapLuyen.id,
      content:
        "<p>Bắt đầu với bodyweight squat, sau đó thêm tạ nhẹ. Tập trung vào biên độ ổn định trước khi tăng tải.</p><ul><li>Hít vào khi xuống</li><li>Thở ra khi đứng lên</li><li>Giữ core chắc</li></ul>",
    },
    {
      slug: "lich-tap-3-buoi-moi-tuan",
      title: "Lịch tập 3 buổi/tuần dễ duy trì",
      summary: "Mô hình toàn thân xen kẽ ngày nghỉ, phù hợp người đi làm.",
      topicId: topicTapLuyen.id,
      content:
        "<p>Thứ 2: toàn thân A. Thứ 4: toàn thân B. Thứ 6: toàn thân C.</p><p>Mỗi buổi 45-60 phút, ưu tiên bài compound trước, bài phụ sau.</p>",
    },
    {
      slug: "tap-cardio-ket-hop-ta",
      title: "Kết hợp cardio và tập tạ như thế nào?",
      summary: "Sắp xếp thứ tự theo mục tiêu chính để tránh giảm hiệu suất.",
      topicId: topicTapLuyen.id,
      content:
        "<p>Nếu mục tiêu tăng cơ/sức mạnh: tập tạ trước, cardio sau. Nếu mục tiêu chạy bền: cardio ưu tiên buổi riêng.</p><p>Tổng cardio 90-150 phút/tuần tùy thể trạng.</p>",
    },
    {
      slug: "nghi-ngoi-de-co-phuc-hoi",
      title: "Nghỉ ngơi để cơ phục hồi tốt hơn",
      summary: "Giấc ngủ 7-8 giờ và ngày nghỉ chủ động giúp tiến bộ nhanh hơn.",
      topicId: topicPhucHoi.id,
      content:
        "<p>Phục hồi không chỉ là nghỉ hoàn toàn. Đi bộ nhẹ, giãn cơ và uống đủ nước cũng rất quan trọng.</p><p>Thiếu ngủ kéo dài sẽ làm giảm hiệu suất tập và tăng nguy cơ chấn thương.</p>",
    },
    {
      slug: "dau-co-sau-tap-khi-nao-binh-thuong",
      title: "Đau cơ sau tập: khi nào là bình thường?",
      summary: "DOMS nhẹ là bình thường, đau nhói kéo dài cần giảm tải và theo dõi.",
      topicId: topicPhucHoi.id,
      content:
        "<p>Đau cơ xuất hiện sau 12-24 giờ thường do vi tổn thương cơ có kiểm soát. Nếu đau khớp, sưng nóng đỏ hoặc đau tăng dần, nên nghỉ và tham khảo chuyên gia.</p>",
    },
    {
      slug: "gian-co-sau-buoi-tap-5-phut",
      title: "Giãn cơ 5 phút sau buổi tập",
      summary: "Routine ngắn giúp thư giãn cơ và hạ nhịp tim sau vận động.",
      topicId: topicPhucHoi.id,
      content:
        "<p>Mỗi nhóm cơ giữ 20-30 giây: đùi trước, đùi sau, bắp chân, ngực, vai.</p><p>Không ép biên độ quá mạnh khi cơ đang mỏi.</p>",
    },
    {
      slug: "cach-duy-tri-thoi-quen-di-tap",
      title: "Cách duy trì thói quen đi tập 12 tuần",
      summary: "Đặt mục tiêu nhỏ, lịch cố định, theo dõi tiến độ hàng tuần.",
      topicId: topicThoiQuen.id,
      content:
        "<p>Chọn khung giờ cố định 3 buổi/tuần. Chuẩn bị đồ tập từ tối hôm trước và dùng checklist sau buổi tập để tạo chuỗi thói quen.</p>",
    },
    {
      slug: "motivation-giam-mo-khong-bo-cuoc",
      title: "Giảm mỡ mà không bỏ cuộc giữa chừng",
      summary: "Ưu tiên tiến bộ nhỏ nhưng đều đặn thay vì ép quá nhanh.",
      topicId: topicThoiQuen.id,
      content:
        "<p>Đo vòng eo mỗi 2 tuần, chụp ảnh tiến độ mỗi tháng và giữ mức vận động hàng ngày ổn định.</p><p>Không cần hoàn hảo mỗi ngày, chỉ cần nhất quán theo tuần.</p>",
    },
    {
      slug: "su-dung-may-chay-an-toan",
      title: "Sử dụng máy chạy an toàn cho người mới",
      summary: "Khởi động tốc độ thấp, tăng dần và luôn kiểm soát tư thế.",
      topicId: topicThietBi.id,
      content:
        "<p>Bắt đầu 5 phút đi bộ nhanh, sau đó tăng tốc từ từ. Không nhìn xuống chân liên tục, giữ thân người thẳng và bước tự nhiên.</p>",
    },
    {
      slug: "ve-sinh-thiet-bi-sau-khi-tap",
      title: "Vệ sinh thiết bị sau khi tập: quy tắc bắt buộc",
      summary: "Giúp không gian tập sạch sẽ, an toàn và chuyên nghiệp cho mọi hội viên.",
      topicId: topicThietBi.id,
      content:
        "<p>Lau tay nắm máy, ghế và đệm sau khi sử dụng bằng khăn/khử khuẩn có sẵn tại phòng tập.</p><p>Đặt tạ về đúng vị trí để tránh rủi ro cho người tập sau.</p>",
    },
    {
      slug: "huong-dan-chon-giay-tap-gym",
      title: "Hướng dẫn chọn giày tập gym phù hợp",
      summary: "Mỗi mục tiêu tập cần kiểu đế và độ ổn định khác nhau.",
      topicId: topicThietBi.id,
      content:
        "<p>Tập tạ: ưu tiên giày đế phẳng, ổn định. Cardio/chạy bộ: giày có đệm và độ nảy tốt.</p><p>Thử giày vào cuối ngày để chọn đúng size khi chân nở nhẹ.</p>",
    },
  ];

  for (const a of articleSeeds) {
    const exists = await prisma.article.findFirst({ where: { slug: a.slug } });
    if (exists) continue;
    await prisma.article.create({
      data: {
        title: a.title,
        slug: a.slug,
        summary: a.summary,
        content: a.content,
        coverImageUrl: IMG_1X1_PNG,
        status: "PUBLISHED",
        authorId: adminUser.id,
        topicId: a.topicId,
      },
    });
  }

  // --- Tin ưu đãi gói (public) ---
  const ann = await prisma.packageAnnouncement.findFirst({
    where: { title: "Ưu đãi gói 3 tháng — tháng 4" },
  });
  if (!ann) {
    await prisma.packageAnnouncement.create({
      data: {
        title: "Ưu đãi gói 3 tháng — tháng 4",
        slug: "uu-dai-goi-3-thang-thang-4",
        summary: "Giảm thêm khi nhập mã NEU10 hoặc NEU200K.",
        body: "<p>Áp dụng tại quầy và trên web. Liên hệ lễ tân để được tư vấn gói phù hợp.</p>",
        eventDate: new Date(2026, 3, 15),
        packageId: packages[2]?.id ?? null,
        ctaLabel: "Xem gói tập",
        status: "PUBLISHED",
        publishedAt: new Date(2026, 3, 1),
      },
    });
  }

  // --- Thanh toán VNPAY mẫu (đã hoàn thành) ---
  const invVnp = await prisma.invoice.findFirst({ where: { invoiceNumber: "INV-NEU-VNPAY-SEED" } });
  if (!invVnp && members[4] && packages[0]) {
    const subV = await prisma.memberSubscription.create({
      data: {
        memberId: members[4].id,
        packageId: packages[0].id,
        startDate: new Date(2026, 3, 10),
        endDate: new Date(2026, 3, 11),
        status: "ACTIVE",
        remainingPtSessions: 0,
      },
    });
    const inv = await prisma.invoice.create({
      data: {
        invoiceNumber: "INV-NEU-VNPAY-SEED",
        memberId: members[4].id,
        subscriptionId: subV.id,
        subtotal: packages[0].price,
        discountAmount: 0,
        taxAmount: 0,
        totalAmount: packages[0].price,
        status: "PAID",
        dueDate: new Date(2026, 3, 10),
      },
    });
    await prisma.payment.create({
      data: {
        invoiceId: inv.id,
        amount: inv.totalAmount,
        method: "VNPAY",
        status: "COMPLETED",
        transactionRef: "VNPAY-SEED-DEMO-001",
        paidAt: new Date(2026, 3, 10, 14, 30),
        gatewayPayload: { demo: true, note: "Seed — thanh toán VNPAY giả lập" },
      },
    });
  }

  console.log(
    "Seed: users (email verified), members, trainers, packages, discounts, subscriptions, invoices, payments, check-ins, PT, lớp nhóm, chủ đề/bài viết (base64), tin gói, demo VNPAY."
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
