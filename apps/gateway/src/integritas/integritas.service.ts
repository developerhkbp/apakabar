import { createHmac, randomBytes, timingSafeEqual } from 'crypto'
import { ForbiddenException, Injectable, Logger } from '@nestjs/common'
import { GoogleAuth } from 'google-auth-library'
import { verifyAttestation } from 'node-app-attest'
import { RedisService } from '../redis/redis.service'

/**
 * Pemeriksaan integritas perangkat & aplikasi oleh Google (Play Integrity) dan Apple (App Attest).
 * Aplikasi meminta tantangan sekali pakai → meminta bukti ke Google/Apple → gateway memverifikasi bukti itu.
 *
 * INTEGRITAS_MODE:
 *  - mati  : tidak diperiksa sama sekali
 *  - catat : diperiksa bila aplikasi mengirim bukti; kegagalan hanya dicatat di log (masa peralihan, versi lama tetap jalan)
 *  - wajib : login & perpanjangan sesi harian ditolak bila bukti tidak ada atau tidak lolos
 * INTEGRITAS_HARUS_PLAY=1 : Android juga harus dipasang dari Google Play (APK pasang-sendiri ditolak).
 */
export type ModeIntegritas = 'mati' | 'catat' | 'wajib'
export const MODE_INTEGRITAS: ModeIntegritas = ((): ModeIntegritas => {
  const m = process.env.INTEGRITAS_MODE
  return m === 'mati' || m === 'wajib' ? m : 'catat'
})()
/** Lama bukti integritas berlaku sebelum diminta lagi saat perpanjangan sesi. */
export const BERLAKU_INTEGRITAS_MS = 24 * 3600_000

const PAKET = 'id.or.hkbp.apakabar'
const TIM_APPLE = process.env.APNS_TEAM_ID ?? 'NCXWWJ8638'
const HARUS_PLAY = process.env.INTEGRITAS_HARUS_PLAY === '1'
const UMUR_TANTANGAN_MS = 10 * 60_000
/** Proyek Google Cloud yang ditautkan di Play Console; panggilan decode ditagihkan & diperiksa terhadap proyek ini. */
const PROYEK_PLAY = process.env.INTEGRITAS_PROYEK_GCP ?? 'apakabar-hkbp'

export const PESAN_GAGAL_INTEGRITAS =
  'Perangkat atau aplikasi ini tidak lolos pemeriksaan keamanan Google/Apple. Pastikan ApaKabaR dipasang dari Play Store atau App Store dan sistem HP tidak diubah (root/jailbreak).'

export type BuktiIntegritas =
  | { platform: 'android'; tantangan: string; token: string }
  | { platform: 'ios'; tantangan: string; keyId: string; attestation: string }

export type HasilIntegritas = { lolos: boolean; alasan: string }

type PayloadPlay = {
  requestDetails?: { requestPackageName?: string; nonce?: string; timestampMillis?: string }
  appIntegrity?: { appRecognitionVerdict?: string; packageName?: string }
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] }
}

const b64url = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const tanpaPad = (s: string) => s.replace(/=+$/, '')

@Injectable()
export class IntegritasService {
  private readonly log = new Logger('Integritas')
  private readonly google = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/playintegrity'] })

  constructor(private readonly redis: RedisService) {}

  private rahasia() {
    return process.env.INTEGRITAS_SECRET ?? process.env.JWT_SECRET ?? ''
  }

  /** Tantangan sekali pakai: acak 24 byte + waktu kedaluwarsa, ditandatangani HMAC (tanpa perlu disimpan). base64url, 64 karakter. */
  buatTantangan(): string {
    const muatan = Buffer.alloc(32)
    randomBytes(24).copy(muatan, 0)
    muatan.writeBigUInt64BE(BigInt(Date.now() + UMUR_TANTANGAN_MS), 24)
    const tanda = createHmac('sha256', this.rahasia()).update(muatan).digest().subarray(0, 16)
    return b64url(Buffer.concat([muatan, tanda]))
  }

  private tantanganSah(t: string): boolean {
    let b: Buffer
    try { b = Buffer.from(t.replace(/-/g, '+').replace(/_/g, '/'), 'base64') } catch { return false }
    if (b.length !== 48) return false
    const muatan = b.subarray(0, 32)
    const tanda = createHmac('sha256', this.rahasia()).update(muatan).digest().subarray(0, 16)
    if (!timingSafeEqual(tanda, b.subarray(32))) return false
    return Number(muatan.readBigUInt64BE(24)) > Date.now()
  }

