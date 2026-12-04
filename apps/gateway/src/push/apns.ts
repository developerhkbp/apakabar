import { Logger } from '@nestjs/common'
import { createPrivateKey, KeyObject, sign } from 'crypto'
import { readFileSync } from 'fs'
import { ClientHttp2Session, connect, constants } from 'http2'

/**
 * Pengirim push iOS langsung ke APNs (HTTP/2 + token penyedia ES256), tanpa Firebase di aplikasi iOS.
 * Aplikasi iOS mendaftarkan token "apns:<hex>". Isi notifikasi tetap generik seperti di Android.
 * Aktif hanya bila APNS_KEY_PATH (berkas .p8), APNS_KEY_ID, dan APNS_TEAM_ID diisi.
 */
export const AWALAN_APNS = 'apns:'

const HOST_PRODUKSI = 'https://api.push.apple.com'
const HOST_SANDBOX = 'https://api.sandbox.push.apple.com'
/** Token penyedia berlaku 60 menit; Apple menolak pembaruan lebih sering dari 20 menit. */
const UMUR_JWT_MS = 50 * 60 * 1000
const BATAS_WAKTU_MS = 10_000
const SUARA = 'notifikasi_hkbp.wav'
const POLA_TOKEN = /^[0-9a-f]{32,200}$/i

export type IsiApns = { judul: string; isi: string; tujuan?: string; collapseId?: string }
/** tidak-berlaku = token harus dihapus (aplikasi dihapus/dipasang ulang atau token milik aplikasi lain). */
export type HasilApns = { status: 'terkirim' | 'tidak-berlaku' | 'gagal'; alasan?: string }

type Jawaban = { kode: number; alasan?: string }

export class PengirimApns {
  private readonly log = new Logger('APNs')
  private readonly kunci?: KeyObject
  private readonly keyId = process.env.APNS_KEY_ID ?? ''
  private readonly teamId = process.env.APNS_TEAM_ID ?? ''
  private readonly topik = process.env.APNS_TOPIC || 'id.or.hkbp.apakabar'
  private jwt?: { nilai: string; dibuat: number }
  private readonly sesi = new Map<string, ClientHttp2Session>()

  constructor() {
    const jalur = process.env.APNS_KEY_PATH
    if (!jalur || !this.keyId || !this.teamId) {
      this.log.warn('APNS_KEY_PATH/APNS_KEY_ID/APNS_TEAM_ID belum lengkap — push iOS dinonaktifkan')
      return
    }
    try {
      this.kunci = createPrivateKey(readFileSync(jalur, 'utf8'))
      this.log.log(`APNs aktif (topik ${this.topik})`)
    } catch (e) {
      this.log.error(`Gagal memuat kunci APNs: ${(e as Error).message}`)
    }
  }

  get aktif() {
    return !!this.kunci
  }

  /** Kirim ke server produksi; token build pengembangan (BadDeviceToken) dicoba ulang ke sandbox. */
  async kirim(tokenHex: string, n: IsiApns): Promise<HasilApns> {
    if (!this.kunci) return { status: 'gagal', alasan: 'APNs nonaktif' }
    if (!POLA_TOKEN.test(tokenHex)) return { status: 'tidak-berlaku', alasan: 'format token salah' }
    const badan = JSON.stringify({
      aps: { alert: { title: n.judul, body: n.isi }, sound: SUARA },
      ...(n.tujuan ? { tujuan: n.tujuan } : {}),
    })

    let j = await this.kirimKe(HOST_PRODUKSI, tokenHex, badan, n.collapseId)
    if (j.kode === 400 && j.alasan === 'BadDeviceToken') j = await this.kirimKe(HOST_SANDBOX, tokenHex, badan, n.collapseId)
    return this.tafsirkan(j)
  }

  /** Menutup sambungan HTTP/2 yang masih terbuka (saat aplikasi berhenti). */
  tutup() {
    for (const s of this.sesi.values()) s.close()
    this.sesi.clear()
  }

