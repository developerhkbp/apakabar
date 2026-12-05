-- Jejak berkas: catatan setiap lampiran yang dikeluarkan dari aplikasi, untuk melacak kebocoran dokumen.
CREATE TYPE "JenisJejak" AS ENUM ('UNDUH', 'BAGIKAN');

CREATE TABLE "JejakBerkas" (
    "id" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "anggotaId" TEXT NOT NULL,
    "berkasId" TEXT NOT NULL,
    "namaBerkas" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "jenis" "JenisJejak" NOT NULL,
    "ditandai" BOOLEAN NOT NULL,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JejakBerkas_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "JejakBerkas_kode_key" ON "JejakBerkas"("kode");
CREATE INDEX "JejakBerkas_berkasId_idx" ON "JejakBerkas"("berkasId");
CREATE INDEX "JejakBerkas_anggotaId_dibuatPada_idx" ON "JejakBerkas"("anggotaId", "dibuatPada");
CREATE INDEX "JejakBerkas_dibuatPada_idx" ON "JejakBerkas"("dibuatPada");

ALTER TABLE "JejakBerkas" ADD CONSTRAINT "JejakBerkas_anggotaId_fkey" FOREIGN KEY ("anggotaId") REFERENCES "Anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;
