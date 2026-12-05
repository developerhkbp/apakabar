import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, StatusPengumuman } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { Pengguna } from '../auth/jwt-auth.guard'
import { KanalService } from '../kanal/kanal.service'
import { PushService } from '../push/push.service'
import { PesanGateway } from '../pesan/pesan.gateway'

/** Sasaran pengumuman: semua anggota, dan/atau grup otomatis (kunci), dan/atau orang tertentu. */
export type Sasaran = { semua?: boolean; kunci?: string[]; orang?: string[] }
/** Lampiran berkas memakai format lampiran pesan aplikasi (berkas terenkripsi di /berkas, kuncinya disimpan di sini). */
export type Lampiran =
  | { jenis: 'berkas'; id: string; k: string; iv: string; n: string; m: string; u: number; th?: string }
  | { jenis: 'tautan'; url: string; judul?: string }

export type IsiPengumuman = { kanalId: string; judul: string; isi: string; lampiran: Lampiran[]; sasaran: Sasaran }

const PILIH = {
  id: true, kanalId: true, pembuatId: true, status: true, judul: true, isi: true, lampiran: true, sasaran: true, catatan: true,
  dirilisOleh: true, dirilisPada: true, dibuatPada: true, diubahPada: true, kanal: { select: { nama: true } },
} as const

const BISA_DISUNTING: StatusPengumuman[] = ['DRAFT', 'USULAN', 'DITOLAK']

/**
 * Pengumuman resmi biro.
 *  - petugas kanal membuat draft lalu mengajukannya (USULAN),
 *  - pimpinan biro menyunting, menolak (dengan catatan), atau merilis,
 *  - saat dirilis, penerima dihitung dari sasaran dan diberi notifikasi.
 */
