import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, StatusPengumuman } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { Pengguna } from '../auth/jwt-auth.guard'
import { KanalService } from '../kanal/kanal.service'
import { PushService } from '../push/push.service'
import { PesanGateway } from '../pesan/pesan.gateway'

/**
 * Sasaran pengumuman (digabung/union): semua anggota, grup otomatis (kunci, mis. PELAYAN, DISTRIK:x, TOHONAN:x, LPP:x),
 * jabatan (kunci berawalan "JABATAN:", mis. JABATAN:Praeses), dan orang tertentu.
 * `batas` (opsional) mempersempit hasilnya ke grup tertentu, mis. hanya Pendeta Resort di Distrik X.
 */
export type Sasaran = { semua?: boolean; kunci?: string[]; orang?: string[]; batas?: string[] }
const AWALAN_JABATAN = 'JABATAN:'
/** Lampiran berkas memakai format lampiran pesan aplikasi (berkas terenkripsi di /berkas, kuncinya disimpan di sini). */
export type Lampiran =
  | { jenis: 'berkas'; id: string; k: string; iv: string; n: string; m: string; u: number; th?: string }
  | { jenis: 'tautan'; url: string; judul?: string }

/** Kode kanal Sekretariat Jenderal: kanal bawaan admin utama. */
const KODE_SEKJEN = '04.00'

export type IsiPengumuman = { kanalId: string; judul: string; isi: string; lampiran: Lampiran[]; sasaran: Sasaran }

const PILIH = {
  id: true, kanalId: true, pembuatId: true, status: true, judul: true, isi: true, lampiran: true, sasaran: true, catatan: true,
  dirilisOleh: true, dirilisPada: true, dibuatPada: true, diubahPada: true, kanal: { select: { nama: true, fotoV: true } },
} as const

