-- Kanal resmi biro, percakapan kanal (grup terenkripsi per pemohon), dan pengumuman.
ALTER TABLE "Anggota" ADD COLUMN "biro" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Anggota" ADD COLUMN "pimpinanBiro" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Anggota" ADD COLUMN "jabatan" TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "Kanal" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "deskripsi" TEXT,
    "urutan" INTEGER NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "pimpinanTambahan" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "petugasTambahan" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dikecualikan" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubahPada" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Kanal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Kanal_kode_key" ON "Kanal"("kode");

ALTER TABLE "Grup" ADD COLUMN "kanalId" TEXT;
ALTER TABLE "Grup" ADD COLUMN "pemohonId" TEXT;
CREATE UNIQUE INDEX "Grup_kanalId_pemohonId_key" ON "Grup"("kanalId", "pemohonId");
ALTER TABLE "Grup" ADD CONSTRAINT "Grup_kanalId_fkey" FOREIGN KEY ("kanalId") REFERENCES "Kanal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "StatusPengumuman" AS ENUM ('DRAFT', 'USULAN', 'DITOLAK', 'RILIS');
CREATE TABLE "Pengumuman" (
    "id" TEXT NOT NULL,
    "kanalId" TEXT NOT NULL,
    "pembuatId" TEXT NOT NULL,
    "status" "StatusPengumuman" NOT NULL DEFAULT 'DRAFT',
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL DEFAULT '',
    "lampiran" JSONB NOT NULL DEFAULT '[]',
    "sasaran" JSONB NOT NULL DEFAULT '{}',
    "catatan" TEXT,
    "dirilisOleh" TEXT,
    "dirilisPada" TIMESTAMP(3),
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubahPada" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Pengumuman_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Pengumuman_status_dirilisPada_idx" ON "Pengumuman"("status", "dirilisPada");
CREATE INDEX "Pengumuman_kanalId_status_idx" ON "Pengumuman"("kanalId", "status");
CREATE INDEX "Pengumuman_pembuatId_idx" ON "Pengumuman"("pembuatId");
ALTER TABLE "Pengumuman" ADD CONSTRAINT "Pengumuman_kanalId_fkey" FOREIGN KEY ("kanalId") REFERENCES "Kanal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 18 kanal resmi yang disetujui (2026-12-05)
INSERT INTO "Kanal" ("id", "kode", "nama", "urutan", "diubahPada") VALUES
 (gen_random_uuid()::text, '04.01', 'Biro Keuangan', 1, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '04.02', 'Biro Jemaat', 2, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '04.03', 'Biro Personalia', 3, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '04.04', 'Biro Informasi', 4, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '04.05', 'Biro Hukum', 5, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '04.07', 'Unit Usaha Percetakan', 6, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '04.08', 'Biro Umum', 7, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '08.01', 'Balitbang HKBP', 8, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '05.02', 'Biro Kategorial Pemuda Remaja & Sekolah Minggu', 9, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '05.03', 'Biro Kategorial Parompuan', 10, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '05.04', 'Biro Ama dan Lansia', 11, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '05.05', 'Biro Oikumene', 12, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '05.06', 'Biro Pembinaan', 13, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '05.08', 'Biro Sekolah Minggu', 14, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '06.01', 'Biro Pekabaran Injil', 15, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '06.02', 'Biro Ibadah dan Musik', 16, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '07.01', 'Biro Diakoni Sosial', 17, CURRENT_TIMESTAMP),
 (gen_random_uuid()::text, '07.04', 'Biro Pengembangan Masyarakat', 18, CURRENT_TIMESTAMP);