@Injectable()
export class PengumumanService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kanal: KanalService,
    private readonly push: PushService,
    private readonly relay: PesanGateway,
  ) {}

  private bersihkanSasaran(s: Sasaran): Sasaran {
    const kunci = [...new Set((s.kunci ?? []).filter((x) => typeof x === 'string' && x.length <= 120))].slice(0, 500)
    const orang = [...new Set((s.orang ?? []).filter((x) => typeof x === 'string' && x.length <= 60))].slice(0, 5000)
    return { semua: !!s.semua, kunci, orang }
  }

  private bersihkanLampiran(l: Lampiran[]): Lampiran[] {
    if (!Array.isArray(l) || l.length > 20) throw new BadRequestException('Lampiran maksimal 20')
    return l.map((x) => {
      if (x?.jenis === 'tautan') {
        if (typeof x.url !== 'string' || !/^https?:\/\//i.test(x.url) || x.url.length > 2000) throw new BadRequestException('Tautan harus diawali http:// atau https://')
        return { jenis: 'tautan', url: x.url, judul: typeof x.judul === 'string' ? x.judul.slice(0, 200) : undefined }
      }
      if (x?.jenis === 'berkas') {
        if (typeof x.id !== 'string' || typeof x.k !== 'string' || typeof x.iv !== 'string') throw new BadRequestException('Lampiran berkas tidak lengkap')
        return {
          jenis: 'berkas', id: x.id.slice(0, 100), k: x.k.slice(0, 200), iv: x.iv.slice(0, 100),
          n: typeof x.n === 'string' ? x.n.slice(0, 200) : 'berkas', m: typeof x.m === 'string' ? x.m.slice(0, 100) : 'application/octet-stream',
          u: typeof x.u === 'number' ? x.u : 0,
          ...(typeof x.th === 'string' && x.th.length <= 60000 ? { th: x.th } : {}),
        }
      }
      throw new BadRequestException('Jenis lampiran tidak dikenal')
    })
  }

  /** Syarat Prisma untuk anggota yang termasuk sasaran. */
  private syaratPenerima(s: Sasaran): Prisma.AnggotaWhereInput | null {
    if (s.semua) return { status: 'AKTIF' }
    const atau: Prisma.AnggotaWhereInput[] = []
    if (s.kunci?.length) atau.push({ grupOtomatis: { hasSome: s.kunci } })
    if (s.orang?.length) atau.push({ id: { in: s.orang } })
    return atau.length ? { status: 'AKTIF', OR: atau } : null
  }

  async hitungPenerima(s: Sasaran) {
    const w = this.syaratPenerima(this.bersihkanSasaran(s ?? {}))
    return { jumlah: w ? await this.prisma.anggota.count({ where: w }) : 0 }
  }

  /** Pilihan sasaran: seluruh grup otomatis yang ada (pelayan, distrik, tohonan, LPP, calon, pegawai, unit, ...). */
  async pilihanSasaran() {
    const g = await this.prisma.grup.findMany({
      where: { kunci: { not: null } },
      select: { kunci: true, nama: true, _count: { select: { anggota: true } } },
      orderBy: { nama: 'asc' },
    })
    return g.map((x) => ({ kunci: x.kunci!, nama: x.nama, jumlah: x._count.anggota, jenis: x.kunci!.split(':')[0] }))
  }

  private termasuk(s: Sasaran, saya: { id: string; grupOtomatis: string[] }) {
    if (s.semua) return true
    if (s.orang?.includes(saya.id)) return true
    return (s.kunci ?? []).some((k) => saya.grupOtomatis.includes(k))
  }

  private bentuk(x: Prisma.PengumumanGetPayload<{ select: typeof PILIH }>, nama: Map<string, string>, tambahan: Record<string, unknown> = {}) {
    return {
      id: x.id, kanalId: x.kanalId, kanalNama: x.kanal.nama, status: x.status, judul: x.judul, isi: x.isi,
      lampiran: x.lampiran as Lampiran[], sasaran: x.sasaran as Sasaran, catatan: x.catatan,
      pembuat: { id: x.pembuatId, nama: nama.get(x.pembuatId) ?? 'Anggota' },
      dirilisPada: x.dirilisPada, dibuatPada: x.dibuatPada, diubahPada: x.diubahPada,
      ...tambahan,
    }
  }

  private async namaOrang(ids: string[]) {
    const o = await this.prisma.anggota.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, nama: true } })
    return new Map(o.map((x) => [x.id, x.nama]))
  }

  /** Beranda pengumuman: yang sudah dirilis dan ditujukan kepada saya. */
  async beranda(p: Pengguna, sebelum?: string) {
    const saya = await this.prisma.anggota.findUnique({ where: { id: p.id }, select: { id: true, grupOtomatis: true } })
    if (!saya) return []
    const hasil: Prisma.PengumumanGetPayload<{ select: typeof PILIH }>[] = []
    let batas = sebelum ? new Date(sebelum) : undefined
    // disaring di sini karena sasaran tersimpan sebagai JSON; jumlah pengumuman kecil
    for (let putaran = 0; putaran < 5 && hasil.length < 30; putaran++) {
      const r = await this.prisma.pengumuman.findMany({
        where: { status: 'RILIS', ...(batas ? { dirilisPada: { lt: batas } } : {}) },
        select: PILIH,
        orderBy: { dirilisPada: 'desc' },
        take: 200,
      })
      for (const x of r) if (x.pembuatId === p.id || this.termasuk(x.sasaran as Sasaran, saya)) hasil.push(x)
      if (r.length < 200) break
      batas = r[r.length - 1].dirilisPada ?? undefined
    }
    const nama = await this.namaOrang(hasil.map((x) => x.pembuatId))
    return hasil.slice(0, 30).map((x) => this.bentuk(x, nama))
  }

  /** Kotak kerja: draft/usulan saya, dan usulan di kanal yang saya pimpin. */
  async kelola(p: Pengguna) {
    const kanal = await this.kanal.daftar(p)
    const dipimpin = kanal.filter((k) => k.sayaPimpinan || p.peran === 'ADMIN_UTAMA').map((k) => k.id)
    const r = await this.prisma.pengumuman.findMany({
      where: {
        OR: [
          { pembuatId: p.id },
          { kanalId: { in: dipimpin }, status: { in: ['USULAN', 'RILIS', 'DITOLAK'] } },
        ],
      },
      select: PILIH,
      orderBy: { diubahPada: 'desc' },
      take: 200,
    })
    const nama = await this.namaOrang(r.map((x) => x.pembuatId))
    const pimpin = new Set(dipimpin)
    return {
      kanal: kanal.filter((k) => k.sayaPetugas || k.sayaPimpinan || p.peran === 'ADMIN_UTAMA').map((k) => ({ id: k.id, nama: k.nama, sayaPimpinan: k.sayaPimpinan || p.peran === 'ADMIN_UTAMA' })),
      pengumuman: r.map((x) => this.bentuk(x, nama, { bolehRilis: pimpin.has(x.kanalId) })),
    }
  }

  private async ambil(id: string) {
    const x = await this.prisma.pengumuman.findUnique({ where: { id }, select: PILIH })
    if (!x) throw new NotFoundException('Pengumuman tidak ditemukan')
    return x
  }

  async detail(id: string, p: Pengguna) {
    const x = await this.ambil(id)
    const peran = await this.kanal.peranDi(x.kanalId, p)
    let boleh = x.pembuatId === p.id || peran.pimpinan
    if (!boleh && x.status === 'RILIS') {
      const saya = await this.prisma.anggota.findUnique({ where: { id: p.id }, select: { id: true, grupOtomatis: true } })
      boleh = !!saya && this.termasuk(x.sasaran as Sasaran, saya)
    }
    if (!boleh) throw new ForbiddenException('Pengumuman ini tidak ditujukan kepada Anda')
    const nama = await this.namaOrang([x.pembuatId])
    return this.bentuk(x, nama, {
      bolehSunting: BISA_DISUNTING.includes(x.status) && (peran.pimpinan || (x.pembuatId === p.id && x.status !== 'USULAN')),
      bolehRilis: peran.pimpinan && x.status !== 'RILIS',
    })
  }

  async buat(p: Pengguna, d: IsiPengumuman) {
    const peran = await this.kanal.peranDi(d.kanalId, p)
    if (!peran.petugas && !peran.pimpinan) throw new ForbiddenException('Hanya petugas biro yang dapat membuat pengumuman untuk kanal ini')
    const x = await this.prisma.pengumuman.create({
      data: {
        kanalId: d.kanalId, pembuatId: p.id, judul: d.judul.trim(), isi: d.isi ?? '',
        lampiran: this.bersihkanLampiran(d.lampiran ?? []) as Prisma.InputJsonValue,
        sasaran: this.bersihkanSasaran(d.sasaran ?? {}) as Prisma.InputJsonValue,
      },
      select: { id: true },
    })
    return this.detail(x.id, p)
  }

  async ubah(id: string, p: Pengguna, d: Omit<IsiPengumuman, 'kanalId'>) {
    const x = await this.ambil(id)
    const peran = await this.kanal.peranDi(x.kanalId, p)
    if (!BISA_DISUNTING.includes(x.status)) throw new BadRequestException('Pengumuman yang sudah dirilis tidak dapat diubah')
    // pembuat menyunting draft/ditolak; usulan yang sudah diajukan hanya disunting pimpinan
    if (!peran.pimpinan && !(x.pembuatId === p.id && x.status !== 'USULAN')) throw new ForbiddenException('Anda tidak dapat menyunting pengumuman ini')
    await this.prisma.pengumuman.update({
      where: { id },
      data: {
        judul: d.judul.trim(), isi: d.isi ?? '',
        lampiran: this.bersihkanLampiran(d.lampiran ?? []) as Prisma.InputJsonValue,
        sasaran: this.bersihkanSasaran(d.sasaran ?? {}) as Prisma.InputJsonValue,
        ...(x.status === 'DITOLAK' && x.pembuatId === p.id ? { status: 'DRAFT' as const } : {}),
      },
    })
    return this.detail(id, p)
  }

  async ajukan(id: string, p: Pengguna) {
    const x = await this.ambil(id)
    if (x.pembuatId !== p.id) throw new ForbiddenException('Hanya pembuat yang dapat mengajukan')
    if (x.status !== 'DRAFT' && x.status !== 'DITOLAK') throw new BadRequestException('Pengumuman ini tidak dalam status draft')
    await this.prisma.pengumuman.update({ where: { id }, data: { status: 'USULAN', catatan: null } })
    return this.detail(id, p)
  }

  async tarik(id: string, p: Pengguna) {
    const x = await this.ambil(id)
    if (x.pembuatId !== p.id || x.status !== 'USULAN') throw new BadRequestException('Hanya usulan Anda sendiri yang dapat ditarik kembali')
    await this.prisma.pengumuman.update({ where: { id }, data: { status: 'DRAFT' } })
    return this.detail(id, p)
  }

  async tolak(id: string, p: Pengguna, catatan: string) {
    const x = await this.ambil(id)
    const peran = await this.kanal.peranDi(x.kanalId, p)
    if (!peran.pimpinan) throw new ForbiddenException('Hanya pimpinan biro yang dapat menolak usulan')
    if (x.status !== 'USULAN') throw new BadRequestException('Hanya usulan yang dapat ditolak')
    await this.prisma.pengumuman.update({ where: { id }, data: { status: 'DITOLAK', catatan: catatan?.trim() || null } })
    return this.detail(id, p)
  }

  async rilis(id: string, p: Pengguna) {
    const x = await this.ambil(id)
    const peran = await this.kanal.peranDi(x.kanalId, p)
    if (!peran.pimpinan) throw new ForbiddenException('Hanya pimpinan biro yang dapat merilis pengumuman')
    if (x.status === 'RILIS') throw new BadRequestException('Pengumuman sudah dirilis')
    const w = this.syaratPenerima(x.sasaran as Sasaran)
    if (!w) throw new BadRequestException('Pilih sasaran pengumuman terlebih dahulu')
    if (!x.judul.trim()) throw new BadRequestException('Judul wajib diisi')
    await this.prisma.pengumuman.update({ where: { id }, data: { status: 'RILIS', dirilisOleh: p.id, dirilisPada: new Date(), catatan: null } })
    const penerima = (await this.prisma.anggota.findMany({ where: w, select: { id: true } })).map((a) => a.id)
    this.relay.beritahu(penerima, { t: 'pengumumanBaru', id })
    void this.push.umumkan(penerima.filter((a) => a !== p.id), x.judul, id).catch(() => undefined)
    return { ...(await this.detail(id, p)), jumlahPenerima: penerima.length }
  }

  async hapus(id: string, p: Pengguna) {
    const x = await this.ambil(id)
    const peran = await this.kanal.peranDi(x.kanalId, p)
    const bolehPembuat = x.pembuatId === p.id && x.status !== 'RILIS'
    if (!bolehPembuat && !peran.pimpinan) throw new ForbiddenException('Anda tidak dapat menghapus pengumuman ini')
    await this.prisma.pengumuman.delete({ where: { id } })
    return { ok: true }
  }
}
