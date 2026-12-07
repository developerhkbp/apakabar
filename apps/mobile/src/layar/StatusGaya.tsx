import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, Text, TextInput, View, type TextStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { adaAksara, keBatak, keLatin } from '../aksara'
import { FONT_BATAK } from '../aksara'
import { gayaAksara } from '../aksara-ui'
import { IkonKirim, IkonPalet, IkonTautan, IkonTutup } from '../ikon'
import { ambilPratinjau } from '../pratinjau'
import type { GayaStatus, HurufStatus, TautanStatus } from '../server'

/** Warna latar status (gaya WhatsApp): kontras cukup untuk teks putih. */
export const LATAR_STATUS = ['#0B4F8A', '#1B7F3B', '#6A1B9A', '#C62828', '#E65100', '#00838F', '#5D4037', '#37474F', '#AD1457', '#283593', '#2E7D32', '#4E342E']
export const LATAR_BAWAAN = LATAR_STATUS[0]
const URUTAN_HURUF: HurufStatus[] = ['biasa', 'serif', 'tebal', 'miring', 'mono']
const NAMA_HURUF: Record<HurufStatus, string> = { biasa: 'Biasa', serif: 'Serif', tebal: 'Tebal', miring: 'Miring', mono: 'Mesin tik' }
const SUASANA = ['😊', '🙏', '💪', '😴', '😔', '🤒']
const MAKS_STATUS = 280

export function gayaHuruf(h?: HurufStatus): TextStyle {
  switch (h) {
    case 'serif': return { fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontWeight: '400' }
    case 'tebal': return { fontWeight: '900' }
    case 'miring': return { fontStyle: 'italic', fontWeight: '500' }
    case 'mono': return { fontFamily: Platform.select({ ios: 'Courier', default: 'monospace' }), fontWeight: '400' }
    default: return { fontWeight: '700' }
  }
}

/** Ukuran huruf menyesuaikan panjang teks, seperti status teks WhatsApp. */
export function ukuranTeksStatus(n: number, kecil = false) {
  const u = n <= 30 ? 34 : n <= 80 ? 28 : n <= 150 ? 23 : n <= 220 ? 20 : 18
  return kecil ? Math.round(u * 0.55) : u
}

