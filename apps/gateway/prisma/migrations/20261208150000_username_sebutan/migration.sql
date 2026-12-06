-- Username untuk sebutan (@nama) di percakapan grup. Nilai bawaan diisi server (nama dengan spasi → titik).
ALTER TABLE "Anggota" ADD COLUMN "username" TEXT;
CREATE UNIQUE INDEX "Anggota_username_key" ON "Anggota"("username");

-- Alias jabatan yang dipesan: tidak bisa dipakai sebagai username, tertuju ke pemegang jabatan saat ini.
CREATE TABLE "AliasSebutan" (
    "alias" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "jabatan" TEXT,
    "pelayanId" TEXT,
    "diubahPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AliasSebutan_pkey" PRIMARY KEY ("alias")
);

INSERT INTO "AliasSebutan" ("alias", "label", "jabatan", "pelayanId") VALUES
  ('ephorus', 'Ephorus', 'Ephorus', NULL),
  ('opung', 'Ephorus', 'Ephorus', NULL),
  ('sekjen', 'Sekretaris Jenderal', 'Sekretaris Jenderal', NULL),
  ('kadepmarturia', 'Kepala Departemen Marturia', 'Kepala Departemen Marturia', NULL),
  ('kadepdiakonia', 'Kepala Departemen Diakonia', 'Kepala Departemen Diakonia', NULL),
  ('kadepkoinonia', 'Kepala Departemen Koinonia', 'Kepala Departemen Koinonia', NULL),
  -- Ketua Rapat Pendeta bukan jabatan di superapp: ditetapkan per pelayan (saat ini Pdt. Hulman Sinaga)
  ('krp', 'Ketua Rapat Pendeta', NULL, 'cmnj61qy3011610tdsg7xomqr')
ON CONFLICT ("alias") DO NOTHING;