  private tafsirkan(j: Jawaban): HasilApns {
    if (j.kode === 200) return { status: 'terkirim' }
    if (j.kode === 410) return { status: 'tidak-berlaku', alasan: j.alasan ?? 'Unregistered' }
    if (j.kode === 400 && (j.alasan === 'BadDeviceToken' || j.alasan === 'DeviceTokenNotForTopic')) {
      return { status: 'tidak-berlaku', alasan: j.alasan }
    }
    return { status: 'gagal', alasan: `${j.kode || 'jaringan'} ${j.alasan ?? ''}`.trim() }
  }

  private async kirimKe(host: string, token: string, badan: string, collapseId?: string): Promise<Jawaban> {
    const j = await this.permintaan(host, token, badan, collapseId)
    if (j.kode === 403 && j.alasan === 'ExpiredProviderToken') {
      this.jwt = undefined
      return this.permintaan(host, token, badan, collapseId)
    }
    return j
  }

  private tokenPenyedia(): string {
    const sekarang = Date.now()
    if (this.jwt && sekarang - this.jwt.dibuat < UMUR_JWT_MS) return this.jwt.nilai
    const kepala = Buffer.from(JSON.stringify({ alg: 'ES256', kid: this.keyId })).toString('base64url')
    const klaim = Buffer.from(JSON.stringify({ iss: this.teamId, iat: Math.floor(sekarang / 1000) })).toString('base64url')
    const tanda = sign('sha256', Buffer.from(`${kepala}.${klaim}`), { key: this.kunci!, dsaEncoding: 'ieee-p1363' })
    this.jwt = { nilai: `${kepala}.${klaim}.${tanda.toString('base64url')}`, dibuat: sekarang }
    return this.jwt.nilai
  }

  private sambungan(host: string): ClientHttp2Session {
    const ada = this.sesi.get(host)
    if (ada && !ada.closed && !ada.destroyed) return ada
    const s = connect(host)
    const lepas = () => {
      if (this.sesi.get(host) === s) this.sesi.delete(host)
    }
    s.on('error', (e) => {
      this.log.warn(`Sambungan ${host} galat: ${e.message}`)
      lepas()
    })
    s.on('goaway', lepas)
    s.on('close', lepas)
    // sambungan menganggur ditutup; tidak menahan proses tetap hidup
    s.setTimeout(10 * 60_000, () => s.close())
    s.unref()
    this.sesi.set(host, s)
    return s
  }

  private permintaan(host: string, token: string, badan: string, collapseId?: string): Promise<Jawaban> {
    return new Promise((resolve) => {
      let selesai = false
      const akhiri = (j: Jawaban) => {
        if (selesai) return
        selesai = true
        resolve(j)
      }
      try {
        const kepala: Record<string, string> = {
          ':method': 'POST',
          ':path': `/3/device/${token}`,
          authorization: `bearer ${this.tokenPenyedia()}`,
          'apns-topic': this.topik,
          'apns-push-type': 'alert',
          'apns-priority': '10',
          'content-type': 'application/json',
        }
        if (collapseId) kepala['apns-collapse-id'] = collapseId
        const req = this.sambungan(host).request(kepala)
        let kode = 0
        let isi = ''
        req.setEncoding('utf8')
        req.on('response', (h) => {
          kode = Number(h[':status'] ?? 0)
        })
        req.on('data', (d: string) => {
          isi += d
        })
        req.on('end', () => {
          let alasan: string | undefined
          try {
            alasan = isi ? (JSON.parse(isi) as { reason?: string }).reason : undefined
          } catch {
            alasan = undefined
          }
          akhiri({ kode, alasan })
        })
        req.on('error', (e) => akhiri({ kode: 0, alasan: e.message }))
        req.setTimeout(BATAS_WAKTU_MS, () => {
          req.close(constants.NGHTTP2_CANCEL)
          akhiri({ kode: 0, alasan: 'batas waktu' })
        })
        req.end(badan)
      } catch (e) {
        akhiri({ kode: 0, alasan: (e as Error).message })
      }
    })
  }
}
