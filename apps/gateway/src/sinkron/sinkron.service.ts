import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { RedisService } from '../redis/redis.service'
import { GrupOtomatisService } from '../grup/grup-otomatis.service'
import { KanalService } from '../kanal/kanal.service'
import { normalisasiNomor } from '../common/nomor'

type SumberPelayan = { id: string; nama: string; hp: string[]; tohonan: string; fotoUrl: string | null; distrik: { id: string; nama: string }[]; adminDistrik?: string[]; kantorPusat: boolean; biro?: string[]; pimpinanBiro?: string[]; jabatan?: string[] }
type SumberCalon = { id: string; nama: string; hp: string[]; fotoUrl: string | null; pelayanId: string | null; tahapLpp: string | null; biro?: string[] }
type SumberPegawai = { id: string; nama: string; hp: string[]; fotoUrl: string | null; unit: { kunci: string; nama: string } | null; biro?: string[]; pimpinanBiro?: string[] }
type Muatan = { pelayan: SumberPelayan[]; calon: SumberCalon[]; pegawai?: SumberPegawai[] }

export type HasilSinkron = {
  mulai: string
  selesai: string | null
  galat: string | null
  pelayan: number
  calon: number
  pegawai: number
  anggotaBaru: number
  diperbarui: number
  dilepas: number
  tanpaNomor: number
  bentrokNomor: number
  fotoDiperbarui: number
  grupBaru: number
  masukGrup: number
  keluarGrup: number
}

const JAM_DEFAULT = 4 // WIB
const SAMA = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|')

/**
 * Sinkronisasi pelayan, calon pelayan, dan pegawai dari superapp ke ApaKabaR, otomatis tiap hari pukul 04:00 WIB:
 *  - anggota baru ditambahkan (status DIUNDANG; nomor HP dan nama anggota yang sudah ada tidak ditimpa),
 *  - alamat foto profil dari superapp disimpan (fotonya tidak diunduh; aplikasi memuatnya langsung dari alamat itu),
 *  - daftar grup otomatis tiap anggota dihitung ulang (tohonan, distrik, LPP, kantor pusat), lalu keanggotaan grup diselaraskan.
 */
