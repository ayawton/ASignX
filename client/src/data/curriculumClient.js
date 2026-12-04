/** Backend adapter for the approved learner player. Pass the existing authenticated
 * api function and a distinct registered/guest identity. This never grades locally.
 */
export function createCurriculumClient({ request, identity, storage, uuid = () => crypto.randomUUID() }) {
 if (!identity) throw new Error('A learner session is required.')
 const prefix = `asignx:curriculum-pending:${identity}:`
 const pending = new Map()
 function read(key) {
  const raw = storage?.getItem(prefix + key)
  return raw ? JSON.parse(raw) : pending.get(key)
 }
 function write(key, value) {
  if (storage) storage.setItem(prefix + key, JSON.stringify(value))
  pending.set(key, value)
 }
 function clear(key) { storage?.removeItem(prefix + key); pending.delete(key) }
 async function mutation(key, path, make, same) {
  let body = read(key)
  if (body && !same(body)) throw new Error('Retry or recover the pending submission first.')
  if (!body) { body = make(); write(key, body) }
  const result = await request(path, { method: 'POST', body: JSON.stringify(body) })
  clear(key)
  return result
 }
 return {
  course: id => request(`/me/curriculum/courses/${id}`),
  lesson: id => request(`/me/curriculum/lessons/${id}`),
  run: id => request(`/me/curriculum/runs/${id}`),
  start: id => mutation(`start:${id}`, `/me/curriculum/sessions/${id}/start`, () => ({ start_id: uuid() }), () => true),
  material: id => mutation(`material:${id}`, `/me/curriculum/lessons/${id}/material`, () => ({start_id:uuid()}),()=>true),
  answer: (run, answer) => mutation(`answer:${run.id}`, `/me/curriculum/runs/${run.id}/answer`,
   () => ({ submission_id: uuid(), question_id: run.question.id, version: run.version, answer }),
   body => body.question_id === run.question.id && body.version === run.version && JSON.stringify(body.answer) === JSON.stringify(answer)),
  continue: run => request(`/me/curriculum/runs/${run.id}/continue`, { method: 'POST', body: JSON.stringify({ version: run.version }) }),
  pendingAnswer: id => read(`answer:${id}`) ?? null,
  retryAnswer: async id => {
   const body=read(`answer:${id}`)
   if(!body)throw new Error('No pending answer to retry.')
   const result=await request(`/me/curriculum/runs/${id}/answer`,{method:'POST',body:JSON.stringify(body)})
   clear(`answer:${id}`)
   return result
  },
 }
}
