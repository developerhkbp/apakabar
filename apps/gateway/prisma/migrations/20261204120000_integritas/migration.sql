-- Waktu & hasil pemeriksaan Play Integrity / App Attest terakhir yang lolos untuk perangkat ini.
ALTER TABLE "Perangkat" ADD COLUMN "integritasPada" TIMESTAMP(3);
ALTER TABLE "Perangkat" ADD COLUMN "integritasHasil" TEXT;
