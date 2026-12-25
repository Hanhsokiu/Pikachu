import fs from 'node:fs'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
const db = new PGlite()
const a = '11111111-1111-4111-8111-111111111111',
  b = '22222222-2222-4222-8222-222222222222',
  c = '33333333-3333-4333-8333-333333333333'
await db.exec(
  `create schema auth;create role anon;create role authenticated;create role service_role bypassrls;
create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}'),('${c}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;`,
)
await db.exec(fs.readFileSync(new URL('../migrations/202612250001_web_game.sql', import.meta.url), 'utf8'))
async function login(id) {
  await db.exec("set role authenticated;set request.uid='" + id + "'")
}
const query = async (sql) => (await db.query(sql)).rows
const race = async (op, code = '') =>
  (await query("select public.race('" + op + "','" + code + "',0,'') as r"))[0].r
await login(a)
await query("insert into player_saves(payload) values('{}')")
const room = await race('match')
await login(b)
assert.equal((await query('select * from player_saves')).length, 0)
assert.equal((await race('match')).code, room.code)
await assert.rejects(query('insert into verified_scores default values'))
await login(c)
await assert.rejects(race('read', room.code))
await assert.rejects(race('join', room.code))
await db.exec('reset role')
await db.exec(
  `with t as (insert into rank_tickets(user_id,config) values('${a}','{}') returning id) insert into verified_scores(ticket,user_id,room,player_name,category,score,elapsed_ms,played_at) select id,'${a}','${room.code}','A','duel',320,45000,now() from t`,
)
await login(b)
assert.equal((await race('read', room.code)).winner, a)
for (const span of ['day', 'week', 'season', 'all']) {
  assert.equal((await query("select * from standings('duel','" + span + "')"))[0].player_name, 'A')
}
assert.equal((await query("select * from standings('duel','all','{}')")).length, 0)
assert.equal((await query('select season_reward() as place'))[0].place, null)
await db.exec("reset role;update verified_scores set played_at=now()-interval '28 days'")
await login(a)
assert.equal((await query('select season_reward() as place'))[0].place, 1)
assert.equal((await query("select * from standings('duel','season')")).length, 0)
console.log('PASS RLS, room, leaderboard periods, friends and winner')
await db.close()
