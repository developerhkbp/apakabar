import { randomUUID } from 'crypto'
import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { PesanGateway } from '../pesan/pesan.gateway'

/** Nama grup otomatis yang tetap. Nama grup distrik datang dari superapp (kunci DISTRIK:<id>). */
const NAMA_TETAP: Record<string, string> = {
  PELAYAN: 'Pelayan HKBP',
  'TOHONAN:PENDETA': 'Pendeta',
  'TOHONAN:BIBELVROUW': 'Bibelvrouw',
  'TOHONAN:DIAKONES': 'Diakones',
  'TOHONAN:GURU_HURIA': 'Guru Huria',
  CALON: 'Calon Pelayan',
  'LPP:LPP_I': 'Calon Pelayan — LPP I',
  'LPP:LPP_II': 'Calon Pelayan — LPP II',
  'LPP:LPP_III': 'Calon Pelayan — LPP III',
  KANTOR_PUSAT: 'Kantor Pusat',
  PEGAWAI: 'Pegawai HKBP',
}

export type HasilRekonsiliasi = { grupBaru: number; masuk: number; keluar: number; grupDihapus?: number }

/**
 * Grup otomatis: keanggotaan dihitung dari `Anggota.grupOtomatis` (diisi sinkronisasi superapp), bukan diisi tangan.
 * Anggota yang jabatannya pindah otomatis keluar dari grup lama dan masuk grup baru.
 * Hanya anggota berstatus AKTIF yang dimasukkan ke grup (anggota lain masuk setelah disetujui).
 */
@Injectable()
export class GrupOtomatisService implements OnModuleInit {
  private readonly log = new Logger('GrupOtomatis')
  private berjalan: Promise<HasilRekonsiliasi> | null = null
  private ulang = false
  private hapusUnitKosong = false

  constructor(private readonly prisma: PrismaService, private readonly relay: PesanGateway) {}

  /** Saat layanan menyala: pastikan admin utama sudah ada di semua grup otomatis. */
  onModuleInit() {
    this.masukkanAdminUtama().catch((e) => this.log.warn(`Gagal memasukkan admin utama ke grup: ${(e as Error).message}`))
  }

  /** Admin utama otomatis menjadi anggota setiap grup otomatis (berkunci); grup buatan manual tidak disentuh. */
  async masukkanAdminUtama(): Promise<number> {
    const utama = (await this.prisma.anggota.findMany({ where: { peran: 'ADMIN_UTAMA', status: 'AKTIF' }, select: { id: true } })).map((a) => a.id)
    if (!utama.length) return 0
    const grup = await this.prisma.grup.findMany({ where: { kunci: { not: null } }, select: { id: true, anggota: { where: { anggotaId: { in: utama } }, select: { anggotaId: true } } } })
    let total = 0
    for (const g of grup) {
      const sudah = new Set(g.anggota.map((a) => a.anggotaId))
      const tambah = utama.filter((id) => !sudah.has(id))
      if (!tambah.length) continue
      await this.prisma.anggotaGrup.createMany({ data: tambah.map((anggotaId) => ({ grupId: g.id, anggotaId })), skipDuplicates: true })
      const semua = await this.prisma.anggotaGrup.findMany({ where: { grupId: g.id }, select: { anggotaId: true } })
      this.relay.beritahu(semua.map((x) => x.anggotaId), { t: 'grupBerubah', grupId: g.id })
      total += tambah.length
    }
    if (total) this.log.log(`Admin utama dimasukkan ke grup: ${total} keanggotaan baru`)
    return total
  }

  /**
   * Admin karena jabatan (Anggota.grupAdmin, mis. Praeses & Sekretaris Distrik di grup distriknya): dijadikan ADMIN_GRUP,
   * dan dicabut lagi saat jabatannya berakhir. Admin yang ditunjuk manual oleh pengguna tidak disentuh.
   */
  private async selaraskanAdmin(peta: Map<string, { id: string }>) {
    const pejabat = await this.prisma.anggota.findMany({ where: { status: 'AKTIF', NOT: { grupAdmin: { isEmpty: true } } }, select: { id: true, grupAdmin: true } })
    let naik = 0
    let turun = 0
    for (const [kunci, g] of peta) {
      const ingin = new Set(pejabat.filter((a) => a.grupAdmin.includes(kunci)).map((a) => a.id))
      const baris = await this.prisma.anggotaGrup.findMany({ where: { grupId: g.id }, select: { anggotaId: true, peran: true, adminOtomatis: true } })
      // admin manual yang kebetulan pejabat dibiarkan manual (tidak dicabut saat jabatannya berakhir)
      const jadikan = baris.filter((b) => ingin.has(b.anggotaId) && b.peran !== 'ADMIN_GRUP').map((b) => b.anggotaId)
      const cabut = baris.filter((b) => b.adminOtomatis && !ingin.has(b.anggotaId)).map((b) => b.anggotaId)
      if (!jadikan.length && !cabut.length) continue
      if (jadikan.length) await this.prisma.anggotaGrup.updateMany({ where: { grupId: g.id, anggotaId: { in: jadikan } }, data: { peran: 'ADMIN_GRUP', adminOtomatis: true } })
      if (cabut.length) await this.prisma.anggotaGrup.updateMany({ where: { grupId: g.id, anggotaId: { in: cabut } }, data: { peran: 'ANGGOTA', adminOtomatis: false } })
      naik += jadikan.length
      turun += cabut.length
      this.relay.beritahu(baris.map((b) => b.anggotaId), { t: 'grupBerubah', grupId: g.id })
    }
    if (naik || turun) this.log.log(`Admin grup karena jabatan: ${naik} dijadikan admin, ${turun} dicabut`)
  }

