// Yol kapamada izlenen ilçeler (runtimeConfig.public.yolKapamaIlceler).
//
// Python tüm ilçelerin kayıtlarını DB'ye yazar ama yalnızca izlenen ilçeleri AI'ya
// ve konum bulmaya gönderir. Diğer ilçelerin kayıtları konumsuz kalacağı için ekranda
// gösterilmez. İlçesi okunamayan kayıtlar (boş hücre) Python'daki gibi gösterilir.

import type { Closure } from '~/types/closure'

// Python'daki baslik_norm ile aynı: Türkçe harfleri ASCII'ye indirip büyütür
function ilceNorm(text: string): string {
  const tablo: Record<string, string> = { İ: 'I', ı: 'I', Ş: 'S', ş: 'S', Ğ: 'G', ğ: 'G', Ü: 'U', ü: 'U', Ö: 'O', ö: 'O', Ç: 'C', ç: 'C' }
  return text
    .replace(/[İıŞşĞğÜüÖöÇç]/g, (h) => tablo[h] ?? h)
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
}

export function useIzlenenIlce() {
  const deger = String(useRuntimeConfig().public.yolKapamaIlceler || 'Merkezefendi,Pamukkale')
  const liste = deger.split(',').map((i) => i.trim()).filter(Boolean)
  const hepsi = liste.includes('*')
  const kume = new Set(liste.map(ilceNorm))

  const izleniyorMu = (c: Pick<Closure, 'ilce'>): boolean => hepsi || !c.ilce || kume.has(ilceNorm(c.ilce))

  return { liste, izleniyorMu }
}
