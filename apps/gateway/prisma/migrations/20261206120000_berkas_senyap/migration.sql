-- Dokumen senyap: salinan terenkripsi di server dihapus setelah semua penerima mengunduhnya.
ALTER TABLE "Berkas" ADD COLUMN "senyap" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Berkas" ADD COLUMN "penerima" INTEGER;
ALTER TABLE "Berkas" ADD COLUMN "pengunduh" TEXT[] DEFAULT ARRAY[]::TEXT[];
