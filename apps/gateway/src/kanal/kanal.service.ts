import { randomUUID } from 'crypto'
import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { Pengguna } from '../auth/jwt-auth.guard'
import { PesanGateway } from '../pesan/pesan.gateway'

type KanalBaris = {
  id: string
  kode: string
  nama: string
  fotoV: number
  deskripsi: string | null
  aktif: boolean
  pimpinanTambahan: string[]
  petugasTambahan: string[]
  dikecualikan: string[]
}

/** Sama dengan aturan pimpinan biro di superapp (integrasi-apakabar). */
const JABATAN_PIMPINAN = /^((wakil )?kepala biro|ketua\b|direktur\b|bendahara umum$|sekretaris jenderal$)/i

const PILIH_KANAL = { id: true, kode: true, nama: true, deskripsi: true, aktif: true, pimpinanTambahan: true, petugasTambahan: true, dikecualikan: true, fotoV: true } as const

/**
 * Kanal resmi biro. Setiap orang yang menghubungi kanal mendapat satu percakapan pribadi (grup terenkripsi ujung ke ujung)
 * berisi dirinya dan seluruh petugas kanal; pemohon lain tidak dapat melihatnya.
 *  - pimpinan = anggota aktif yang memimpin biro (data superapp) + pimpinanTambahan (ditetapkan admin utama)
 *  - petugas  = anggota aktif yang bertugas di biro + petugasTambahan − dikecualikan; pimpinan selalu petugas
 *  - kanal tanpa pimpinan belum dapat dipakai.
 */
@Injectable()
export class KanalService {
  private readonly log = new Logger('Kanal')

  constructor(private readonly prisma: PrismaService, private readonly relay: PesanGateway) {}

  private async ambil(id: string): Promise<KanalBaris> {
    const k = await this.prisma.kanal.findUnique({ where: { id }, select: PILIH_KANAL })
    if (!k) throw new NotFoundException('Kanal tidak ditemukan')
    return k
  }

  /** Pimpinan dan petugas kanal yang berlaku saat ini (hanya anggota berstatus AKTIF). */
  private async hitung(k: KanalBaris) {
    const pimpinan = await this.prisma.anggota.findMany({
      where: { status: 'AKTIF', OR: [{ pimpinanBiro: { has: k.kode } }, { id: { in: k.pimpinanTambahan } }] },
      select: { id: true },
    })
    const idPimpinan = new Set(pimpinan.map((a) => a.id))
    const kandidat = await this.prisma.anggota.findMany({
      where: { status: 'AKTIF', OR: [{ biro: { has: k.kode } }, { id: { in: k.petugasTambahan } }] },
      select: { id: true },
    })
    const kecuali = new Set(k.dikecualikan)
    const petugas = new Set([...idPimpinan, ...kandidat.map((a) => a.id).filter((id) => !kecuali.has(id))])
    return { pimpinan: idPimpinan, petugas, tersedia: k.aktif && idPimpinan.size > 0 }
  }

  /** Peran seseorang di sebuah kanal (dipakai modul pengumuman). */
  async peranDi(kanalId: string, p: Pengguna) {
    const k = await this.ambil(kanalId)
    const h = await this.hitung(k)
    return { kanal: k, tersedia: h.tersedia, petugas: h.petugas.has(p.id) || p.peran === 'ADMIN_UTAMA', pimpinan: h.pimpinan.has(p.id) || p.peran === 'ADMIN_UTAMA' }
  }

  private bolehKelola(p: Pengguna, pimpinan: Set<string>) {
    return p.peran === 'ADMIN_UTAMA' || pimpinan.has(p.id)
  }

  async daftar(p: Pengguna) {
    const semua = await this.prisma.kanal.findMany({ select: PILIH_KANAL, orderBy: { urutan: 'asc' } })
    const milikSaya = await this.prisma.grup.findMany({ where: { pemohonId: p.id, kanalId: { not: null } }, select: { id: true, kanalId: true } })
    const percakapan = new Map(milikSaya.map((g) => [g.kanalId!, g.id]))
    const hasil = []
    for (const k of semua) {
      const h = await this.hitung(k)
      hasil.push({
        id: k.id,
        kode: k.kode,
        nama: k.nama,
        deskripsi: k.deskripsi,
        fotoV: k.fotoV,
        tersedia: h.tersedia,
        jumlahPetugas: h.petugas.size,
        sayaPetugas: h.petugas.has(p.id),
        sayaPimpinan: h.pimpinan.has(p.id),
        percakapanSaya: percakapan.get(k.id) ?? null,
      })
    }
    return hasil
  }

