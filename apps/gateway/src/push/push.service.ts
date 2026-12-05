import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import { App, cert, initializeApp } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'
import { readFileSync } from 'fs'
import { PrismaService } from '../prisma/prisma.service'
import { RedisService } from '../redis/redis.service'
import { PeristiwaService } from '../common/peristiwa.service'
import { AWALAN_APNS, PengirimApns } from './apns'

const JEDA_PER_PENERIMA_MS = 5000

/** Saluran notifikasi di aplikasi (bersuara dering HKBP); bila belum ada di perangkat, FCM memakai saluran bawaan. */
const SALURAN_PESAN = 'apakabar_pesan_v1'

type Notifikasi = { isi: string; tag: string; tujuan?: string }

/**
 * Notifikasi push: FCM untuk Android, APNs langsung untuk token iOS ("apns:<hex>").
 * Isi notifikasi SENGAJA tetap generik ("Pesan baru"): tanpa nama pengirim dan tanpa isi,
 * sehingga Google/Apple tidak pernah melihat metadata percakapan.
 * FCM aktif bila FIREBASE_KEY_PATH diisi; APNs aktif bila APNS_KEY_PATH/APNS_KEY_ID/APNS_TEAM_ID diisi.
 */
@Injectable()
export class PushService implements OnModuleDestroy {
  private readonly log = new Logger('Push')
  private app?: App
  private readonly apns = new PengirimApns()
  private readonly terakhir = new Map<string, number>()

  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService, peristiwa: PeristiwaService) {
    peristiwa.on('anggota-menunggu', () => { this.kabariAdminMenunggu().catch((e) => this.log.warn(`Push admin gagal: ${(e as Error).message}`)) })
    peristiwa.on('permintaan-kode', () => { this.kabariPermintaanKode().catch((e) => this.log.warn(`Push admin utama gagal: ${(e as Error).message}`)) })
    const jalur = process.env.FIREBASE_KEY_PATH
    if (!jalur) {
      this.log.warn('FIREBASE_KEY_PATH kosong — push Android dinonaktifkan')
      return
    }
    try {
      this.app = initializeApp({ credential: cert(JSON.parse(readFileSync(jalur, 'utf8'))) })
      this.log.log('FCM aktif')
    } catch (e) {
      this.log.error(`Gagal memuat kunci Firebase: ${(e as Error).message}`)
    }
  }

  onModuleDestroy() {
    this.apns.tutup()
  }

  private get aktif() {
    return !!this.app || this.apns.aktif
  }

  async daftarkan(anggotaId: string, token: string) {
    await this.prisma.perangkat.update({ where: { anggotaId }, data: { pushToken: token } })
  }

  /**
   * Kabari semua admin aktif bahwa ada anggota menunggu persetujuan. Tanpa nama (tetap tanpa metadata ke FCM/APNs).
   * Dibatasi satu kali per 5 menit di seluruh replika agar gelombang pendaftar tidak membanjiri admin.
   */
  async kabariAdminMenunggu() {
    if (!this.aktif) return
    if ((await this.redis.tambahHitung('push-admin-menunggu', 300)) > 1) return
    const admin = await this.prisma.perangkat.findMany({
      where: { pushToken: { not: null }, anggota: { status: 'AKTIF', peran: { in: ['ADMIN', 'ADMIN_UTAMA'] } } },
      select: { anggotaId: true, pushToken: true },
    })
    for (const p of admin) {
      const berlaku = await this.kirim(p.pushToken!, { isi: 'Ada anggota menunggu persetujuan', tag: 'menunggu-persetujuan', tujuan: 'persetujuan' })
      if (!berlaku) await this.hapusToken(p.anggotaId, p.pushToken!)
    }
  }

  /** Kabari admin utama: ada pengguna tanpa WhatsApp yang meminta kode masuk. Dibatasi sekali per menit. */
  async kabariPermintaanKode() {
    if (!this.aktif) return
    if ((await this.redis.tambahHitung('push-permintaan-kode', 60)) > 1) return
    const admin = await this.prisma.perangkat.findMany({
      where: { pushToken: { not: null }, anggota: { status: 'AKTIF', peran: 'ADMIN_UTAMA' } },
      select: { anggotaId: true, pushToken: true },
    })
    for (const p of admin) {
      const berlaku = await this.kirim(p.pushToken!, { isi: 'Ada permintaan kode masuk', tag: 'permintaan-kode', tujuan: 'persetujuan' })
      if (!berlaku) await this.hapusToken(p.anggotaId, p.pushToken!)
    }
  }

  /** Dipanggil saat pesan masuk antrean dan penerima sedang tidak terhubung. */
  async kabari(penerimaId: string) {
    if (!this.aktif) return
    const sekarang = Date.now()
    if (sekarang - (this.terakhir.get(penerimaId) ?? 0) < JEDA_PER_PENERIMA_MS) return
    this.terakhir.set(penerimaId, sekarang)

    const p = await this.prisma.perangkat.findUnique({ where: { anggotaId: penerimaId }, select: { pushToken: true } })
    if (!p?.pushToken) return
    if (!(await this.kirim(p.pushToken, { isi: 'Pesan baru', tag: 'pesan-baru' }))) await this.hapusToken(penerimaId, p.pushToken)
  }

  /** Pengumuman resmi yang baru dirilis (tidak dienkripsi ujung ke ujung, judul boleh tampil). */
  async umumkan(penerimaIds: string[], judul: string, pengumumanId: string) {
    if (!this.aktif || !penerimaIds.length) return
    const perangkat = await this.prisma.perangkat.findMany({
      where: { anggotaId: { in: penerimaIds }, pushToken: { not: null } },
      select: { anggotaId: true, pushToken: true },
    })
    const isi = `Pengumuman: ${judul}`.slice(0, 160)
    for (let i = 0; i < perangkat.length; i += 50) {
      await Promise.all(
        perangkat.slice(i, i + 50).map(async (p) => {
          if (!(await this.kirim(p.pushToken!, { isi, tag: `pengumuman-${pengumumanId}`, tujuan: `pengumuman:${pengumumanId}` }))) {
            await this.hapusToken(p.anggotaId, p.pushToken!)
          }
        }),
      )
    }
  }

  /** Token sudah tidak berlaku (aplikasi dihapus/dipasang ulang): hapus agar tidak dicoba lagi. */
  private async hapusToken(anggotaId: string, token: string) {
    await this.prisma.perangkat.updateMany({ where: { anggotaId, pushToken: token }, data: { pushToken: null } })
  }

  /** Kirim satu notifikasi; false bila token tidak berlaku lagi dan harus dihapus. */
  private async kirim(token: string, n: Notifikasi): Promise<boolean> {
    if (token.startsWith(AWALAN_APNS)) {
      if (!this.apns.aktif) return true
      const h = await this.apns.kirim(token.slice(AWALAN_APNS.length), { judul: 'ApaKabaR', isi: n.isi, tujuan: n.tujuan, collapseId: n.tag })
      if (h.status === 'gagal') this.log.warn(`Push iOS gagal (${n.tag}): ${h.alasan}`)
      return h.status !== 'tidak-berlaku'
    }
    if (!this.app) return true
    try {
      await getMessaging(this.app).send({
        token,
        notification: { title: 'ApaKabaR', body: n.isi },
        ...(n.tujuan ? { data: { tujuan: n.tujuan } } : {}),
        android: { priority: 'high', notification: { tag: n.tag, channelId: SALURAN_PESAN, sound: 'notifikasi_hkbp' } },
      })
      return true
    } catch (e) {
      const kode = (e as { code?: string }).code ?? ''
      if (kode === 'messaging/registration-token-not-registered' || kode === 'messaging/invalid-registration-token') return false
      this.log.warn(`Push gagal (${n.tag}): ${kode || (e as Error).message}`)
      return true
    }
  }
}