const BISA_DISUNTING: StatusPengumuman[] = ['DRAFT', 'USULAN', 'DITOLAK']
/** Awalan pembuat untuk boaboa yang diterbitkan sistem lain lewat integrasi. */
const SISTEM = 'sistem:'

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
    // batas (distrik) hanya mempersempit kelompok; bila penerimanya orang per orang saja, batas tidak berlaku
    const adaKelompok = !!s.semua || kunci.length > 0
    const batas = adaKelompok ? [...new Set((s.batas ?? []).filter((x) => typeof x === 'string' && x.length <= 120))].slice(0, 200) : []
    return { semua: !!s.semua, kunci, orang, batas }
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

  private pisah(kunci: string[] = []) {
    return {
      grup: kunci.filter((k) => !k.startsWith(AWALAN_JABATAN)),
      jabatan: kunci.filter((k) => k.startsWith(AWALAN_JABATAN)).map((k) => k.slice(AWALAN_JABATAN.length)),
    }
  }

  /** Syarat Prisma untuk satu butir sasaran (grup otomatis atau jabatan). */
  private syaratButir(k: string): Prisma.AnggotaWhereInput {
    return k.startsWith(AWALAN_JABATAN) ? { jabatan: { has: k.slice(AWALAN_JABATAN.length) } } : { grupOtomatis: { has: k } }
  }

  /** Syarat Prisma untuk anggota yang termasuk sasaran. */
  private syaratPenerima(s: Sasaran): Prisma.AnggotaWhereInput | null {
    const batas: Prisma.AnggotaWhereInput[] = s.batas?.length ? [{ OR: s.batas.map((k) => this.syaratButir(k)) }] : []
    const { grup, jabatan } = this.pisah(s.kunci)
    const kelompok: Prisma.AnggotaWhereInput[] = s.semua ? [{}] : [
      ...(grup.length ? [{ grupOtomatis: { hasSome: grup } }] : []),
      ...(jabatan.length ? [{ jabatan: { hasSome: jabatan } }] : []),
    ]
    const atau: Prisma.AnggotaWhereInput[] = []
    // batas hanya mempersempit kelompok; orang yang dipilih satu per satu selalu ikut
    if (kelompok.length) atau.push({ AND: [{ OR: kelompok }, ...batas] })
    if (s.orang?.length) atau.push({ id: { in: s.orang } })
    return atau.length ? { status: 'AKTIF', OR: atau } : null
  }

  async hitungPenerima(s: Sasaran) {
    const w = this.syaratPenerima(this.bersihkanSasaran(s ?? {}))
    return { jumlah: w ? await this.prisma.anggota.count({ where: w }) : 0 }
  }

  /**
   * Pratinjau penerima sebelum dirilis: jumlah total, rincian per butir sasaran, orang yang dipilih satu per satu,
   * dan daftar nama penerima (maks. 1000) untuk diperiksa.
   */
  async pratinjauPenerima(s0: Sasaran) {
    const s = this.bersihkanSasaran(s0 ?? {})
    const w = this.syaratPenerima(s)
    if (!w) return { jumlah: 0, rincian: [], batas: [], orang: [], penerima: [], terpotong: false }
    const label = await this.labelKunci([...(s.kunci ?? []), ...(s.batas ?? [])])
    const batasW: Prisma.AnggotaWhereInput[] = s.batas?.length ? [{ OR: s.batas.map((k) => this.syaratButir(k)) }] : []
    const rincian = s.semua
      ? [{ label: 'Semua anggota', jumlah: await this.prisma.anggota.count({ where: { status: 'AKTIF', AND: batasW } }) }]
      : await Promise.all((s.kunci ?? []).map(async (k) => ({
        label: label.get(k) ?? k, jumlah: await this.prisma.anggota.count({ where: { status: 'AKTIF', AND: [this.syaratButir(k), ...batasW] } }),
      })))
    const [jumlah, orang, penerima] = await Promise.all([
      this.prisma.anggota.count({ where: w }),
      s.orang?.length ? this.prisma.anggota.findMany({ where: { id: { in: s.orang } }, select: { id: true, nama: true, status: true }, orderBy: { nama: 'asc' } }) : [],
      this.prisma.anggota.findMany({ where: w, select: { id: true, nama: true }, orderBy: { nama: 'asc' }, take: 1000 }),
    ])
    return {
      jumlah,
      rincian,
      batas: (s.batas ?? []).map((k) => label.get(k) ?? k),
      orang: orang.map((o) => ({ id: o.id, nama: o.nama, aktif: o.status === 'AKTIF' })),
      penerima,
      terpotong: jumlah > penerima.length,
    }
  }

  private async labelKunci(kunci: string[]) {
    const g = await this.prisma.grup.findMany({ where: { kunci: { in: kunci.filter((k) => !k.startsWith(AWALAN_JABATAN)) } }, select: { kunci: true, nama: true } })
    const m = new Map(g.map((x) => [x.kunci!, x.nama]))
    for (const k of kunci) if (k.startsWith(AWALAN_JABATAN)) m.set(k, k.slice(AWALAN_JABATAN.length))
    return m
  }

  /** Pilihan sasaran: seluruh grup otomatis (pelayan, distrik, tohonan, LPP, calon, pegawai, unit, ...) dan seluruh jabatan. */
  async pilihanSasaran() {
    const [g, j] = await Promise.all([
      this.prisma.grup.findMany({
        where: { kunci: { not: null } },
        select: { kunci: true, nama: true, _count: { select: { anggota: true } } },
        orderBy: { nama: 'asc' },
      }),
      this.prisma.$queryRaw<{ j: string; n: bigint }[]>`SELECT unnest("jabatan") AS j, count(*) AS n FROM "Anggota" WHERE status = 'AKTIF' GROUP BY 1 ORDER BY 2 DESC, 1`,
    ])
    return [
      ...g.map((x) => ({ kunci: x.kunci!, nama: x.nama, jumlah: x._count.anggota, jenis: x.kunci!.split(':')[0] })),
      ...j.filter((x) => x.j).map((x) => ({ kunci: AWALAN_JABATAN + x.j, nama: x.j, jumlah: Number(x.n), jenis: 'JABATAN' })),
    ]
  }

  private termasuk(s: Sasaran, saya: { id: string; grupOtomatis: string[]; jabatan: string[] }) {
    const cocok = (k: string) => (k.startsWith(AWALAN_JABATAN) ? saya.jabatan.includes(k.slice(AWALAN_JABATAN.length)) : saya.grupOtomatis.includes(k))
    if (s.orang?.includes(saya.id)) return true
    if (s.batas?.length && !s.batas.some(cocok)) return false
    return !!s.semua || (s.kunci ?? []).some(cocok)
  }

  private bentuk(x: Prisma.PengumumanGetPayload<{ select: typeof PILIH }>, nama: Map<string, string>, tambahan: Record<string, unknown> = {}) {
    return {
      id: x.id, kanalId: x.kanalId, kanalNama: x.kanal.nama, kanalFotoV: x.kanal.fotoV, status: x.status, judul: x.judul, isi: x.isi,
      lampiran: x.lampiran as Lampiran[], sasaran: x.sasaran as Sasaran, catatan: x.catatan,
      // pembuat "sistem:<nama>" = diterbitkan lewat integrasi (mis. aplikasi Personalia)
      pembuat: { id: x.pembuatId, nama: nama.get(x.pembuatId) ?? (x.pembuatId.startsWith(SISTEM) ? x.pembuatId.slice(SISTEM.length) : 'Anggota') },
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
    const saya = await this.prisma.anggota.findUnique({ where: { id: p.id }, select: { id: true, grupOtomatis: true, jabatan: true } })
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
      kanal: this.kanalPenulis(kanal, p).map((k) => ({ id: k.id, nama: k.nama, sayaPimpinan: k.sayaPimpinan || p.peran === 'ADMIN_UTAMA' })),
      pengumuman: r.map((x) => this.bentuk(x, nama, { bolehRilis: pimpin.has(x.kanalId) })),
    }
  }

  /**
   * Kanal tempat pengguna dapat menulis boaboa: kanal yang ia layani (petugas/pimpinan). Admin utama menulis atas nama
   * Sekretariat Jenderal, jadi tidak perlu memilih biro (biro lain hanya bila ia memang bertugas di sana).
   */
  private kanalPenulis<T extends { kode: string; sayaPetugas: boolean; sayaPimpinan: boolean }>(kanal: T[], p: Pengguna) {
    const sendiri = kanal.filter((k) => k.sayaPetugas || k.sayaPimpinan)
    if (p.peran !== 'ADMIN_UTAMA') return sendiri
    const sekjen = kanal.find((k) => k.kode === KODE_SEKJEN)
    if (!sekjen) return sendiri.length ? sendiri : kanal
    return [sekjen, ...sendiri.filter((k) => k !== sekjen)]
  }

  private async ambil(id: string) {
    const x = await this.prisma.pengumuman.findUnique({ where: { id }, select: PILIH })
    if (!x) throw new NotFoundException('Boaboa tidak ditemukan')
    return x
  }

  async detail(id: string, p: Pengguna) {
    const x = await this.ambil(id)
    const peran = await this.kanal.peranDi(x.kanalId, p)
    let boleh = x.pembuatId === p.id || peran.pimpinan
    if (!boleh && x.status === 'RILIS') {
      const saya = await this.prisma.anggota.findUnique({ where: { id: p.id }, select: { id: true, grupOtomatis: true, jabatan: true } })
      boleh = !!saya && this.termasuk(x.sasaran as Sasaran, saya)
    }
    if (!boleh) throw new ForbiddenException('Boaboa ini tidak ditujukan kepada Anda')
    const nama = await this.namaOrang([x.pembuatId])
    return this.bentuk(x, nama, {
      bolehSunting: BISA_DISUNTING.includes(x.status) && (peran.pimpinan || (x.pembuatId === p.id && x.status !== 'USULAN')),
      bolehRilis: peran.pimpinan && x.status !== 'RILIS',
    })
  }

  async buat(p: Pengguna, d: IsiPengumuman) {
    const peran = await this.kanal.peranDi(d.kanalId, p)
    if (!peran.petugas && !peran.pimpinan) throw new ForbiddenException('Hanya petugas biro yang dapat membuat boaboa untuk kanal ini')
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
    if (!BISA_DISUNTING.includes(x.status)) throw new BadRequestException('Boaboa yang sudah dirilis tidak dapat diubah')
    // pembuat menyunting draft/ditolak; usulan yang sudah diajukan hanya disunting pimpinan
    if (!peran.pimpinan && !(x.pembuatId === p.id && x.status !== 'USULAN')) throw new ForbiddenException('Anda tidak dapat menyunting boaboa ini')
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
    if (x.status !== 'DRAFT' && x.status !== 'DITOLAK') throw new BadRequestException('Boaboa ini tidak dalam status draft')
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
    if (!peran.pimpinan) throw new ForbiddenException('Hanya pimpinan biro yang dapat merilis boaboa')
    if (x.status === 'RILIS') throw new BadRequestException('Boaboa sudah dirilis')
    const w = this.syaratPenerima(x.sasaran as Sasaran)
    if (!w) throw new BadRequestException('Pilih sasaran boaboa terlebih dahulu')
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
    if (!bolehPembuat && !peran.pimpinan) throw new ForbiddenException('Anda tidak dapat menghapus boaboa ini')
    await this.prisma.pengumuman.delete({ where: { id } })
    return { ok: true }
  }

  // ── Integrasi antar-sistem (aplikasi Personalia) ─────────────────────────

  /** Kanal aktif yang bisa dipakai sebagai pengirim boaboa. */
  kanalIntegrasi() {
    return this.prisma.kanal.findMany({ where: { aktif: true }, select: { kode: true, nama: true }, orderBy: [{ urutan: 'asc' }, { nama: 'asc' }] })
  }

  /** Sumber (pelayan/calon/pegawai superapp) yang sudah memakai ApaKabaR, untuk pratinjau penerima di Personalia. */
  async anggotaAktifIntegrasi() {
    const a = await this.prisma.anggota.findMany({
      where: { status: 'AKTIF' },
      select: { sumberPelayanId: true, sumberCalonId: true, sumberPegawaiId: true },
    })
    const ambil = (k: 'sumberPelayanId' | 'sumberCalonId' | 'sumberPegawaiId') => [...new Set(a.map((x) => x[k]).filter((v): v is string => !!v))]
    return { pelayan: ambil('sumberPelayanId'), calon: ambil('sumberCalonId'), pegawai: ambil('sumberPegawaiId') }
  }

  /**
   * Terbitkan boaboa langsung (status RILIS) kepada orang-orang tertentu yang sudah memakai ApaKabaR.
   * Mengembalikan penerima superapp yang cocok supaya pengirim tahu siapa yang belum memakai ApaKabaR.
   */
  async terbitkanIntegrasi(d: { kanalKode: string; judul: string; isi?: string; tautan?: { url: string; judul?: string }[]; penerima: { jenis: string; id: string }[]; sumber?: string }) {
    const kanal = await this.prisma.kanal.findUnique({ where: { kode: d.kanalKode }, select: { id: true, aktif: true } })
    if (!kanal?.aktif) throw new BadRequestException('Kanal pengirim tidak ditemukan')
    const ids = (j: string) => [...new Set(d.penerima.filter((p) => p.jenis === j).map((p) => p.id))]
    const [pl, cl, pg] = [ids('PELAYAN'), ids('CALON'), ids('PEGAWAI')]
    const anggota = await this.prisma.anggota.findMany({
      where: { status: 'AKTIF', OR: [{ sumberPelayanId: { in: pl } }, { sumberCalonId: { in: cl } }, { sumberPegawaiId: { in: pg } }] },
      select: { id: true, sumberPelayanId: true, sumberCalonId: true, sumberPegawaiId: true },
    })
    if (!anggota.length) throw new BadRequestException('Belum ada penerima yang memakai ApaKabaR')
    const setPl = new Set(pl), setCl = new Set(cl), setPg = new Set(pg)
    const cocok: { jenis: string; id: string }[] = []
    for (const a of anggota) {
      if (a.sumberPelayanId && setPl.has(a.sumberPelayanId)) cocok.push({ jenis: 'PELAYAN', id: a.sumberPelayanId })
      if (a.sumberCalonId && setCl.has(a.sumberCalonId)) cocok.push({ jenis: 'CALON', id: a.sumberCalonId })
      if (a.sumberPegawaiId && setPg.has(a.sumberPegawaiId)) cocok.push({ jenis: 'PEGAWAI', id: a.sumberPegawaiId })
    }
    const penerima = [...new Set(anggota.map((a) => a.id))]
    const pembuat = `${SISTEM}${(d.sumber ?? 'Aplikasi Personalia').slice(0, 80)}`
    const x = await this.prisma.pengumuman.create({
      data: {
        kanalId: kanal.id, pembuatId: pembuat, status: 'RILIS', judul: d.judul.trim(), isi: d.isi ?? '',
        lampiran: this.bersihkanLampiran((d.tautan ?? []).map((t) => ({ jenis: 'tautan' as const, url: t.url, judul: t.judul }))) as Prisma.InputJsonValue,
        sasaran: { semua: false, kunci: [], orang: penerima, batas: [] } as Prisma.InputJsonValue,
        dirilisOleh: pembuat, dirilisPada: new Date(),
      },
      select: { id: true },
    })
    this.relay.beritahu(penerima, { t: 'pengumumanBaru', id: x.id })
    void this.push.umumkan(penerima, d.judul.trim(), x.id).catch(() => undefined)
    return { id: x.id, jumlahPenerima: penerima.length, cocok }
  }
}
