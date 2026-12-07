import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, Switch, Text, useWindowDimensions, View } from 'react-native'
import { bisaPasangWidget, jumlahTerpasang, mintaPasangWidget, type JenisWidget } from '../../modules/widget-apakabar/src'
import { s, warna as permukaan } from '../gaya'
import { masaNatal } from '../logo'
import { TEMA, type Tema } from '../tema'
import { TombolKembali } from '../ui'
import { HIASAN_WIDGET, PALET_WIDGET, RONA_INISIAL, aturCuplikanWidget, useCuplikanWidget } from '../widget'

/**
 * Widget layar utama: pratinjau ketiga jenis (digambar dengan View, mengikuti tema), tombol pasang (Android),
 * petunjuk bergambar (iOS), dan pengaturan cuplikan pesan. Dipakai di Pengaturan dan di langkah perkenalan.
 */

export const JENIS_WIDGET: { jenis: JenisWidget; nama: string; urai: string }[] = [
  { jenis: 'kabar', nama: 'Kabar Hari Ini', urai: 'Status terbaru orang-orang, penuh warna. Yang belum Anda lihat tampil lebih dulu.' },
  { jenis: 'boaboa', nama: 'Boaboa', urai: 'Pengumuman resmi terbaru: judul, cuplikan isi, dan tanda Baru.' },
  { jenis: 'obrolan', nama: 'Obrolan', urai: 'Pesan belum dibaca dan obrolan terakhir. Isi pesan tersembunyi kecuali Anda mengizinkannya.' },
]

const logo = () => (masaNatal() ? require('../../assets/icon-natal.png') : require('../../assets/icon.png'))

/**
 * Palet pratinjau = palet widget asli (PALET_WIDGET di src/widget.ts): tema Hitam = malam, selain itu terang.
 * Permukaan datar tanpa kilau; aksen hanya untuk judul, penanda baru, nama kanal, dan tombol tulis.
 */
function palet(tema: Tema) {
  const gelap = !!TEMA[tema].gelap
  const mode = gelap ? 'malam' : 'terang'
  return { ...(PALET_WIDGET[tema] ?? PALET_WIDGET.standar)[mode], gelap, hiasan: HIASAN_WIDGET[tema]?.[mode] ?? [] }
}
type Palet = ReturnType<typeof palet>

/** Hiasan musiman kecil di samping judul: tanda padat berwarna (sama dengan widget). */
function Hiasan({ p }: { p: Palet }) {
  if (!p.hiasan.length) return null
  return (
    <Text style={{ fontSize: 8, letterSpacing: 1.5, marginLeft: 5 }}>
      {p.hiasan.map(([c, w], i) => <Text key={i} style={{ color: w }}>{c}</Text>)}
    </Text>
  )
}

/** Jumlah baru di kepala: titik aksen + "n baru" pudar (tanpa kapsul). */
function Jumlah({ n, p }: { n: number; p: Palet }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 6 }}>
      <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: p.aksen }} />
      <Text style={{ color: p.pudar, fontSize: 10, fontWeight: '600' }}>{n} baru</Text>
    </View>
  )
}

function Kepala({ p, judul, jumlah, tombol }: { p: Palet; judul: string; jumlah?: number; tombol?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 22, marginBottom: 8 }}>
      <Image source={logo()} style={{ width: 16, height: 16, borderRadius: 4 }} />
      <Text style={{ flexShrink: 1, color: p.aksen, fontWeight: '600', fontSize: 12.5, marginLeft: 7 }} numberOfLines={1}>{judul}</Text>
      <Hiasan p={p} />
      <View style={{ flex: 1 }} />
      {jumlah ? <Jumlah n={jumlah} p={p} /> : null}
      {tombol ? (
        // tombol tulis: satu lingkaran aksen padat dengan tanda tambah
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: p.aksen, alignItems: 'center', justifyContent: 'center', marginLeft: 8 }}>
          <Text style={{ color: p.diAksen, fontSize: 15, fontWeight: '700', lineHeight: 17 }}>+</Text>
        </View>
      ) : null}
    </View>
  )
}

const CONTOH_KABAR = [
  { teks: 'Horas! Sehat semua hari ini?', suasana: '😊', nama: 'Inang Rosta', latar: '#0B4F8A', baru: true },
  { teks: 'Latihan koor malam ini jam 7', suasana: '💪', nama: 'Amang Sitorus', latar: '#C62828', baru: true },
  { teks: 'Tuhan memberkati kita semua', suasana: '🙏', nama: 'Ompung Boru', latar: '#1B7F3B', baru: false },
]

