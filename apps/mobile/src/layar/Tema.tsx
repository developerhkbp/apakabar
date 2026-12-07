import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native'
import { s, warna as permukaan } from '../gaya'
import { CONTOH_PESAN, HiasanLatar, HiasanTema, KELOMPOK_TEMA, TEMA, temaMusim, type Tema } from '../tema'
import { TombolKembali } from '../ui'

/** Gelembung pesan kecil dengan ekor, untuk pratinjau. */
function Gelembung({ keluar, warna, lebar, tinggi, radius, teks, ukuranTeks, warnaTeks }: {
  keluar: boolean; warna: string; lebar: number | `${number}%`; tinggi?: number; radius: number
  teks?: string; ukuranTeks?: number; warnaTeks?: string
}) {
  const ekor = Math.max(5, radius * 0.7)
  return (
    <View style={{ alignSelf: keluar ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
      <View style={{ width: teks ? undefined : lebar, height: tinggi, borderRadius: radius, backgroundColor: warna, paddingHorizontal: teks ? 12 : 0, paddingVertical: teks ? 8 : 0 }}>
        {teks ? <Text style={{ fontSize: ukuranTeks, color: warnaTeks, lineHeight: (ukuranTeks ?? 14) * 1.35 }}>{teks}</Text> : null}
      </View>
      <View style={{
        position: 'absolute', bottom: 0, [keluar ? 'right' : 'left']: -ekor * 0.35,
        width: ekor, height: ekor, backgroundColor: warna, borderRadius: 2,
        transform: [{ rotate: keluar ? '-35deg' : '35deg' }],
      }} />
    </View>
  )
}

/** Kartu pratinjau bergaya layar ponsel: latar percakapan, hiasan tema, dan dua gelembung. */
function KartuTema({ t, aktif, pilih }: { t: Tema; aktif: boolean; pilih: () => void }) {
  const w = TEMA[t]
  return (
    <Pressable onPress={pilih} accessibilityRole="radio" accessibilityState={{ checked: aktif }} accessibilityLabel={`Tema ${w.nama}`}
      style={({ pressed }) => ({ alignItems: 'center', gap: 8, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ padding: 3, borderRadius: 20, borderWidth: 2.5, borderColor: aktif ? permukaan().teks : 'transparent' }}>
        <View style={{ width: 104, height: 184, borderRadius: 15, overflow: 'hidden', backgroundColor: w.ruang }}>
          <HiasanLatar tema={t} skala={0.55} />
          <View style={{ height: 24, backgroundColor: w.header, overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: 9, top: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.75)' }} />
            <View style={{ position: 'absolute', left: 22, top: 10, width: 34, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.75)' }} />
          </View>
          <View style={{ flex: 1, paddingHorizontal: 10, paddingTop: 22, gap: 12 }}>
            <Gelembung keluar={false} warna={w.masuk} lebar={56} tinggi={22} radius={11} />
            <Gelembung keluar warna={w.gelembung} lebar={58} tinggi={22} radius={11} />
            <View style={{ alignSelf: 'flex-end', width: 12, height: 5, borderRadius: 3, backgroundColor: w.aksen, marginTop: -6 }} />
          </View>
          <View style={{ height: 22, backgroundColor: w.bilahKetik, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 5 }}>
            <View style={{ flex: 1, height: 11, borderRadius: 6, backgroundColor: w.kolom }} />
            <View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: w.aksen }} />
          </View>
          {aktif ? (
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 34, alignItems: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 3 }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#111' }}>✓</Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>
      <Text style={{ fontSize: 13, fontWeight: aktif ? '800' : '600', color: aktif ? permukaan().teks : permukaan().teksPudar }}>{w.nama}</Text>
    </Pressable>
  )
}

/** Pratinjau besar tema yang sedang dipakai: header beranda, percakapan contoh, dan bilah ketik. */
function PratinjauBesar({ t }: { t: Tema }) {
  const w = TEMA[t]
  const [masuk, keluar] = CONTOH_PESAN[t]
  return (
    <View style={{ marginHorizontal: 16, marginTop: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: w.ruang, borderWidth: 1, borderColor: permukaan().garis }}>
      <View style={{ height: 78, backgroundColor: w.header, overflow: 'hidden', justifyContent: 'flex-end' }}>
        <HiasanTema tema={t} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 18 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: w.aksenMuda, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontWeight: '800', color: w.aksenTua }}>NHK</Text>
          </View>
          <View>
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 15 }}>Naposobulung Huria</Text>
            <Text style={{ color: w.subjudul, fontSize: 12 }}>24 anggota</Text>
          </View>
        </View>
      </View>
      <View style={{ minHeight: 150, paddingHorizontal: 14, paddingVertical: 18, gap: 14 }}>
        <HiasanLatar tema={t} skala={0.9} />
        <Gelembung keluar={false} warna={w.masuk} lebar="60%" radius={14} teks={masuk} ukuranTeks={14} warnaTeks={w.teks} />
        <Gelembung keluar warna={w.gelembung} lebar="60%" radius={14} teks={keluar} ukuranTeks={14} warnaTeks={w.gelap ? '#EAF2FA' : '#1F2A33'} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: w.bilahKetik }}>
        <View style={{ flex: 1, height: 36, borderRadius: 18, backgroundColor: w.kolom, justifyContent: 'center', paddingHorizontal: 14 }}>
          <Text style={{ color: w.teksPudar, fontSize: 14 }}>Ketik pesan</Text>
        </View>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: w.aksen, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginLeft: 2 }}>➤</Text>
        </View>
      </View>
    </View>
  )
}

export function LayarTema({ tema, ubahTema, kembali }: { tema: Tema; ubahTema: (t: Tema) => void; kembali: () => void }) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { kembali(); return true })
    return () => sub.remove()
  }, [kembali])
  const musim = temaMusim()
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <Text style={s.judul}>Tema Obrolan</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <PratinjauBesar t={tema} />
        <View style={{ alignItems: 'center', marginTop: 12, paddingHorizontal: 24 }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: permukaan().teks }}>{TEMA[tema].nama}</Text>
          <Text style={{ fontSize: 13, color: permukaan().teksPudar, marginTop: 2, textAlign: 'center' }}>{TEMA[tema].urai}</Text>
        </View>
        {KELOMPOK_TEMA.map(k => (
          <View key={k.judul} style={{ marginTop: 22 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: permukaan().teksPudar, marginLeft: 22, marginBottom: 10 }}>{k.judul}</Text>
            <View style={{ marginHorizontal: 12, borderRadius: 24, backgroundColor: permukaan().kartu, paddingVertical: 14 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 12 }}>
                {k.isi.map(t => (
                  <View key={t}>
                    <KartuTema t={t} aktif={t === tema} pilih={() => ubahTema(t)} />
                    {t === musim && t !== 'standar' ? (
                      <View style={{ position: 'absolute', top: 10, right: 10, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.45)' }}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>SEKARANG</Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        ))}
        <Text style={{ fontSize: 12, color: permukaan().teksPudar, marginTop: 18, marginHorizontal: 24, lineHeight: 18, textAlign: 'center' }}>
          Bila belum memilih, tema mengikuti kalender gereja: Natal pada Desember sampai Epifania, Paskah dari Minggu Palmarum sampai Pentakosta.
        </Text>
      </ScrollView>
    </View>
  )
}
