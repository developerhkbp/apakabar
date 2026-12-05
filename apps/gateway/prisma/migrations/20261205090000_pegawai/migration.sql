-- Anggota yang bersumber dari data Pegawai superapp (bukan pelayan).
ALTER TABLE "Anggota" ADD COLUMN "sumberPegawaiId" TEXT;
CREATE UNIQUE INDEX "Anggota_sumberPegawaiId_key" ON "Anggota"("sumberPegawaiId");