function KartuKabar({ k, besar }: { k: (typeof CONTOH_KABAR)[number]; besar?: boolean }) {
  return (
    <View style={{ flex: 1, borderRadius: besar ? 20 : 10, backgroundColor: k.latar, padding: besar ? 12 : 7, overflow: 'hidden', justifyContent: 'space-between' }}>
      {/* warna status apa adanya + selubung datar 10% hitam, sama dengan widget (tanpa kilau/gradasi) */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.1)' }} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ fontSize: besar ? 18 : 12, flex: 1 }}>{k.suasana}</Text>
        {k.baru ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' }} /> : null}
      </View>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: besar ? 16 : 10.5, lineHeight: besar ? 20 : 13 }} numberOfLines={besar ? 4 : 3}>{k.teks}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.95)', fontWeight: '600', fontSize: besar ? 11.5 : 8.5 }} numberOfLines={1}>{k.nama}</Text>
    </View>
  )
}

function PratinjauKabar({ p }: { p: Palet }) {
  return (
    <>
      <Kepala p={p} judul="Kabar Hari Ini" jumlah={CONTOH_KABAR.filter(k => k.baru).length} />
      <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
        {CONTOH_KABAR.map(k => <KartuKabar key={k.nama} k={k} />)}
      </View>
    </>
  )
}

function PratinjauBoaboa({ p }: { p: Palet }) {
  const butir = [
    { kanal: 'Biro Diakonia', waktu: '09.15', judul: 'Jadwal ibadah Natal sektor', isi: 'Ibadah dimulai pukul 18.00 di gereja.', baru: true },
    { kanal: 'Kantor Pusat', waktu: 'Kemarin', judul: 'Rapat pendeta resort', isi: 'Rapat bulanan di kantor pusat.', baru: false },
  ]
  return (
    <>
      <Kepala p={p} judul="Boaboa" jumlah={butir.filter(b => b.baru).length} />
      <View style={{ flex: 1, gap: 7 }}>
        {butir.map((b, i) => (
          <View key={i} style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
            {/* pita tipis: aksen bila baru, garis rambut bila sudah dibaca (tanpa kapsul "BARU") */}
            <View style={{ width: 3, borderRadius: 1.5, backgroundColor: b.baru ? p.aksen : p.garis }} />
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text style={{ flex: 1, color: p.aksen, fontSize: 9.5, fontWeight: '600' }} numberOfLines={1}>{b.kanal}</Text>
                <Text style={{ color: p.pudar, fontSize: 8.5 }}>{b.waktu}</Text>
              </View>
              <Text style={{ color: p.teks, fontWeight: b.baru ? '700' : '500', fontSize: 11.5 }} numberOfLines={1}>{b.judul}</Text>
              <Text style={{ color: p.pudar, fontSize: 10 }} numberOfLines={1}>{b.isi}</Text>
            </View>
          </View>
        ))}
      </View>
    </>
  )
}

function PratinjauObrolan({ p, cuplikan }: { p: Palet; cuplikan: boolean }) {
  const baris = [
    { nama: 'Inang Rosta', inisial: 'R', rona: RONA_INISIAL[0], waktu: '14.05', belum: 2, isi: 'Nanti sore jadi ke partangiangan?' },
    { nama: 'Parhalado Sektor 3', inisial: 'P', rona: RONA_INISIAL[1], waktu: '13.40', belum: 1, isi: 'Amang Tua: Jadwal sudah dibagikan' },
    { nama: 'Amang Sitorus', inisial: 'S', rona: RONA_INISIAL[3], waktu: 'Kemarin', belum: 0, isi: 'Anda: Mauliate, Amang' },
  ]
  return (
    <>
      <Kepala p={p} judul="Obrolan" jumlah={baris.reduce((n, b) => n + b.belum, 0)} tombol />
      <View style={{ flex: 1 }}>
        {baris.map((b, i) => (
          <View key={b.nama} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: p.garis }}>
            {/* lingkaran inisial rona redup: terang = muda + huruf tua, gelap = tua + huruf muda */}
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: p.gelap ? b.rona.tua : b.rona.muda, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: p.gelap ? b.rona.muda : b.rona.tua, fontWeight: '600', fontSize: 10.5 }}>{b.inisial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: p.teks, fontWeight: b.belum ? '700' : '500', fontSize: 11 }} numberOfLines={1}>{b.nama}</Text>
              <Text style={{ color: b.belum ? p.teks : p.pudar, fontSize: 9.5 }} numberOfLines={1}>
                {cuplikan ? b.isi : b.belum > 1 ? `${b.belum} pesan baru` : b.belum ? 'Pesan baru' : ' '}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={{ color: b.belum ? p.aksen : p.pudar, fontSize: 8.5, fontWeight: b.belum ? '600' : '400' }}>{b.waktu}</Text>
              {b.belum ? (
                // angka belum dibaca: latar aksen padat
                <View style={{ minWidth: 15, height: 15, borderRadius: 7.5, paddingHorizontal: 4, backgroundColor: p.aksen, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: p.diAksen, fontSize: 9, fontWeight: '700' }}>{b.belum}</Text>
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </>
  )
}