  /** Detail kanal. Petugas, pimpinan, dan admin utama juga mendapat daftar orang yang dapat bertugas di kanal ini. */
  async detail(id: string, p: Pengguna) {
    const k = await this.ambil(id)
    const h = await this.hitung(k)
    const dasar = {
      id: k.id, kode: k.kode, nama: k.nama, deskripsi: k.deskripsi, fotoV: k.fotoV, tersedia: h.tersedia,
      sayaPetugas: h.petugas.has(p.id), sayaPimpinan: h.pimpinan.has(p.id), bolehKelola: this.bolehKelola(p, h.pimpinan),
      jumlahPetugas: h.petugas.size,
    }
    if (!dasar.sayaPetugas && !dasar.bolehKelola) return { ...dasar, petugas: null }
    const orang = await this.prisma.anggota.findMany({
      where: {
        status: 'AKTIF',
        OR: [{ biro: { has: k.kode } }, { pimpinanBiro: { has: k.kode } }, { id: { in: [...k.petugasTambahan, ...k.pimpinanTambahan] } }],
      },
      select: { id: true, nama: true, fotoV: true, biro: true, jenisSumber: true, jabatan: true },
    })
    const kecuali = new Set(k.dikecualikan)
    return {
      ...dasar,
      petugas: orang
        .map((o) => ({
          id: o.id,
          nama: o.nama,
          fotoV: o.fotoV,
          // PELAYAN | CALON | PEGAWAI, agar petugas kanal jelas siapa
          jenis: o.jenisSumber,
          // jabatan pimpinan yang tercatat di superapp (mis. Kepala Biro, Wakil Kepala Biro), bila ada
          jabatanPimpinan: h.pimpinan.has(o.id) ? (o.jabatan.find((j) => JABATAN_PIMPINAN.test(j)) ?? null) : null,
          pimpinan: h.pimpinan.has(o.id),
          dariBiro: o.biro.includes(k.kode),
          bertugas: h.petugas.has(o.id),
          dikecualikan: kecuali.has(o.id),
        }))
        .sort((a, b) => Number(b.pimpinan) - Number(a.pimpinan) || a.nama.localeCompare(b.nama)),
    }
  }

  /** Logo kanal (JPEG yang sudah diperkecil di perangkat); null = kembali ke inisial. Hanya pimpinan biro / admin utama. */
  async ubahFoto(id: string, p: Pengguna, foto: Uint8Array<ArrayBuffer> | null) {
    const k = await this.ambil(id)
    const h = await this.hitung(k)
    if (!this.bolehKelola(p, h.pimpinan)) throw new ForbiddenException('Hanya pimpinan biro yang dapat mengganti logo kanal')
    const r = await this.prisma.kanal.update({ where: { id }, data: { foto, fotoV: { increment: 1 } }, select: { fotoV: true } })
    return { fotoV: r.fotoV }
  }

  /** Memulai (atau membuka kembali) percakapan pribadi dengan kanal. */
  async mulai(id: string, p: Pengguna) {
    const k = await this.ambil(id)
    const h = await this.hitung(k)
    if (!h.tersedia) throw new BadRequestException('Kanal ini belum dapat dihubungi')
    if (h.petugas.has(p.id)) throw new BadRequestException('Anda petugas kanal ini; buka daftar percakapan kanal')
    const ada = await this.prisma.grup.findUnique({ where: { kanalId_pemohonId: { kanalId: k.id, pemohonId: p.id } }, select: { id: true } })
    if (ada) {
      await this.selaraskanPercakapan(ada.id, p.id, h.petugas)
      return { grupId: ada.id }
    }
    const anggota = [p.id, ...h.petugas]
    const g = await this.prisma.grup.create({
      data: {
        nama: k.nama,
        dibuatOleh: p.id,
        kanalId: k.id,
        pemohonId: p.id,
        anggota: { create: anggota.map((anggotaId) => ({ anggotaId })) },
      },
      select: { id: true },
    })
    this.relay.beritahu(anggota, { t: 'grupBerubah', grupId: g.id })
    return { grupId: g.id }
  }

