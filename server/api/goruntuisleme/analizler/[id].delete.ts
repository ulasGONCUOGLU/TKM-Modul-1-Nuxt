// DELETE /api/goruntuisleme/analizler/:id — kaydı kalıcı olarak siler.

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id < 1) {
    throw createError({ statusCode: 400, statusMessage: 'Geçersiz id.' })
  }

  const { data, error } = await useSupabaseGoruntu()
    .from('gi_analyses')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) throw goruntuDbHatasi(error)
  if (!data?.length) throw createError({ statusCode: 404, statusMessage: 'Kayıt bulunamadı.' })
  setResponseStatus(event, 204)
  return null
})
