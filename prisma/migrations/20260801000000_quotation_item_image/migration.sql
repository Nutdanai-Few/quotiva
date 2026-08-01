-- AlterTable: เพิ่มคอลัมน์รูปภาพต่อรายการในใบเสนอราคา
ALTER TABLE `quotation_item` ADD COLUMN `image_path` VARCHAR(191) NULL;
