-- Kemampuan aplikasi per perangkat: fitur seperti mode senyap hanya boleh dipakai bila semua peserta mendukungnya.
ALTER TABLE "Perangkat" ADD COLUMN "fitur" TEXT[] DEFAULT ARRAY[]::TEXT[];