  /** Memverifikasi satu bukti. Tidak melempar galat: hasilnya lolos/tidak beserta alasan untuk log. */
  async periksa(bukti?: BuktiIntegritas | null): Promise<HasilIntegritas> {
    if (!bukti) return { lolos: false, alasan: 'tanpa-bukti' }
    if (!this.tantanganSah(bukti.tantangan)) return { lolos: false, alasan: 'tantangan-tidak-sah' }
    if (!(await this.redis.kunciSekali(`integritas:${bukti.tantangan}`, Math.ceil(UMUR_TANTANGAN_MS / 1000)))) {
      return { lolos: false, alasan: 'tantangan-terpakai' }
    }
    try {
      return bukti.platform === 'android' ? await this.periksaPlay(bukti.token, bukti.tantangan) : await this.periksaApple(bukti)
    } catch (e) {
      return { lolos: false, alasan: `galat: ${(e as Error).message}`.slice(0, 200) }
    }
  }

  private async periksaPlay(token: string, tantangan: string): Promise<HasilIntegritas> {
    const klien = await this.google.getClient()
    const r = await klien.request<{ tokenPayloadExternal?: PayloadPlay }>({
      url: `https://playintegrity.googleapis.com/v1/${PAKET}:decodeIntegrityToken`,
      method: 'POST',
      // Identitas gateway berasal dari proyek hkbp-superapp-prod; kuota & tautan Play memakai apakabar-hkbp.
      headers: { 'x-goog-user-project': PROYEK_PLAY },
      data: { integrity_token: token },
    })
    const p = r.data.tokenPayloadExternal ?? {}
    const rinci = p.requestDetails ?? {}
    if (rinci.requestPackageName !== PAKET) return { lolos: false, alasan: `paket ${rinci.requestPackageName}` }
    if (tanpaPad(rinci.nonce ?? '') !== tanpaPad(tantangan)) return { lolos: false, alasan: 'nonce tidak cocok' }
    if (Math.abs(Date.now() - Number(rinci.timestampMillis ?? 0)) > UMUR_TANTANGAN_MS) return { lolos: false, alasan: 'token kedaluwarsa' }
    const perangkat = p.deviceIntegrity?.deviceRecognitionVerdict ?? []
    if (!perangkat.includes('MEETS_DEVICE_INTEGRITY')) return { lolos: false, alasan: `perangkat [${perangkat.join(',') || 'kosong'}]` }
    const aplikasi = p.appIntegrity?.appRecognitionVerdict ?? 'UNEVALUATED'
    if (aplikasi !== 'PLAY_RECOGNIZED') {
      if (HARUS_PLAY) return { lolos: false, alasan: `aplikasi ${aplikasi}` }
      this.log.warn(`Aplikasi Android bukan dari Play (${aplikasi}); diizinkan karena INTEGRITAS_HARUS_PLAY mati`)
    }
    return { lolos: true, alasan: `play ${perangkat.join(',')} ${aplikasi}` }
  }

  private async periksaApple(b: Extract<BuktiIntegritas, { platform: 'ios' }>): Promise<HasilIntegritas> {
    const hasil = await verifyAttestation({
      attestation: Buffer.from(b.attestation, 'base64'),
      challenge: b.tantangan,
      keyId: b.keyId,
      bundleIdentifier: PAKET,
      teamIdentifier: TIM_APPLE,
      allowDevelopmentEnvironment: false,
    })
    return { lolos: true, alasan: `appattest ${hasil.environment}` }
  }

  /**
   * Dipakai saat login / perpanjangan sesi. Mode wajib: melempar 403 bila tidak lolos (kecuali `bebas`, mis. akun uji peninjau).
   * Mengembalikan true bila bukti lolos (agar waktu pemeriksaan dicatat).
   */
  async tegakkan(bukti: BuktiIntegritas | null | undefined, konteks: string, bebas = false): Promise<boolean> {
    if (MODE_INTEGRITAS === 'mati') return false
    const h = await this.periksa(bukti)
    if (h.lolos) return true
    if (bukti) this.log.warn(`Tidak lolos (${konteks}): ${h.alasan}`)
    if (MODE_INTEGRITAS === 'wajib' && !bebas) throw new ForbiddenException(PESAN_GAGAL_INTEGRITAS)
    return false
  }
}
