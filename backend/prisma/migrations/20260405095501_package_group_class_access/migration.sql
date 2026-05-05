-- CreateTable
CREATE TABLE `package_group_class_access` (
    `id` VARCHAR(191) NOT NULL,
    `package_id` VARCHAR(191) NOT NULL,
    `group_class_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `package_group_class_access_group_class_id_idx`(`group_class_id`),
    UNIQUE INDEX `package_group_class_access_package_id_group_class_id_key`(`package_id`, `group_class_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `package_group_class_access` ADD CONSTRAINT `package_group_class_access_package_id_fkey` FOREIGN KEY (`package_id`) REFERENCES `membership_packages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `package_group_class_access` ADD CONSTRAINT `package_group_class_access_group_class_id_fkey` FOREIGN KEY (`group_class_id`) REFERENCES `group_classes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
