-- Đổi nguồn check-in: bỏ CARD/QR; phân biệt quầy, HV tự xác nhận, PT duyệt.
ALTER TABLE `check_ins` MODIFY COLUMN `source` VARCHAR(32) NOT NULL;

UPDATE `check_ins` SET `source` = 'MEMBER_GYM_VISIT' WHERE `source` IN ('CARD', 'QR');
UPDATE `check_ins` SET `source` = 'STAFF_MANUAL' WHERE `source` = 'MANUAL';
UPDATE `check_ins` SET `source` = 'PT_TRAINER_APPROVED' WHERE `note` LIKE '%PT duyệt%' OR `note` LIKE '%booking%';

ALTER TABLE `check_ins` MODIFY COLUMN `source` ENUM('STAFF_MANUAL', 'MEMBER_GYM_VISIT', 'PT_TRAINER_APPROVED') NOT NULL;
