import { useEffect, useRef } from 'react'
import { Animated, Easing, Text, View } from 'react-native'
import type { Pesan } from './server'
import { ABU } from './gaya'

/**
 * Keadaan kirim pesan saya yang belum sampai server:
 * - 'mengirim'  : sudah tampil, sedang dienkripsi/dikirim (atau menunggu konfirmasi server)
 * - 'menunggu'  : jaringan putus; dikirim ulang otomatis begitu tersambung
 * null = sudah terkirim (atau pesan orang lain / gagal ditolak server).
 */
export function keadaanKirim(p: Pesan): 'mengirim' | 'menunggu' | null {
  if (!p.saya || p.dihapus || p.terima || p.baca) return null
  if (p.status === 'mengirim') return 'mengirim'
  // Sudah dilepas ke server tapi belum dikonfirmasi: putaran sebentar, lalu jam diam (jangan berputar terus selamanya)
  if (p.status === 'dikirim') return Date.now() - p.waktu < 60_000 ? 'mengirim' : 'menunggu'
  if (p.status === 'gagal' && p.gagalJaringan) return 'menunggu'
  return null
}

/** Putaran kecil (busur berputar) sebagai tanda pesan sedang dikirim. */
export function PutaranKecil({ ukuran = 11, warna = ABU }: { ukuran?: number; warna?: string }) {
  const putar = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const a = Animated.loop(Animated.timing(putar, { toValue: 1, duration: 850, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [putar])
  const rotate = putar.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  return (
    <Animated.View
      style={{ width: ukuran, height: ukuran, borderRadius: ukuran / 2, borderWidth: 1.6, borderColor: warna, borderTopColor: 'transparent', transform: [{ rotate }] }}
    />
  )
}

/** Jam kecil (lingkaran + dua jarum) sebagai tanda pesan menunggu jaringan. */
export function JamKecil({ ukuran = 11, warna = ABU }: { ukuran?: number; warna?: string }) {
  const tebal = 1.4
  const dalam = ukuran - tebal * 2
  const tengah = dalam / 2
  return (
    <View style={{ width: ukuran, height: ukuran, borderRadius: ukuran / 2, borderWidth: tebal, borderColor: warna }}>
      <View style={{ position: 'absolute', left: tengah - tebal / 2, top: dalam * 0.16, width: tebal, height: tengah - dalam * 0.16 + tebal / 2, borderRadius: 1, backgroundColor: warna }} />
      <View style={{ position: 'absolute', left: tengah - tebal / 2, top: tengah - tebal / 2, width: dalam * 0.36, height: tebal, borderRadius: 1, backgroundColor: warna }} />
    </View>
  )
}

/** Tanda kirim lengkap: ikon + label ("mengirim…" / "menunggu jaringan"). */
export function TandaKirim({ keadaan, ukuranTeks = 11, warna = ABU }: { keadaan: 'mengirim' | 'menunggu'; ukuranTeks?: number; warna?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {keadaan === 'mengirim' ? <PutaranKecil warna={warna} /> : <JamKecil warna={warna} />}
      <Text style={{ fontSize: ukuranTeks, color: warna, fontStyle: 'italic' }}>{keadaan === 'mengirim' ? 'mengirim…' : 'menunggu jaringan'}</Text>
    </View>
  )
}