  /** Semua percakapan kanal tempat saya terlibat (sebagai pemohon atau petugas), untuk penamaan di aplikasi. */
  async saya(p: Pengguna) {
    const g = await this.prisma.grup.findMany({
      where: { kanalId: { not: null }, anggota: { some: { anggotaId: p.id } } },
      select: { id: true, idDistribusi: true, pemohonId: true, dibuatPada: true, kanal: { select: { id: true, nama: true, kode: true, pimpinanTambahan: true, fotoV: true } }, _count: { select: { anggota: true } } },
    })
    const sayaAnggota = await this.prisma.anggota.findUnique({ where: { id: p.id }, select: { pimpinanBiro: true } })
    // Hanya kepala biro (pimpinan kanal) yang melihat petugas mana yang membalas; petugas lain & pemohon melihat nama kanal.
    const pimpinanDi = (k: { kode: string; pimpinanTambahan: string[] }) => k.pimpinanTambahan.includes(p.id) || !!sayaAnggota?.pimpinanBiro.includes(k.kode)
    const pemohon = await this.prisma.anggota.findMany({
      where: { id: { in: g.map((x) => x.pemohonId!).filter(Boolean) } },
      select: { id: true, nama: true, fotoV: true },
    })
    const orang = new Map(pemohon.map((o) => [o.id, o]))
    return g.map((x) => ({
      grupId: x.id,
      idDistribusi: x.idDistribusi,
      kanalId: x.kanal!.id,
      kanalNama: x.kanal!.nama,
      kanalFotoV: x.kanal!.fotoV,
      sayaPemohon: x.pemohonId === p.id,
      sayaPimpinan: x.pemohonId !== p.id && pimpinanDi(x.kanal!),
      pemohon: orang.get(x.pemohonId!) ?? { id: x.pemohonId, nama: 'Anggota', fotoV: 0 },
      dibuatPada: x.dibuatPada,
      jumlah: x._count.anggota,
    }))
  }

  /** Daftar percakapan yang masuk ke kanal; hanya untuk petugas (dan admin utama). */
  async percakapan(id: string, p: Pengguna) {
    const k = await this.ambil(id)
    const h = await this.hitung(k)
    if (!h.petugas.has(p.id) && p.peran !== 'ADMIN_UTAMA') throw new ForbiddenException('Hanya petugas kanal yang dapat melihat percakapan')
    const g = await this.prisma.grup.findMany({
      where: { kanalId: k.id },
      select: { id: true, pemohonId: true, dibuatPada: true },
      orderBy: { dibuatPada: 'desc' },
    })
    const pemohon = await this.prisma.anggota.findMany({ where: { id: { in: g.map((x) => x.pemohonId!) } }, select: { id: true, nama: true, fotoV: true } })
    const orang = new Map(pemohon.map((o) => [o.id, o]))
    return g.map((x) => ({ grupId: x.id, pemohon: orang.get(x.pemohonId!) ?? { id: x.pemohonId, nama: 'Anggota', fotoV: 0 }, dibuatPada: x.dibuatPada }))
  }