/** Pratinjau satu jenis widget ukuran sedang (rasio ±2,1 : 1), digambar sesuai tema terpilih. */
export function PratinjauWidget({ jenis, tema, lebar, cuplikan = false }: { jenis: JenisWidget; tema: Tema; lebar: number; cuplikan?: boolean }) {
  const p = palet(tema)
  return (
    <View style={{
      width: lebar, height: Math.round(lebar / 2.1), borderRadius: 24, backgroundColor: p.latar, padding: 12, overflow: 'hidden',
      shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3,
      borderWidth: p.gelap ? 1 : 0, borderColor: p.garis,
    }}>
      {jenis === 'kabar' ? <PratinjauKabar p={p} />
        : jenis === 'boaboa' ? <PratinjauBoaboa p={p} />
          : <PratinjauObrolan p={p} cuplikan={cuplikan} />}
    </View>
  )
}

/** Petunjuk bergambar memasang widget di iPhone (tidak ada API untuk memasang dari aplikasi). */
export function LangkahIos({ teks, pudar, aksen, kartu, garis }: { teks: string; pudar: string; aksen: string; kartu: string; garis: string }) {
  const langkah = [
    {
      judul: 'Tekan lama layar utama', urai: 'di tempat kosong sampai ikon bergoyang',
      gambar: (
        <View style={{ width: 30, height: 44, borderRadius: 7, borderWidth: 2, borderColor: aksen, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: aksen, opacity: 0.35 }} />
          <View style={{ position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: aksen }} />
        </View>
      ),
    },
    {
      judul: 'Ketuk tombol +', urai: 'di pojok kiri atas, lalu Edit → Tambah Widget',
      gambar: (
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: aksen, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: '700', marginTop: -2 }}>+</Text>
        </View>
      ),
    },
    {
      judul: 'Cari ApaKabaR', urai: 'pilih Kabar, Boaboa, atau Obrolan, lalu Tambah Widget',
      gambar: <Image source={logo()} style={{ width: 34, height: 34, borderRadius: 9 }} />,
    },
  ]
  return (
    <View style={{ gap: 10 }}>
      {langkah.map((l, i) => (
        <View key={l.judul} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: kartu, borderWidth: 1, borderColor: garis }}>
          <View style={{ width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>{l.gambar}</View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: teks, fontWeight: '700', fontSize: 15 }}>{i + 1}. {l.judul}</Text>
            <Text style={{ color: pudar, fontSize: 13, marginTop: 1 }}>{l.urai}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

async function pasang(jenis: JenisWidget) {
  const ok = await mintaPasangWidget(jenis)
  if (!ok) Alert.alert('Tambahkan widget', 'Peluncur HP ini tidak mendukung pemasangan langsung. Tekan lama layar utama, pilih Widget, lalu cari ApaKabaR.')
}

/** Saklar "Tampilkan cuplikan pesan di widget" (bawaan mati). */
export function SaklarCuplikan({ teks, pudar, aksen }: { teks: string; pudar: string; aksen: string }) {
  const aktif = useCuplikanWidget()
  const ubah = (v: boolean) => {
    if (!v) { aturCuplikanWidget(false); return }
    Alert.alert('Tampilkan isi pesan?', 'Cuplikan pesan terakhir akan terlihat di layar utama oleh siapa pun yang memegang HP ini. Pesan senyap tetap tidak pernah ditampilkan.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Tampilkan', onPress: () => aturCuplikanWidget(true) },
    ])
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, color: teks, fontWeight: '500' }}>Tampilkan cuplikan pesan</Text>
        <Text style={{ fontSize: 13, color: pudar, marginTop: 3, lineHeight: 18 }}>
          {aktif ? 'Isi pesan terakhir tampil di widget Obrolan.' : 'Mati: widget hanya menulis "Pesan baru", tanpa isi.'}
        </Text>
      </View>
      <Switch value={aktif} onValueChange={ubah} trackColor={{ true: aksen }} />
    </View>
  )
}