@Injectable()
export class SinkronService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Sinkron')
  private timer?: NodeJS.Timeout
  private sedang = false
  private tundaSampai = 0
  private tanggalTerakhir = ''
  terakhir: HasilSinkron | null = null

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly otomatis: GrupOtomatisService,
    private readonly kanal: KanalService,
  ) {}

  get berjalan() {
    return this.sedang
  }

  onModuleInit() {
    if (process.env.SINKRON_AKTIF === '0' || !process.env.SUPERAPP_SERVICE_KEY) {
      this.log.warn('Sinkronisasi terjadwal nonaktif (SUPERAPP_SERVICE_KEY belum diisi atau SINKRON_AKTIF=0)')
      return
    }
    this.timer = setInterval(() => void this.periksaJadwal(), 60_000)
    this.timer.unref?.()
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer)
  }

  private async periksaJadwal() {
    const jam = Number(process.env.SINKRON_JAM ?? JAM_DEFAULT)
    const wib = new Date(Date.now() + 7 * 3600_000)
    if (wib.getUTCHours() !== jam) return
    const tanggal = wib.toISOString().slice(0, 10)
    if (this.tanggalTerakhir === tanggal || Date.now() < this.tundaSampai || this.sedang) return
    // dua replika gateway: hanya satu yang menang kunci hari ini
    if (!(await this.redis.kunciSekali(`sinkron:${tanggal}`, 23 * 3600))) {
      this.tanggalTerakhir = tanggal
      return
    }
    const h = await this.jalankan()
    if (h.galat) {
      // gagal (mis. superapp sedang tidak bisa dihubungi): kunci dilepas dan dicoba lagi 10 menit kemudian
      await this.redis.lepasKunci(`sinkron:${tanggal}`)
      this.tundaSampai = Date.now() + 10 * 60_000
    } else {
      this.tanggalTerakhir = tanggal
    }
  }

  async jalankan(): Promise<HasilSinkron> {
    const h: HasilSinkron = {
      mulai: new Date().toISOString(), selesai: null, galat: null, pelayan: 0, calon: 0, pegawai: 0, anggotaBaru: 0, diperbarui: 0, dilepas: 0,
      tanpaNomor: 0, bentrokNomor: 0, fotoDiperbarui: 0, grupBaru: 0, masukGrup: 0, keluarGrup: 0,
    }
    if (this.sedang) {
      h.galat = 'Sinkronisasi sedang berjalan'
      return h
    }
    this.sedang = true
    this.terakhir = h
    try {
      await this.proses(h)
    } catch (e) {
      h.galat = (e as Error).message || 'Gagal'
      this.log.error(`Sinkronisasi gagal: ${h.galat}`)
    } finally {
      h.selesai = new Date().toISOString()
      this.sedang = false
    }
    if (!h.galat) this.log.log(`Sinkronisasi selesai: ${JSON.stringify(h)}`)
    return h
  }

  private get dasar() {
    return (process.env.SUPERAPP_URL ?? 'https://api.hkbp.or.id/api/v1').replace(/\/$/, '')
  }

  private get kunci() {
    const k = process.env.SUPERAPP_SERVICE_KEY
    if (!k) throw new Error('SUPERAPP_SERVICE_KEY belum diisi')
    return k
  }

  private async proses(h: HasilSinkron) {
    const res = await fetch(`${this.dasar}/integrasi/apakabar/sinkron`, { headers: { 'X-Service-Key': this.kunci }, signal: AbortSignal.timeout(180_000) })
    if (!res.ok) throw new Error(`Superapp menjawab ${res.status}`)
    const data = (await res.json()) as Muatan
    // pengaman: respons yang jauh lebih kecil dari biasanya dicurigai rusak, jangan sampai mengeluarkan orang dari grup
    if (!Array.isArray(data.pelayan) || data.pelayan.length < 100) throw new Error('Data pelayan dari superapp tidak wajar (terlalu sedikit), sinkronisasi dibatalkan')
    h.pelayan = data.pelayan.length
    h.calon = data.calon?.length ?? 0
    h.pegawai = data.pegawai?.length ?? 0

    const semua = await this.prisma.anggota.findMany({
      select: { id: true, nomorHp: true, sumberPelayanId: true, sumberCalonId: true, sumberPegawaiId: true, jenisSumber: true, grupOtomatis: true, fotoSuperapp: true, biro: true, pimpinanBiro: true, jabatan: true, grupAdmin: true },
    })
    type Baris = (typeof semua)[number]
    const dariPelayan = new Map<string, Baris>()
    const dariCalon = new Map<string, Baris>()
    const dariPegawai = new Map<string, Baris>()
    const dariNomor = new Map<string, Baris>()
    for (const a of semua) {
      if (a.sumberPelayanId) dariPelayan.set(a.sumberPelayanId, a)
      if (a.sumberCalonId) dariCalon.set(a.sumberCalonId, a)
      if (a.sumberPegawaiId) dariPegawai.set(a.sumberPegawaiId, a)
      dariNomor.set(a.nomorHp, a)
    }
    const diproses = new Set<string>()
    const namaGrup = new Map<string, string>()
    /** Kunci grup yang dihitung putaran ini per anggota (dipakai untuk menggabungkan grup pegawai). */
    const kunciPutaran = new Map<string, string[]>()
    /** Biro tempat bertugas & biro yang dipimpin per anggota (gabungan data pelayan dan pegawai). */
    const biroPutaran = new Map<string, { biro: Set<string>; pimpinan: Set<string>; jabatan: Set<string> }>()
    const catatBiro = (id: string, s: { biro?: string[]; pimpinanBiro?: string[]; jabatan?: string[] }) => {
      const b = biroPutaran.get(id) ?? { biro: new Set<string>(), pimpinan: new Set<string>(), jabatan: new Set<string>() }
      for (const x of s.biro ?? []) b.biro.add(x)
      for (const x of s.pimpinanBiro ?? []) b.pimpinan.add(x)
      for (const x of s.jabatan ?? []) b.jabatan.add(x)
      biroPutaran.set(id, b)
    }

    const olah = async (s: { id: string; nama: string; hp: string[]; fotoUrl: string | null; biro?: string[]; pimpinanBiro?: string[]; jabatan?: string[] }, jenis: 'PELAYAN' | 'CALON', kunciGrup: string[]) => {
      const nomor = s.hp.map((n) => normalisasiNomor(n)).find((n): n is string => !!n) ?? null
      let ada = (jenis === 'PELAYAN' ? dariPelayan.get(s.id) : dariCalon.get(s.id)) ?? null
      if (!ada && nomor) {
        const n = dariNomor.get(nomor)
        if (n) {
          // nomor sudah dipakai anggota lain yang jelas orang berbeda, atau sudah diproses putaran ini (dua pelayan satu nomor)
          const orangLain = jenis === 'PELAYAN' ? n.sumberPelayanId && n.sumberPelayanId !== s.id : n.sumberPelayanId || (n.sumberCalonId && n.sumberCalonId !== s.id)
          if (orangLain || diproses.has(n.id)) {
            h.bentrokNomor++
            return
          }
          ada = n
        }
      }
      if (ada && diproses.has(ada.id)) {
        h.bentrokNomor++
        return
      }
      if (!ada) {
        if (!nomor) {
          h.tanpaNomor++
          return
        }
        const baru = await this.prisma.anggota.create({
          data: {
            nomorHp: nomor, nama: s.nama || nomor, status: 'DIUNDANG', jenisSumber: jenis, grupOtomatis: kunciGrup, fotoSuperapp: s.fotoUrl,
            ...(jenis === 'PELAYAN' ? { sumberPelayanId: s.id } : { sumberCalonId: s.id }),
          },
          select: { id: true, nomorHp: true, sumberPelayanId: true, sumberCalonId: true, sumberPegawaiId: true, jenisSumber: true, grupOtomatis: true, fotoSuperapp: true, biro: true, pimpinanBiro: true, jabatan: true, grupAdmin: true },
        })
        dariNomor.set(nomor, baru)
        diproses.add(baru.id)
        kunciPutaran.set(baru.id, kunciGrup)
        catatBiro(baru.id, s)
        h.anggotaBaru++
        if (s.fotoUrl) h.fotoDiperbarui++
        return
      }
      diproses.add(ada.id)
      kunciPutaran.set(ada.id, kunciGrup)
      catatBiro(ada.id, s)
      const perlu: Record<string, unknown> = {}
      if (jenis === 'PELAYAN' && ada.sumberPelayanId !== s.id) perlu.sumberPelayanId = s.id
      if (jenis === 'CALON' && ada.sumberCalonId !== s.id) perlu.sumberCalonId = s.id
      if (ada.jenisSumber !== jenis) perlu.jenisSumber = jenis
      if (!SAMA(ada.grupOtomatis, kunciGrup)) perlu.grupOtomatis = kunciGrup
      if ((ada.fotoSuperapp ?? null) !== s.fotoUrl) {
        perlu.fotoSuperapp = s.fotoUrl
        h.fotoDiperbarui++
      }
      if (Object.keys(perlu).length) {
        await this.prisma.anggota.update({ where: { id: ada.id }, data: perlu })
        h.diperbarui++
      }
    }

    /** Grup otomatis tempat seseorang menjadi admin karena jabatannya (Praeses & Sekretaris Distrik). */
    const adminPutaran = new Map<string, Set<string>>()
    for (const p of data.pelayan) {
      const kunciGrup = ['PELAYAN', `TOHONAN:${p.tohonan}`, ...p.distrik.map((d) => `DISTRIK:${d.id}`), ...(p.kantorPusat ? ['KANTOR_PUSAT'] : [])]
      for (const d of p.distrik) namaGrup.set(`DISTRIK:${d.id}`, `Distrik ${d.nama}`)
      await olah(p, 'PELAYAN', kunciGrup)
      if (p.adminDistrik?.length) {
        const id = dariPelayan.get(p.id)?.id ?? [...diproses].find((x) => kunciPutaran.get(x) === kunciGrup)
        if (id) {
          const s = adminPutaran.get(id) ?? new Set<string>()
          for (const d of p.adminDistrik) if (kunciGrup.includes(`DISTRIK:${d}`)) s.add(`DISTRIK:${d}`)
          adminPutaran.set(id, s)
        }
      }
    }
    for (const c of data.calon ?? []) {
      if (c.pelayanId) continue // sudah menjadi pelayan; ikut daftar pelayan
      // semua calon pelayan masuk grup "Calon Pelayan"; yang sedang LPP juga masuk grup tahapnya
      await olah(c, 'CALON', ['CALON', ...(c.tahapLpp ? [`LPP:${c.tahapLpp}`] : [])])
    }

    // Pegawai: hanya grup "Pegawai HKBP". Unit kerja (kantor distrik, biro, badan, lembaga) tidak dibuatkan grup;
    // mereka dilayani lewat kanal resmi. Grup UNIT: lama dihapus saat rekonsiliasi. Pegawai yang juga pelayan/calon
    // (nomor sama) tetap satu anggota; grup pegawainya ditambahkan ke grup yang sudah dihitung dari data pelayannya.
    const tambahan = new Map<string, string[]>()
    for (const p of data.pegawai ?? []) {
      const kunciGrup = ['PEGAWAI']
      const nomor = p.hp.map((n) => normalisasiNomor(n)).find((n): n is string => !!n) ?? null
      let ada = dariPegawai.get(p.id) ?? null
      if (!ada && nomor) {
        const n = dariNomor.get(nomor)
        if (n && n.sumberPegawaiId && n.sumberPegawaiId !== p.id) {
          h.bentrokNomor++
          continue
        }
        ada = n ?? null
      }
      if (ada && (diproses.has(ada.id) || ada.sumberPelayanId || ada.sumberCalonId)) {
        // orang yang sama dengan pelayan/calon: gabungkan grupnya, jangan ubah jenis sumbernya
        if (tambahan.has(ada.id)) { h.bentrokNomor++; continue }
        tambahan.set(ada.id, kunciGrup)
        diproses.add(ada.id)
        catatBiro(ada.id, p)
        if (ada.sumberPegawaiId !== p.id) await this.prisma.anggota.update({ where: { id: ada.id }, data: { sumberPegawaiId: p.id } })
        continue
      }
      if (ada && diproses.has(ada.id)) { h.bentrokNomor++; continue }
      if (!ada) {
        if (!nomor) { h.tanpaNomor++; continue }
        const baru = await this.prisma.anggota.create({
          data: { nomorHp: nomor, nama: p.nama || nomor, status: 'DIUNDANG', jenisSumber: 'PEGAWAI', sumberPegawaiId: p.id, grupOtomatis: kunciGrup, fotoSuperapp: p.fotoUrl },
          select: { id: true, nomorHp: true, sumberPelayanId: true, sumberCalonId: true, sumberPegawaiId: true, jenisSumber: true, grupOtomatis: true, fotoSuperapp: true, biro: true, pimpinanBiro: true, jabatan: true, grupAdmin: true },
        })
        dariNomor.set(nomor, baru)
        diproses.add(baru.id)
        catatBiro(baru.id, p)
        h.anggotaBaru++
        if (p.fotoUrl) h.fotoDiperbarui++
        continue
      }
      diproses.add(ada.id)
      catatBiro(ada.id, p)
      const perlu: Record<string, unknown> = {}
      if (ada.sumberPegawaiId !== p.id) perlu.sumberPegawaiId = p.id
      if (ada.jenisSumber !== 'PEGAWAI') perlu.jenisSumber = 'PEGAWAI'
      if (!SAMA(ada.grupOtomatis, kunciGrup)) perlu.grupOtomatis = kunciGrup
      if ((ada.fotoSuperapp ?? null) !== p.fotoUrl && p.fotoUrl) {
        perlu.fotoSuperapp = p.fotoUrl
        h.fotoDiperbarui++
      }
      if (Object.keys(perlu).length) {
        await this.prisma.anggota.update({ where: { id: ada.id }, data: perlu })
        h.diperbarui++
      }
    }
    for (const [id, kunciPegawai] of tambahan) {
      const gabung = [...new Set([...(kunciPutaran.get(id) ?? []), ...kunciPegawai])]
      const kini = await this.prisma.anggota.findUnique({ where: { id }, select: { grupOtomatis: true } })
      if (kini && !SAMA(kini.grupOtomatis, gabung)) {
        await this.prisma.anggota.update({ where: { id }, data: { grupOtomatis: gabung } })
        h.diperbarui++
      }
    }

    // Anggota yang dulu ikut grup otomatis tetapi sekarang tidak ada lagi di daftar (pensiun, tidak aktif, selesai) dilepas dari semua grup otomatis.
    const lepas = semua.filter((a) => !diproses.has(a.id) && a.grupOtomatis.length > 0).map((a) => a.id)
    if (lepas.length) {
      await this.prisma.anggota.updateMany({ where: { id: { in: lepas } }, data: { grupOtomatis: [] } })
      h.dilepas = lepas.length
    }

    // Biro (untuk kanal resmi): disimpan bila berubah; yang tidak lagi tercatat dikosongkan.
    const lama = new Map(semua.map((a) => [a.id, a]))
    for (const [id, b] of biroPutaran) {
      const biro = [...b.biro]
      const pimpinanBiro = [...b.pimpinan]
      const jabatan = [...b.jabatan]
      const a = lama.get(id)
      if (a && SAMA(a.biro, biro) && SAMA(a.pimpinanBiro, pimpinanBiro) && SAMA(a.jabatan, jabatan)) continue
      if (!a && !biro.length && !pimpinanBiro.length && !jabatan.length) continue
      await this.prisma.anggota.update({ where: { id }, data: { biro, pimpinanBiro, jabatan } })
    }
    const kosongkan = semua.filter((a) => !biroPutaran.has(a.id) && (a.biro.length || a.pimpinanBiro.length || a.jabatan.length)).map((a) => a.id)
    if (kosongkan.length) await this.prisma.anggota.updateMany({ where: { id: { in: kosongkan } }, data: { biro: [], pimpinanBiro: [], jabatan: [] } })

    // Admin grup karena jabatan: disimpan bila berubah; yang jabatannya berakhir dikosongkan (admin dicabut saat rekonsiliasi).
    for (const a of semua) {
      const baru = [...(adminPutaran.get(a.id) ?? [])].sort()
      if (!SAMA(a.grupAdmin, baru)) await this.prisma.anggota.update({ where: { id: a.id }, data: { grupAdmin: baru } })
    }
    for (const [id, s] of adminPutaran) {
      if (!lama.has(id) && s.size) await this.prisma.anggota.update({ where: { id }, data: { grupAdmin: [...s].sort() } })
    }

    // grup unit yang tak lagi dipakai dihapus hanya bila data pegawai benar-benar terkirim (pengaman data kosong)
    const g = await this.otomatis.rekonsiliasi(namaGrup, (data.pegawai?.length ?? 0) > 0)
    h.grupBaru = g.grupBaru
    h.masukGrup = g.masuk
    h.keluarGrup = g.keluar
    await this.kanal.selaraskanSemua()
  }
}