  /** Pimpinan (atau admin utama) menetapkan siapa yang bertugas: mengecualikan atau menambahkan orang. */
  async aturPetugas(id: string, p: Pengguna, anggotaId: string, bertugas: boolean) {
    const k = await this.ambil(id)
    const h = await this.hitung(k)
    if (!this.bolehKelola(p, h.pimpinan)) throw new ForbiddenException('Hanya pimpinan biro yang dapat mengatur petugas kanal')
    const o = await this.prisma.anggota.findUnique({ where: { id: anggotaId }, select: { status: true, biro: true } })
    if (!o || o.status !== 'AKTIF') throw new BadRequestException('Anggota tidak ditemukan atau belum aktif')
    let dikecualikan = k.dikecualikan.filter((x) => x !== anggotaId)
    let tambahan = k.petugasTambahan.filter((x) => x !== anggotaId)
    if (bertugas) {
      if (!o.biro.includes(k.kode)) tambahan = [...tambahan, anggotaId]
    } else {
      if (h.pimpinan.has(anggotaId)) throw new BadRequestException('Pimpinan biro selalu bertugas di kanalnya')
      if (o.biro.includes(k.kode)) dikecualikan = [...dikecualikan, anggotaId]
    }
    await this.prisma.kanal.update({ where: { id: k.id }, data: { dikecualikan, petugasTambahan: tambahan } })
    await this.selaraskan(k.id)
    return this.detail(k.id, p)
  }

  /** Admin utama menetapkan pimpinan kanal bila data superapp belum ada. */
  async aturPimpinan(id: string, p: Pengguna, anggotaId: string, pimpinan: boolean) {
    if (p.peran !== 'ADMIN_UTAMA') throw new ForbiddenException('Hanya admin utama yang dapat menetapkan pimpinan kanal')
    const k = await this.ambil(id)
    const o = await this.prisma.anggota.findUnique({ where: { id: anggotaId }, select: { status: true } })
    if (!o || o.status !== 'AKTIF') throw new BadRequestException('Anggota tidak ditemukan atau belum aktif')
    const tambahan = k.pimpinanTambahan.filter((x) => x !== anggotaId)
    await this.prisma.kanal.update({ where: { id: k.id }, data: { pimpinanTambahan: pimpinan ? [...tambahan, anggotaId] : tambahan } })
    await this.selaraskan(k.id)
    return this.detail(k.id, p)
  }

  /** Menyamakan anggota setiap percakapan kanal dengan daftar petugas terbaru. */
  async selaraskan(kanalId: string) {
    const k = await this.ambil(kanalId)
    const h = await this.hitung(k)
    const g = await this.prisma.grup.findMany({ where: { kanalId }, select: { id: true, pemohonId: true } })
    let masuk = 0
    let keluar = 0
    for (const x of g) {
      const r = await this.selaraskanPercakapan(x.id, x.pemohonId!, h.petugas)
      masuk += r.masuk
      keluar += r.keluar
    }
    return { masuk, keluar }
  }

  async selaraskanSemua() {
    const semua = await this.prisma.kanal.findMany({ select: { id: true } })
    let masuk = 0
    let keluar = 0
    for (const k of semua) {
      const r = await this.selaraskan(k.id)
      masuk += r.masuk
      keluar += r.keluar
    }
    if (masuk || keluar) this.log.log(`Percakapan kanal diselaraskan: +${masuk} −${keluar}`)
    return { masuk, keluar }
  }

  private async selaraskanPercakapan(grupId: string, pemohonId: string, petugas: Set<string>) {
    const ingin = new Set([pemohonId, ...petugas])
    const kini = await this.prisma.anggotaGrup.findMany({ where: { grupId }, select: { anggotaId: true } })
    const ada = new Set(kini.map((x) => x.anggotaId))
    const tambah = [...ingin].filter((id) => !ada.has(id))
    const buang = [...ada].filter((id) => !ingin.has(id))
    if (!tambah.length && !buang.length) return { masuk: 0, keluar: 0 }
    if (tambah.length) await this.prisma.anggotaGrup.createMany({ data: tambah.map((anggotaId) => ({ grupId, anggotaId })), skipDuplicates: true })
    if (buang.length) {
      // yang keluar tidak boleh membaca pesan berikutnya: kunci distribusi diganti
      await this.prisma.$transaction([
        this.prisma.anggotaGrup.deleteMany({ where: { grupId, anggotaId: { in: buang } } }),
        this.prisma.grup.update({ where: { id: grupId }, data: { idDistribusi: randomUUID() } }),
      ])
    }
    this.relay.beritahu([...ingin, ...buang], { t: 'grupBerubah', grupId })
    return { masuk: tambah.length, keluar: buang.length }
  }
}
