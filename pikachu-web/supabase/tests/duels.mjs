import fs from 'node:fs'
import assert from 'node:assert/strict'

export async function testDuels(db, login, query, a, b, c) {
  await db.exec('reset role')
  await db.exec(fs.readFileSync(new URL('../migrations/202612250002_duels.sql', import.meta.url),'utf8'))
  const play = async (op, code='', n=0) =>
    (await query("select duel_play('"+op+"','"+code+"',"+n+",'') as r"))[0].r
  async function admin(sql) {
    await db.exec('reset role')
    return query(sql)
  }
  async function start(age=10) {
    await login(a)
    const room=await play('match')
    await login(b)
    assert.equal((await play('match')).code,room.code)
    await admin("update duels set starts=now()-interval '"+age+" seconds', seen_a=now(),seen_b=now() where code='"+room.code+"'")
    return room.code
  }
  const send = async(code,user,n=32) => (await admin(
    "select duel_submit('"+code+"','"+user+"',"+n+",100,'Tester',"+(n===32?8000:120000)+") as r"))[0].r
  let code=await start()
  await login(c)
  assert.equal((await query('select * from duels')).length,0)
  await assert.rejects(play('read',code))
  await login(a)
  await assert.rejects(query("select duel_submit('"+code+"','"+a+"',32,100,'Tester',8000)"))
  await assert.rejects(query("update duels set winner='draw'"))
  assert.equal((await play('read',code,32)).winner,null)
  assert.equal((await send(code,b)).winner,null)
  await admin("update duels set first_at=now()-interval '301 milliseconds' where code='"+code+"'")
  assert.equal((await send(code,a)).winner,b)
  await login(a)
  assert.equal((await play('leave',code)).winner,b)
  assert.equal((await play('again',code)).next_code,null)
  await login(b)
  const next=(await play('again',code)).next_code
  assert(next && next!==code)
  assert.equal((await play('again',code)).next_code,next)
  await login(a)
  assert.equal((await play('read',next)).guest,b)
  assert.equal((await play('leave',next)).winner,b)
  code=await start()
  await send(code,a)
  assert.equal((await send(code,b)).winner,'draw')
  code=await start(121)
  await login(a)
  await play('read',code,31)
  await send(code,a,10)
  const timed=await send(code,b,15)
  assert.equal(timed.winner,b)
  assert.equal(timed.a,10)
  code=await start(122)
  await send(code,a,10)
  assert.equal((await send(code,b,10)).winner,'draw')
  code=await start(25)
  await admin("update duels set seen_b=now()-interval '16 seconds' where code='"+code+"'")
  await login(a)
  assert.equal((await play('read',code)).winner,a)
  console.log('PASS duel isolation, finish, draw, timeout, forfeit, disconnect and rematch')
}
