import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { GrupService } from '../grup/grup.service'
import { PesanGateway } from '../pesan/pesan.gateway'
import { BerkasService } from '../berkas/berkas.service'

/**
 * Penghapusan akun permanen — dipakai oleh pengguna sendiri (DELETE /akun/saya) dan oleh admin utama (DELETE /admin/anggota/:id).
 * Yang dihapus: akun, perangkat & kunci publik, foto profil, kabar & komentar, antrean pesan, keanggotaan grup,
 * izin obrolan, blokir, riwayat obrolan, permintaan OTP, dan lampiran terenkripsi yang diunggahnya.
 * Catatan: bila nomornya masih terdaftar sebagai pelayan di superapp, sinkronisasi harian akan mencatatnya lagi
 * sebagai DIUNDANG (nama & nomor dari superapp saja) — ia tidak aktif sampai masuk ulang lewat kode WhatsApp.
 */
@Injectable()
export class AkunService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grup: GrupService,
    private readonly relay: PesanGateway,
    private readonly berkas: BerkasService,
  ) {}

  async hapus(id: string) {
    const a = await this.prisma.anggota.findUnique({ where: { id }, select: { id: true, nomorHp: true, peran: true } })
    if (!a) throw new NotFoundException('Akun tidak ditemukan')
    if (a.peran === 'ADMIN_UTAMA') throw new ForbiddenException('Akun admin utama tidak bisa dihapus dari aplikasi. Hubungi developer@hkbp.or.id')

    // Putus sesi lebih dulu agar tidak ada pesan/token baru selama penghapusan.
    await this.prisma.perangkat.updateMany({ where: { anggotaId: id }, data: { versiToken: { increment: 1 }, pushToken: null } })
    this.relay.putuskan(id)
    await this.grup.keluarkanDariSemuaGrup(id)

    const lampiran = await this.prisma.berkas.findMany({ where: { pengunggah: id }, select: { id: true } })
    for (const b of lampiran) await this.berkas.hapus(b.id)

    await this.prisma.$transaction([
      this.prisma.berkas.deleteMany({ where: { pengunggah: id } }),
      this.prisma.pesanAntrean.deleteMany({ where: { penerimaId: id } }), // pesan yang ia kirim tetap diantar ke penerimanya
      this.prisma.izinObrolan.deleteMany({ where: { OR: [{ aId: id }, { bId: id }] } }),
      this.prisma.riwayatObrolan.deleteMany({ where: { OR: [{ aId: id }, { bId: id }] } }),
      this.prisma.blokir.deleteMany({ where: { OR: [{ pemblokirId: id }, { diblokirId: id }] } }),
      this.prisma.otpPermintaan.deleteMany({ where: { nomorHp: a.nomorHp } }),
      // Kaskade: perangkat (+ prekey), kabar harian (+ komentar), komentar, keanggotaan grup.
      this.prisma.anggota.delete({ where: { id } }),
    ])
  }
}
