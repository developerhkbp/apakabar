-- Kanal Sekretariat Jenderal: dipimpin Sekretaris Jenderal; staf Sekretariat Pusat (04.16) menjadi petugas (lewat sinkron superapp).
INSERT INTO "Kanal" ("id", "kode", "nama", "urutan", "diubahPada")
VALUES (gen_random_uuid()::text, '04.00', 'Sekretariat Jenderal', 0, CURRENT_TIMESTAMP)
ON CONFLICT ("kode") DO NOTHING;
