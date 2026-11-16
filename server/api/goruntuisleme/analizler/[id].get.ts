// GET /api/goruntuisleme/analizler/:id — tek analizin tam kaydı (geçişler, alanlar, ayarlar dahil).

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) {
    throw createError({ statusCode: 400, statusMessage: 'Geçersiz id.' })
  }

  const { data, error } = await useSupabaseGoruntu()
    .from('gi_analyses')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) throw goruntuDbHatasi(error)
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Kayıt bulunamadı.' })
  return data
})
