import { Linking, Text } from 'react-native'

const POLA = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi

const POLA_SEBUTAN = /(@[A-Za-z0-9._]+)/g

/** Sebutan yang dikenali di percakapan ini: `kenal` = username/alias yang ada, `saya` = yang tertuju kepada saya. */
export type SorotSebutan = { kenal: Set<string>; saya: Set<string>; warna?: string }

/** Potongan teks biasa dengan @sebutan yang dikenali ditebalkan (sebutan kepada saya diberi latar). */
function TeksSebutan({ teks, sorot, k }: { teks: string; sorot?: SorotSebutan; k: number }) {
  if (!sorot || !teks.includes('@')) return <>{teks}</>
  const bagian = teks.split(POLA_SEBUTAN)
  return (
    <>
      {bagian.map((b, i) => {
        if (i % 2 === 0) return b
        const m = /\.+$/.exec(b)
        const kata = m ? b.slice(0, b.length - m[0].length) : b
        const u = kata.slice(1).toLowerCase()
        // sebutan harus berdiri sendiri (bukan bagian alamat surel seperti nama@contoh.id)
        const sebelum = bagian[i - 1]
        if (!sorot.kenal.has(u) || (sebelum && /[A-Za-z0-9]$/.test(sebelum))) return b
        const kesaya = sorot.saya.has(u)
        return (
          <Text key={`s${k}-${i}`}>
            <Text style={{ fontWeight: '700', color: sorot.warna ?? '#0B57D0', backgroundColor: kesaya ? 'rgba(25,118,210,0.14)' : undefined }}>{kata}</Text>
            {m ? m[0] : ''}
          </Text>
        )
      })}
    </>
  )
}

/** Pecah teks menjadi potongan biasa dan tautan; tanda baca di ujung tautan dikembalikan ke teks biasa. */
export function TeksBertautan({ teks, warna = '#0B57D0', sorot }: { teks: string; warna?: string; sorot?: SorotSebutan }) {
  const bagian = teks.split(POLA)
  return (
    <>
      {bagian.map((b, i) => {
        if (i % 2 === 0) return <TeksSebutan key={`t${i}`} teks={b} sorot={sorot} k={i} />
        const m = /[).,;:!?'"\]]+$/.exec(b)
        const url = m ? b.slice(0, b.length - m[0].length) : b
        const sisa = m ? m[0] : ''
        const buka = () => Linking.openURL(/^https?:\/\//i.test(url) ? url : `https://${url}`).catch(() => {})
        return (
          <Text key={i}>
            <Text onPress={buka} style={{ color: warna, textDecorationLine: 'underline' }}>{url}</Text>
            {sisa}
          </Text>
        )
      })}
    </>
  )
}