  /** Satu putaran pada satu waktu; permintaan yang datang saat berjalan memicu satu putaran lagi setelahnya. */
  rekonsiliasi(namaBaru: Map<string, string> = new Map(), hapusUnitKosong = false): Promise<HasilRekonsiliasi> {
    if (hapusUnitKosong) this.hapusUnitKosong = true
    if (this.berjalan) {
      this.ulang = true
      return this.berjalan
    }
    this.berjalan = (async () => {
      try {
        let hasil = await this.putaran(namaBaru)
        while (this.ulang) {
          this.ulang = false
          hasil = await this.putaran(namaBaru)
        }
        return hasil
      } finally {
        this.berjalan = null
      }
    })()
    return this.berjalan
  }

  private async putaran(namaBaru: Map<string, string>): Promise<HasilRekonsiliasi> {
    const hasil: HasilRekonsiliasi = { grupBaru: 0, masuk: 0, keluar: 0 }
    const dipakai = new Set<string>()
    const baris = await this.prisma.anggota.findMany({ where: { NOT: { grupOtomatis: { isEmpty: true } } }, select: { grupOtomatis: true } })
    for (const b of baris) for (const k of b.grupOtomatis) dipakai.add(k)

    let ada = await this.prisma.grup.findMany({ where: { kunci: { not: null } }, select: { id: true, kunci: true, nama: true } })
    if (this.hapusUnitKosong) {
      this.hapusUnitKosong = false
      // grup unit kerja yang tak lagi punya anggota dari sinkronisasi (mis. biro/badan/lembaga, kini lewat kanal) dihapus
      for (const g of ada.filter((x) => x.kunci!.startsWith('UNIT:') && !dipakai.has(x.kunci!))) {
        const a = await this.prisma.anggotaGrup.findMany({ where: { grupId: g.id }, select: { anggotaId: true } })
        await this.prisma.grup.delete({ where: { id: g.id } })
        this.relay.beritahu(a.map((x) => x.anggotaId), { t: 'grupBerubah', grupId: g.id })
        hasil.grupDihapus = (hasil.grupDihapus ?? 0) + 1
        this.log.log(`Grup unit dihapus: ${g.nama}`)
      }
      ada = ada.filter((x) => !(x.kunci!.startsWith('UNIT:') && !dipakai.has(x.kunci!)))
    }
    const peta = new Map(ada.map((g) => [g.kunci as string, g]))

    for (const kunci of dipakai) {
      const nama = NAMA_TETAP[kunci] ?? namaBaru.get(kunci)
      const g = peta.get(kunci)
      if (!g) {
        const baru = await this.prisma.grup.create({
          data: { kunci, nama: nama ?? kunci, dibuatOleh: 'sistem' },
          select: { id: true, kunci: true, nama: true },
        })
        peta.set(kunci, baru)
        hasil.grupBaru++
      } else if (nama && nama !== g.nama && (kunci.startsWith('DISTRIK:') || kunci.startsWith('UNIT:'))) {
        // nama distrik / unit kerja bisa berubah di superapp; grup mengikuti
        await this.prisma.grup.update({ where: { id: g.id }, data: { nama } })
      }
    }

    const adminUtama = new Set((await this.prisma.anggota.findMany({ where: { peran: 'ADMIN_UTAMA', status: 'AKTIF' }, select: { id: true } })).map((a) => a.id))
    for (const [kunci, g] of peta) {
      const diinginkan = new Set(
        (await this.prisma.anggota.findMany({ where: { status: 'AKTIF', grupOtomatis: { has: kunci } }, select: { id: true } })).map((a) => a.id),
      )
      for (const id of adminUtama) diinginkan.add(id) // admin utama selalu ikut
      const sekarang = new Set((await this.prisma.anggotaGrup.findMany({ where: { grupId: g.id }, select: { anggotaId: true } })).map((a) => a.anggotaId))
      const tambah = [...diinginkan].filter((id) => !sekarang.has(id))
      const keluar = [...sekarang].filter((id) => !diinginkan.has(id))
      if (!tambah.length && !keluar.length) continue
      if (tambah.length) await this.prisma.anggotaGrup.createMany({ data: tambah.map((anggotaId) => ({ grupId: g.id, anggotaId })), skipDuplicates: true })
      if (keluar.length) {
        // kunci grup diganti supaya yang keluar tidak bisa membaca pesan berikutnya
        await this.prisma.$transaction([
          this.prisma.anggotaGrup.deleteMany({ where: { grupId: g.id, anggotaId: { in: keluar } } }),
          this.prisma.grup.update({ where: { id: g.id }, data: { idDistribusi: randomUUID() } }),
        ])
      }
      hasil.masuk += tambah.length
      hasil.keluar += keluar.length
      const sisa = await this.prisma.anggotaGrup.findMany({ where: { grupId: g.id }, select: { anggotaId: true } })
      this.relay.beritahu([...sisa.map((x) => x.anggotaId), ...keluar], { t: 'grupBerubah', grupId: g.id })
    }
    await this.selaraskanAdmin(peta)
    await this.masukkanAdminUtama()
    if (hasil.grupBaru || hasil.masuk || hasil.keluar) this.log.log(`Grup otomatis: ${hasil.grupBaru} baru, ${hasil.masuk} masuk, ${hasil.keluar} keluar`)
    return hasil
  }
}
