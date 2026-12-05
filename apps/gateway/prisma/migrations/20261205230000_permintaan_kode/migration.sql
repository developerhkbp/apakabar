-- Permintaan kode masuk lewat admin untuk pengguna tanpa WhatsApp.
CREATE TABLE "PermintaanKode" (
    "id" TEXT NOT NULL,
    "anggotaId" TEXT NOT NULL,
    "ip" TEXT,
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diterbitkanPada" TIMESTAMP(3),
    "diterbitkanOleh" TEXT,

    CONSTRAINT "PermintaanKode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PermintaanKode_diterbitkanPada_dibuatPada_idx" ON "PermintaanKode"("diterbitkanPada", "dibuatPada");
CREATE INDEX "PermintaanKode_anggotaId_dibuatPada_idx" ON "PermintaanKode"("anggotaId", "dibuatPada");

ALTER TABLE "PermintaanKode" ADD CONSTRAINT "PermintaanKode_anggotaId_fkey" FOREIGN KEY ("anggotaId") REFERENCES "Anggota"("id") ON DELETE CASCADE ON UPDATE CASCADE;
