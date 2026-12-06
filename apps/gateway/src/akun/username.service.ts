import { BadRequestException, ConflictException, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

/** 3–30 huruf kecil/angka/titik/garis bawah; diawali & diakhiri huruf atau angka; tanpa dua titik berurutan. */
const POLA_USERNAME = /^[a-z0-9](?:[a-z0-9._]{1,28})[a-z0-9]$/

/**
 * Username untuk sebutan (@nama) di percakapan grup.
 *
 * - Bawaan: nama dengan spasi diganti titik ("Budi Santoso" → budi.santoso); kembar diberi angka (budi.santoso2).
 *   Diisi otomatis untuk anggota yang belum punya (saat server menyala lalu tiap 10 menit), jadi anggota baru dari
 *   pendaftaran, admin, maupun sinkronisasi superapp ikut terisi tanpa mengubah tiap tempat pembuatannya.
 * - Alias jabatan (tabel AliasSebutan) dipesan dan tidak bisa dipakai sebagai username: @ephorus/@opung → Ephorus,
 *   @sekjen → Sekretaris Jenderal, @kadepmarturia/@kadepdiakonia/@kadepkoinonia → Kepala Departemen (mengikuti jabatan
 *   dari superapp), @krp → Ketua Rapat Pendeta (ditetapkan per pelayan).
 *   Bila pemegangnya belum bergabung di ApaKabaR, alias tetap dipesan dan otomatis tertuju kepadanya begitu ia masuk.
 */
@Injectable()
export class UsernameService implements OnModuleInit, OnModuleDestroy {
  private pewaktu?: NodeJS.Timeout
  private cadanganCache: { nilai: Set<string>; sampai: number } | null = null

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    setTimeout(() => this.isiKosong().catch(() => undefined), 5_000).unref()
    this.pewaktu = setInterval(() => this.isiKosong().catch(() => undefined), 10 * 60_000)
    this.pewaktu.unref()
  }

  onModuleDestroy() {
    if (this.pewaktu) clearInterval(this.pewaktu)
  }

  /** "Pdt. Budi Santoso" → "pdt.budi.santoso" (huruf beraksen dinormalkan, selain huruf/angka menjadi titik). */
  static dariNama(nama: string) {
    let u = nama.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')
    u = u.slice(0, 30).replace(/\.+$/, '')
    return u.length >= 3 ? u : `anggota${u ? '.' + u : ''}`
  }

  /** Alias jabatan yang dipesan (huruf kecil). */
  async cadangan() {
    if (this.cadanganCache && this.cadanganCache.sampai > Date.now()) return this.cadanganCache.nilai
    const r = await this.prisma.aliasSebutan.findMany({ select: { alias: true } })
    const nilai = new Set(r.map((x) => x.alias.toLowerCase()))
    this.cadanganCache = { nilai, sampai: Date.now() + 5 * 60_000 }
    return nilai
  }

  /** Username yang belum dipakai dan tidak dipesan, berawal dari `dasar`. */
  private async cariBebas(dasar: string, cadangan: Set<string>) {
    for (let n = 1; n < 1000; n++) {
      const akhiran = n === 1 ? '' : String(n)
      const calon = dasar.slice(0, 30 - akhiran.length).replace(/\.+$/, '') + akhiran
      if (cadangan.has(calon)) continue
      const ada = await this.prisma.anggota.findUnique({ where: { username: calon }, select: { id: true } })
      if (!ada) return calon
    }
    return `${dasar.slice(0, 20)}${Date.now().toString(36)}`
  }

  /** Mengisi username bawaan untuk anggota yang belum punya. */
  async isiKosong() {
    const cadangan = await this.cadangan()
    for (;;) {
      const kosong = await this.prisma.anggota.findMany({ where: { username: null }, select: { id: true, nama: true }, orderBy: { dibuatPada: 'asc' }, take: 200 })
      if (!kosong.length) return
      for (const a of kosong) {
        for (let coba = 0; coba < 5; coba++) {
          const u = await this.cariBebas(UsernameService.dariNama(a.nama), cadangan)
          try {
            await this.prisma.anggota.updateMany({ where: { id: a.id, username: null }, data: { username: u } })
            break
          } catch (e) {
            if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e // kembar (pod lain): ulangi
          }
        }
      }
      if (kosong.length < 200) return
    }
  }

  /** Pengguna mengganti username-nya sendiri. */
  async ubah(anggotaId: string, masukan: string) {
    const u = (masukan ?? '').trim().replace(/^@/, '').toLowerCase()
    if (!POLA_USERNAME.test(u) || u.includes('..')) {
      throw new BadRequestException('Username 3–30 karakter: huruf kecil, angka, titik, atau garis bawah; diawali dan diakhiri huruf/angka.')
    }
    if ((await this.cadangan()).has(u)) throw new ConflictException(`@${u} dipesan untuk jabatan gerejawi dan tidak dapat dipakai.`)
    const ada = await this.prisma.anggota.findUnique({ where: { username: u }, select: { id: true } })
    if (ada && ada.id !== anggotaId) throw new ConflictException(`@${u} sudah dipakai anggota lain.`)
    try {
      await this.prisma.anggota.update({ where: { id: anggotaId }, data: { username: u } })
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException(`@${u} sudah dipakai anggota lain.`)
      throw e
    }
    return { username: u }
  }

  /**
   * Alias jabatan beserta pemegangnya saat ini (null bila belum bergabung / belum aktif di ApaKabaR).
   * Jabatan dicocokkan dengan jabatan aktif dari superapp; pelayanId dengan id pelayan superapp.
   */
  async daftarAlias() {
    const alias = await this.prisma.aliasSebutan.findMany({ orderBy: { alias: 'asc' } })
    const hasil: { alias: string; label: string; anggotaId: string | null }[] = []
    for (const a of alias) {
      const where: Prisma.AnggotaWhereInput | null = a.pelayanId
        ? { sumberPelayanId: a.pelayanId }
        : a.jabatan ? { jabatan: { has: a.jabatan } } : null
      const p = where ? await this.prisma.anggota.findFirst({ where: { ...where, status: 'AKTIF' }, select: { id: true }, orderBy: { dibuatPada: 'asc' } }) : null
      hasil.push({ alias: a.alias, label: a.label, anggotaId: p?.id ?? null })
    }
    return hasil
  }
}
