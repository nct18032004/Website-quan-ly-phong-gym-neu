-- CreateTable
CREATE TABLE `class_check_in_requests` (
    `id` VARCHAR(191) NOT NULL,
    `enrollment_id` VARCHAR(191) NOT NULL,
    `member_id` VARCHAR(191) NOT NULL,
    `schedule_id` VARCHAR(191) NOT NULL,
    `trainer_id` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `member_note` VARCHAR(500) NULL,
    `trainer_note` VARCHAR(500) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `reviewed_by_trainer_id` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `class_check_in_requests_enrollment_id_key`(`enrollment_id`),
    INDEX `class_check_in_requests_trainer_id_status_idx`(`trainer_id`, `status`),
    INDEX `class_check_in_requests_schedule_id_idx`(`schedule_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `class_check_in_requests` ADD CONSTRAINT `class_check_in_requests_enrollment_id_fkey` FOREIGN KEY (`enrollment_id`) REFERENCES `class_enrollments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `class_check_in_requests` ADD CONSTRAINT `class_check_in_requests_member_id_fkey` FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `class_check_in_requests` ADD CONSTRAINT `class_check_in_requests_schedule_id_fkey` FOREIGN KEY (`schedule_id`) REFERENCES `class_schedules`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `class_check_in_requests` ADD CONSTRAINT `class_check_in_requests_trainer_id_fkey` FOREIGN KEY (`trainer_id`) REFERENCES `trainers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `class_check_in_requests` ADD CONSTRAINT `class_check_in_requests_reviewed_by_trainer_id_fkey` FOREIGN KEY (`reviewed_by_trainer_id`) REFERENCES `trainers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