/** Panel langkah perkenalan "Pasang widget": pilih jenis, pratinjau sesuai tema, lalu pasang (Android) atau petunjuk (iOS). */
export function PanelWidgetPerkenalan({ tema, w, lanjut }: {
  tema: Tema
  w: { teks: string; pudar: string; kartu: string; garis: string; utama: string; utamaMuda: string; gelap: boolean }
  lanjut: () => void
}) {
  const { width } = useWindowDimensions()
  const [jenis, setJenis] = useState<JenisWidget>('kabar')
  const bisa = Platform.OS === 'android' && bisaPasangWidget()
  const cuplikan = useCuplikanWidget()
  const lebar = Math.min(width - 48, 380)
  return (
    <View style={{ marginTop: 22, gap: 16 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {JENIS_WIDGET.map(j => {
          const aktif = j.jenis === jenis
          return (
            <Pressable key={j.jenis} onPress={() => setJenis(j.jenis)} accessibilityRole="tab" accessibilityState={{ selected: aktif }}
              style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: aktif ? w.utama : w.kartu, borderWidth: 1, borderColor: aktif ? w.utama : w.garis }}>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: aktif ? (w.gelap ? '#0B0D10' : '#fff') : w.teks }}>{j.nama}</Text>
            </Pressable>
          )
        })}
      </View>
      <Pressable onPress={() => setJenis(JENIS_WIDGET[(JENIS_WIDGET.findIndex(j => j.jenis === jenis) + 1) % JENIS_WIDGET.length].jenis)} accessibilityLabel="Pratinjau widget, ketuk untuk melihat jenis berikutnya">
        <PratinjauWidget jenis={jenis} tema={tema} lebar={lebar} cuplikan={cuplikan} />
      </Pressable>
      <Text style={{ fontSize: 14, lineHeight: 20, color: w.pudar }}>{JENIS_WIDGET.find(j => j.jenis === jenis)?.urai}</Text>
      {bisa ? (
        <View style={{ gap: 4 }}>
          <Pressable onPress={() => pasang(jenis)} accessibilityRole="button"
            style={({ pressed }) => ({ height: 48, borderRadius: 8, backgroundColor: w.utamaMuda, borderWidth: 1.5, borderColor: w.utama, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
            <Text style={{ fontSize: 15.5, fontWeight: '700', color: w.gelap ? '#fff' : w.utama }}>Tambahkan ke layar utama</Text>
          </Pressable>
          <Pressable onPress={lanjut} hitSlop={6} style={{ alignSelf: 'center', minHeight: 40, justifyContent: 'center' }}>
            <Text style={{ color: w.pudar, fontSize: 14.5 }}>Nanti saja</Text>
          </Pressable>
        </View>
      ) : Platform.OS === 'ios' ? (
        <View style={{ gap: 10 }}>
          <LangkahIos teks={w.teks} pudar={w.pudar} aksen={w.utama} kartu={w.kartu} garis={w.garis} />
          <Pressable onPress={lanjut} hitSlop={6} style={{ alignSelf: 'center', minHeight: 40, justifyContent: 'center' }}>
            <Text style={{ color: w.utama, fontSize: 15, fontWeight: '700' }}>Mengerti</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={{ fontSize: 14, lineHeight: 20, color: w.teks }}>Tekan lama layar utama, pilih Widget, lalu cari ApaKabaR.</Text>
      )}
      <View style={{ padding: 14, borderRadius: 10, backgroundColor: w.kartu, borderWidth: 1, borderColor: w.garis }}>
        <SaklarCuplikan teks={w.teks} pudar={w.pudar} aksen={w.utama} />
      </View>
    </View>
  )
}

/** Halaman Pengaturan → Widget layar utama. */
export function LayarWidget({ tema, kembali }: { tema: Tema; kembali: () => void }) {
  const { width } = useWindowDimensions()
  const lebar = Math.min(width - 48, 380)
  const halaman = width
  const [i, setI] = useState(0)
  const gulir = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null)
  const cuplikan = useCuplikanWidget()
  const bisa = Platform.OS === 'android' && bisaPasangWidget()
  const [terpasang, setTerpasang] = useState<number | null>(null)
  const [sibuk, setSibuk] = useState(false)
  useEffect(() => { jumlahTerpasang().then(n => setTerpasang(n >= 0 ? n : null)) }, [])
  const P = permukaan()
  const t = TEMA[tema]
  const aksen = t.gelap ? t.aksen : t.header
  const j = JENIS_WIDGET[i]

  const ke = (n: number) => { setI(n); gulir.current?.scrollTo({ x: n * halaman, animated: true }) }

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <Text style={s.judul}>Widget layar utama</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ScrollView
          ref={gulir as never}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={e => setI(Math.round(e.nativeEvent.contentOffset.x / halaman))}
          style={{ marginTop: 18 }}
        >
          {JENIS_WIDGET.map(x => (
            <View key={x.jenis} style={{ width: halaman, alignItems: 'center', paddingVertical: 12 }}>
              <PratinjauWidget jenis={x.jenis} tema={tema} lebar={lebar} cuplikan={cuplikan} />
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4 }}>
          {JENIS_WIDGET.map((x, n) => (
            <Pressable key={x.jenis} onPress={() => ke(n)} hitSlop={8} accessibilityLabel={x.nama}>
              <View style={{ width: n === i ? 20 : 7, height: 7, borderRadius: 4, backgroundColor: n === i ? aksen : P.garis }} />
            </Pressable>
          ))}
        </View>
        <View style={{ paddingHorizontal: 24, marginTop: 14, gap: 4 }}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: P.teks }}>{j.nama}</Text>
          <Text style={{ fontSize: 14, lineHeight: 20, color: P.teksPudar }}>{j.urai} Tersedia dalam ukuran kecil, sedang, dan besar.</Text>
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: 16 }}>
          {bisa ? (
            <Pressable
              onPress={async () => { setSibuk(true); try { await pasang(j.jenis) } finally { setSibuk(false) } }}
              accessibilityRole="button"
              style={({ pressed }) => ({ height: 50, borderRadius: 14, backgroundColor: aksen, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.88 : 1 })}
            >
              {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ color: t.gelap ? '#0B0D10' : '#fff', fontSize: 16, fontWeight: '700' }}>Tambahkan {j.nama} ke layar utama</Text>}
            </Pressable>
          ) : Platform.OS === 'ios' ? (
            <LangkahIos teks={P.teks} pudar={P.teksPudar} aksen={aksen} kartu={P.kartu} garis={P.garis} />
          ) : (
            <Text style={{ fontSize: 14, lineHeight: 20, color: P.teks }}>Tekan lama layar utama, pilih Widget, lalu cari ApaKabaR.</Text>
          )}
          {terpasang != null ? (
            <Text style={{ textAlign: 'center', color: P.teksPudar, fontSize: 13, marginTop: 10 }}>
              {terpasang > 0 ? `${terpasang} widget ApaKabaR terpasang di layar utama` : 'Belum ada widget ApaKabaR di layar utama'}
            </Text>
          ) : null}
        </View>

        <Text style={s.seksi}>PRIVASI</Text>
        <View style={s.kartu}>
          <View style={{ paddingVertical: 12, paddingHorizontal: 18 }}>
            <SaklarCuplikan teks={P.teks} pudar={P.teksPudar} aksen={aksen} />
          </View>
          <Info judul="Pesan senyap tidak pernah tampil" isi="Isinya tidak pernah ditulis ke widget, walau cuplikan pesan dinyalakan." />
          <Info judul="Kunci biometrik menyala" isi="Isi pesan tidak ditampilkan di widget meskipun cuplikan dinyalakan. Nama obrolan, jumlah pesan baru, kabar, dan boaboa tetap tampil." />
          <Info judul="Keluar akun" isi="Data widget dihapus dari HP saat Anda keluar." />
        </View>
        <Text style={s.seksi}>TENTANG WIDGET</Text>
        <View style={s.kartu}>
          <Info judul="Diperbarui oleh aplikasi" isi={`Widget diperbarui setiap kali ApaKabaR dibuka atau ditinggalkan. Pesan yang masuk saat aplikasi tertutup baru terhitung setelah aplikasi dibuka.${Platform.OS === 'ios' ? ' Kartu kecil Kabar berganti tiap 20 menit.' : ' Kartu kecil Kabar berganti setiap beberapa detik.'}`} />
          <Info judul="Warna mengikuti tema" isi={`Sekarang: ${t.nama}. Ubah tema di Pengaturan → Tema obrolan.`} />
        </View>
      </ScrollView>
    </View>
  )
}

function Info({ judul, isi }: { judul: string; isi: string }) {
  const P = permukaan()
  return (
    <View style={{ paddingVertical: 12, paddingHorizontal: 18 }}>
      <Text style={{ fontSize: 15.5, color: P.teks, fontWeight: '500' }}>{judul}</Text>
      <Text style={{ fontSize: 13, color: P.teksPudar, marginTop: 3, lineHeight: 18 }}>{isi}</Text>
    </View>
  )
}