/** Kartu pratinjau tautan; diketuk membuka situsnya. */
export function KartuTautan({ t, gelap = true, kecil = false }: { t: TautanStatus; gelap?: boolean; kecil?: boolean }) {
  return (
    <Pressable
      onPress={() => Linking.openURL(t.url).catch(() => Alert.alert('Tautan tidak dapat dibuka', t.url))}
      accessibilityRole="link"
      accessibilityLabel={`Buka tautan ${t.judul}`}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, overflow: 'hidden', alignSelf: 'stretch',
        backgroundColor: gelap ? (pressed ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.28)') : pressed ? '#EEF2F6' : '#F4F7FA',
        padding: kecil ? 6 : 8,
      })}
    >
      {t.gambar ? <Image source={{ uri: t.gambar }} style={{ width: kecil ? 34 : 64, height: kecil ? 34 : 64, borderRadius: 10, backgroundColor: '#0002' }} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: gelap ? '#fff' : '#111B21', fontWeight: '700', fontSize: kecil ? 11 : 14.5 }} numberOfLines={2}>{t.judul}</Text>
        {!kecil && t.deskripsi ? <Text style={{ color: gelap ? 'rgba(255,255,255,0.82)' : '#667781', fontSize: 12.5, marginTop: 2 }} numberOfLines={2}>{t.deskripsi}</Text> : null}
        {!kecil ? <Text style={{ color: gelap ? 'rgba(255,255,255,0.7)' : '#1976D2', fontSize: 12, marginTop: 3 }} numberOfLines={1}>🔗 {t.situs || t.url.replace(/^https?:\/\//, '').split('/')[0]}</Text> : null}
      </View>
    </Pressable>
  )
}

/** Isi status berwarna: teks di tengah dengan huruf pilihan, suasana, dan kartu tautan. */
export function PanelStatus({ teks, suasana, gaya, kecil = false }: { teks: string; suasana?: string | null; gaya?: GayaStatus | null; kecil?: boolean }) {
  const tampilTeks = gaya?.tautan && teks.trim() === gaya.tautan.url ? '' : teks
  // Status beraksara Batak bisa diketuk untuk melihat bacaan Latinnya (dan kembali ke aksara)
  const [latin, setLatin] = useState(false)
  const beraksara = !kecil && adaAksara(tampilTeks)
  const teksTampil = beraksara && latin ? keLatin(tampilTeks) : tampilTeks
  return (
    <View style={{ flex: 1, backgroundColor: gaya?.latar ?? LATAR_BAWAAN, alignItems: 'center', justifyContent: 'center', padding: kecil ? 8 : 26, gap: kecil ? 4 : 18 }}>
      {suasana ? <Text style={{ fontSize: kecil ? 16 : 40 }}>{suasana}</Text> : null}
      {tampilTeks ? (
        <Text
          onPress={beraksara ? () => setLatin(v => !v) : undefined}
          style={[{ color: '#fff', textAlign: 'center', fontSize: ukuranTeksStatus(tampilTeks.length, kecil), lineHeight: ukuranTeksStatus(tampilTeks.length, kecil) * 1.3 }, gayaHuruf(gaya?.huruf), gayaAksara(teksTampil)]}
          numberOfLines={kecil ? 3 : undefined}
        >{teksTampil}</Text>
      ) : null}
      {beraksara ? (
        <Pressable onPress={() => setLatin(v => !v)} hitSlop={10} accessibilityRole="button" style={{ backgroundColor: 'rgba(0,0,0,0.25)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}>
          <Text style={{ color: '#fff', fontSize: 12.5, fontWeight: '700' }}>{latin ? 'Lihat aksara' : 'Lihat bacaan Latin'}</Text>
        </Pressable>
      ) : null}
      {gaya?.tautan ? <KartuTautan t={gaya.tautan} kecil={kecil} /> : null}
    </View>
  )
}

/** Penyusun status layar penuh ala WhatsApp: pilih warna latar, huruf, suasana, dan sisipkan tautan. */
export function PenyusunStatus({ tampil, tutup, simpan }: { tampil: boolean; tutup: () => void; simpan: (teks: string, suasana?: string, gaya?: GayaStatus) => Promise<void> }) {
  const insets = useSafeAreaInsets()
  const [teks, setTeks] = useState('')
  const [suasana, setSuasana] = useState<string | undefined>()
  const [latar, setLatar] = useState(LATAR_BAWAAN)
  const [huruf, setHuruf] = useState<HurufStatus>('biasa')
  const [aksara, setAksara] = useState(false)
  const [pilihWarna, setPilihWarna] = useState(false)
  const [tautan, setTautan] = useState<TautanStatus | null>(null)
  const [isiTautan, setIsiTautan] = useState<string | null>(null)
  const [memuatTautan, setMemuatTautan] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  useEffect(() => {
    if (tampil) {
      setTeks(''); setSuasana(undefined); setAksara(false); setTautan(null); setIsiTautan(null); setHuruf('biasa')
      setLatar(LATAR_STATUS[Math.floor(Math.random() * LATAR_STATUS.length)])
    }
  }, [tampil])

  const isi = aksara ? keBatak(teks.trim()) : teks.trim()
  const bisaKirim = !!(isi || tautan) && !sibuk
  const kirim = async () => {
    if (!bisaKirim) return
    if (isi.length > MAKS_STATUS) { Alert.alert('Status terlalu panjang', `Maksimal ${MAKS_STATUS} karakter.`); return }
    setSibuk(true)
    try {
      await simpan(isi || tautan!.url, suasana, { latar, huruf, ...(tautan ? { tautan } : {}) })
      tutup()
    } catch (e) { Alert.alert('Status gagal dibagikan', (e as Error).message || 'Periksa koneksi lalu coba lagi.') } finally { setSibuk(false) }
  }
  const pasangTautan = async () => {
    let url = (isiTautan ?? '').trim()
    if (!url) { setIsiTautan(null); return }
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`
    if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url)) { Alert.alert('Alamat tautan belum benar'); return }
    setMemuatTautan(true)
    try {
      const p = await ambilPratinjau(url, { alamatGambar: true }).catch(() => undefined)
      setTautan({ url, judul: p?.judul || url, deskripsi: p?.deskripsi, situs: p?.situs, gambar: p?.gambar })
      setIsiTautan(null)
    } finally { setMemuatTautan(false) }
  }
  const ukuran = ukuranTeksStatus((aksara ? keBatak(teks) : teks).length || 20)
  const tombol = (label: string, onPress: () => void, isiTombol: ReactNode, aktif = false) => (
    <Pressable key={label} onPress={onPress} accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => ({
        width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
        backgroundColor: aktif ? 'rgba(255,255,255,0.3)' : pressed ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.2)',
        borderWidth: 1.5, borderColor: aktif ? '#fff' : 'transparent',
      })}>
      {isiTombol}
    </Pressable>
  )

  return (
    <Modal visible={tampil} animationType="slide" onRequestClose={tutup} statusBarTranslucent>
      {/* 'padding' juga di Android: aplikasi edge-to-edge, jendela Modal tidak mengecil sendiri saat keyboard muncul */}
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: latar }} behavior="padding">
        {/* bilah atas: tutup, aksara, huruf, warna, tautan */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: insets.top + 10, paddingHorizontal: 14 }}>
          {tombol('Tutup', tutup, <IkonTutup ukuran={21} />)}
          <View style={{ flex: 1 }} />
          {tombol('Tulis dengan aksara Batak', () => setAksara(v => !v), <Text style={{ fontFamily: FONT_BATAK, fontSize: 20, color: '#fff' }}>{'ᯅ'}</Text>, aksara)}
          {tombol(`Huruf: ${NAMA_HURUF[huruf]}`, () => setHuruf(URUTAN_HURUF[(URUTAN_HURUF.indexOf(huruf) + 1) % URUTAN_HURUF.length]),
            <Text style={[{ color: '#fff', fontSize: 17 }, gayaHuruf(huruf)]}>Aa</Text>)}
          {tombol('Warna latar', () => setPilihWarna(v => !v), <IkonPalet ukuran={22} />, pilihWarna)}
          {tombol('Sisipkan tautan', () => setIsiTautan(tautan?.url ?? 'https://'), <IkonTautan ukuran={21} />, !!tautan)}
        </View>
        {pilihWarna ? (
          // deretan warna latar: ketuk untuk memilih langsung
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingHorizontal: 24, marginTop: 12 }}>
            {LATAR_STATUS.map(w => (
              <Pressable key={w} onPress={() => setLatar(w)} accessibilityLabel="Pilih warna latar" accessibilityState={{ selected: w === latar }} hitSlop={4}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: w, borderWidth: w === latar ? 3 : 1.5, borderColor: w === latar ? '#fff' : 'rgba(255,255,255,0.55)' }} />
            ))}
          </View>
        ) : (
          <Text style={{ color: 'rgba(255,255,255,0.75)', textAlign: 'center', fontSize: 12, marginTop: 8 }}>Huruf: {NAMA_HURUF[huruf]}{aksara ? ' · aksara Batak' : ''}</Text>
        )}

        {/* teks di tengah */}
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 22, gap: 16 }}>
          <TextInput
            value={teks}
            onChangeText={setTeks}
            maxLength={MAKS_STATUS}
            multiline
            autoFocus
            placeholder={aksara ? 'Ketik huruf Latin…' : 'Apa KabaR Anda hari ini?'}
            placeholderTextColor="rgba(255,255,255,0.6)"
            selectionColor="#fff"
            style={[{ color: '#fff', textAlign: 'center', fontSize: ukuran, lineHeight: ukuran * 1.3, maxHeight: 340, padding: 0 }, gayaHuruf(huruf)]}
          />
          {aksara && teks.trim() ? <Text style={[{ color: '#fff', textAlign: 'center', fontSize: 22, lineHeight: 32 }, gayaAksara(keBatak(teks))]}>{keBatak(teks)}</Text> : null}
          {tautan ? (
            <View style={{ gap: 6 }}>
              <KartuTautan t={tautan} />
              <Pressable onPress={() => setTautan(null)} style={{ alignSelf: 'center' }} hitSlop={8}><Text style={{ color: 'rgba(255,255,255,0.85)', fontWeight: '700' }}>Hapus tautan</Text></Pressable>
            </View>
          ) : null}
        </View>

        {isiTautan !== null ? (
          <View style={{ marginHorizontal: 14, marginBottom: 10, backgroundColor: '#fff', borderRadius: 16, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextInput
              value={isiTautan}
              onChangeText={setIsiTautan}
              autoFocus
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://…"
              onSubmitEditing={pasangTautan}
              style={{ flex: 1, fontSize: 15, color: '#111B21', paddingVertical: 6 }}
            />
            {memuatTautan ? <ActivityIndicator color={latar} /> : (
              <Pressable onPress={pasangTautan} style={{ backgroundColor: latar, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>Pasang</Text>
              </Pressable>
            )}
            <Pressable onPress={() => setIsiTautan(null)} hitSlop={8}><Text style={{ color: '#667781', fontSize: 16 }}>✕</Text></Pressable>
          </View>
        ) : null}

        {/* bilah bawah: suasana + kirim */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingTop: 8, paddingBottom: insets.bottom + 12, backgroundColor: 'rgba(0,0,0,0.18)' }}>
          {SUASANA.map(e => (
            <Pressable key={e} onPress={() => setSuasana(suasana === e ? undefined : e)} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: suasana === e ? 'rgba(255,255,255,0.45)' : 'transparent' }}>
              <Text style={{ fontSize: 20 }}>{e}</Text>
            </Pressable>
          ))}
          <View style={{ flex: 1 }} />
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>{isi.length}/{MAKS_STATUS}</Text>
          <Pressable
            onPress={kirim}
            disabled={!bisaKirim}
            accessibilityLabel="Bagikan status"
            style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', opacity: bisaKirim ? 1 : 0.5 }}
          >
            {sibuk ? <ActivityIndicator color={latar} /> : <View style={{ marginLeft: -2, marginTop: 2 }}><IkonKirim ukuran={24} warna={latar} dasar="#fff" /></View>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
