import * as LocalAuthentication from 'expo-local-authentication'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Pressable, Text, View } from 'react-native'
import Signal from '../modules/signal-protocol/src'
import { Logo, Wordmark } from './logo'

const KUNCI = 'biometrik'
/** Aplikasi dikunci lagi bila ditinggalkan lebih lama dari ini. */
const JEDA_KUNCI_MS = 30_000

type Pendengar = (aktif: boolean) => void
const pendengar = new Set<Pendengar>()

export async function biometrikAktif() {
  return (await Signal.baca(KUNCI).catch(() => null)) === '1'
}

/**
 * Apakah perangkat dapat memverifikasi pemiliknya: sidik jari/wajah, atau bila tidak ada, PIN/pola/kata sandi layar HP.
 * Pada HP tanpa biometrik, verifikasi otomatis memakai kunci layar HP (disableDeviceFallback: false).
 */
export async function biometrikTersedia(): Promise<{ ada: boolean; alasan?: string; nama: string }> {
  const [tingkat, jenis] = await Promise.all([
    LocalAuthentication.getEnrolledLevelAsync(),
    LocalAuthentication.supportedAuthenticationTypesAsync(),
  ])
  const S = LocalAuthentication.SecurityLevel
  if (tingkat === S.NONE) {
    return { ada: false, nama: 'kunci layar', alasan: 'HP ini belum memakai kunci layar. Atur dulu sidik jari, PIN, pola, atau kata sandi layar di pengaturan HP.' }
  }
  if (tingkat === S.SECRET) return { ada: true, nama: 'PIN, pola, atau kata sandi layar' }
  return { ada: true, nama: jenis.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'pengenalan wajah' : 'sidik jari' }
}

export async function verifikasiBiometrik(pesan = 'Buka ApaKabaR') {
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: pesan, cancelLabel: 'Batal', disableDeviceFallback: false })
  return r.success
}

/** Menyalakan/mematikan kunci biometrik; menyalakan wajib lolos verifikasi dulu. */
export async function aturBiometrik(aktif: boolean): Promise<string | null> {
  if (aktif) {
    const t = await biometrikTersedia()
    if (!t.ada) return t.alasan ?? 'Biometrik tidak tersedia'
    if (!(await verifikasiBiometrik('Konfirmasi untuk menyalakan kunci biometrik'))) return 'Verifikasi dibatalkan'
  }
  await Signal.simpan(KUNCI, aktif ? '1' : '0')
  pendengar.forEach(f => f(aktif))
  return null
}

export function useBiometrikAktif() {
  const [aktif, setAktif] = useState(false)
  useEffect(() => {
    biometrikAktif().then(setAktif)
    pendengar.add(setAktif)
    return () => { pendengar.delete(setAktif) }
  }, [])
  return aktif
}

/**
 * Penutup layar saat aplikasi dibuka atau kembali setelah ditinggal lebih dari 30 detik, bila kunci biometrik menyala.
 * Isi aplikasi tetap dirender di bawahnya (pesan masuk tetap diproses), tetapi tertutup sampai pengguna lolos verifikasi.
 */
export function GerbangBiometrik() {
  const aktif = useBiometrikAktif()
  const [terkunci, setTerkunci] = useState(true)
  const [siap, setSiap] = useState(false)
  const keluarPada = useRef<number | null>(null)
  const sedang = useRef(false)

  const buka = useCallback(async () => {
    if (sedang.current) return
    sedang.current = true
    try { if (await verifikasiBiometrik()) setTerkunci(false) } finally { sedang.current = false }
  }, [])

  useEffect(() => {
    biometrikAktif().then(a => { setSiap(true); if (a) buka(); else setTerkunci(false) })
  }, [buka])

  useEffect(() => {
    const l = AppState.addEventListener('change', st => {
      if (st === 'background') keluarPada.current = Date.now()
      if (st === 'active' && keluarPada.current && Date.now() - keluarPada.current > JEDA_KUNCI_MS) {
        keluarPada.current = null
        biometrikAktif().then(a => { if (a) { setTerkunci(true); buka() } })
      }
    })
    return () => l.remove()
  }, [buka])

  if (!siap || !aktif || !terkunci) return null
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#F2F5F9', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 30 }}>
      <Logo ukuran={92} />
      <Wordmark tinggi={36} varian="gelap" />
      <Text style={{ color: '#667781', textAlign: 'center', marginTop: 6 }}>ApaKabaR terkunci</Text>
      <Pressable onPress={buka} style={({ pressed }) => ({ backgroundColor: pressed ? '#0A4478' : '#0B4F8A', borderRadius: 24, paddingVertical: 13, paddingHorizontal: 28, marginTop: 6 })}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Buka kunci</Text>
      </Pressable>
    </View>
  )
}
