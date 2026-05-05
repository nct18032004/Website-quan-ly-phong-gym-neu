/** Khớp backend CheckInSource */
export const CHECK_IN_SOURCE_LABELS: Record<string, string> = {
  STAFF_MANUAL: "Quầy lễ tân",
  MEMBER_GYM_VISIT: "HV xác nhận đến tập",
  PT_TRAINER_APPROVED: "PT (HLV duyệt)",
};

export function checkInSourceLabel(source: string) {
  return CHECK_IN_SOURCE_LABELS[source] ?? source;
}
