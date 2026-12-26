import fs from 'node:fs'
import {testDuels} from './duels.mjs'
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
// Start with the shipping database, including an existing player's score and medal.
await db.exec(fs.readFileSync(new URL('../../supabase_setup.sql', import.meta.url), 'utf8'))
await db.exec(`
  insert into public.leaderboard(player_name,score,elapsed_time,category,user_id)
    values('Legacy',180,120,'classic_easy','${a}');
  insert into public.user_achievements(user_id,achievement_id) values('${a}','first_win');
`)
async function legacySnapshot() {
  return Promise.all(['auth.users','public.leaderboard','public.user_achievements'].map(async table =>
    (await db.query('select * from '+table+' order by id')).rows
  ))
}
const before = await legacySnapshot()
const migration = fs.readFileSync(new URL('../migrations/202612250001_web_game.sql', import.meta.url), 'utf8')
await db.exec(migration)
assert.deepEqual(await legacySnapshot(), before)
assert.equal((await db.query("select count(*)::int as n from public.standings('classic_easy','all')")).rows[0].n,0)
await assert.rejects(db.exec(migration), /already exists/)
await db.exec('rollback')
assert.deepEqual(await legacySnapshot(), before)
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
await testDuels(db,login,query,a,b,c)
await db.exec("reset role; alter table auth.users add column raw_user_meta_data jsonb default '{}'::jsonb")
await db.exec(fs.readFileSync(new URL('../migrations/202612250003_player_names.sql',import.meta.url),'utf8'))
const board=()=>query("select * from standings('duel','all')")
const original=await board()
for (const [nickname,want] of [['Lá  Xanh','Lá Xanh'],['Sao Đêm','Sao Đêm'],['private@example.com',null]]) {
  await db.exec(`reset role; update auth.users set raw_user_meta_data=jsonb_build_object('display_name','${nickname}','full_name','Private') where id='${a}'; set role anon`)
  assert.deepEqual(await board(),original.map(row=>row.user_id===a && want?{...row,player_name:want}:row))
  await assert.rejects(query('select * from auth.users'))
}
console.log('PASS public nickname changes, same rank and scores, private profile')
await db.exec(`reset role; alter table auth.users add column created_at timestamptz default now();
  update auth.users set raw_user_meta_data='{"display_name":"Lá  Xanh"}' where id='${a}';
  update auth.users set raw_user_meta_data='{"display_name":" LÁ XANH "}',created_at=now()-interval '1 day' where id='${c}'`)
await db.exec(fs.readFileSync(new URL('../migrations/202612250004_unique_player_names.sql',import.meta.url),'utf8'))
const nickname=async (name=null)=>(await db.query('select my_player_name($1::text) as result',[name])).rows[0].result
await login(c)
assert.equal((await nickname()).temporary,true)
await assert.rejects(query('select * from public.player_names'))
for (const attempt of ['LÁ XANH','  lá    Xanh  ','La\u0301 Xanh','Lá X\u200banh','Ｌá Xanh']) {
  assert.equal((await nickname(attempt)).error,'name_taken')
}
assert.equal((await nickname('test@example.com')).error,'invalid_name')
assert.equal((await nickname()).temporary,true)
await login(a)
assert.equal((await nickname()).name,'Lá Xanh')
assert.equal((await nickname('LÁ XANH')).name,'LÁ XANH')
assert.equal((await nickname('Hoa Nắng')).name,'Hoa Nắng')
await login(c)
assert.deepEqual(await nickname('Lá Xanh'),{name:'Lá Xanh',temporary:false})
await db.exec('set role anon')
await assert.rejects(nickname('Test'))
assert.equal((await query("select player_name_available(' HOA  NẮNG ') as ok"))[0].ok,false)
assert.equal((await board()).find(row=>row.user_id===a).player_name,'Hoa Nắng')
assert.deepEqual((await board()).map(({user_id,score})=>[user_id,score]),original.map(({user_id,score})=>[user_id,score]))
await db.exec(`reset role; update auth.users set raw_user_meta_data='{"display_name":"Lá Xanh"}' where id='${a}';
  with t as (insert into rank_tickets(user_id,config) values('${a}','{}') returning id)
    insert into verified_scores(ticket,user_id,player_name,category,score,elapsed_ms,played_at)
    select id,'${a}','Lá Xanh','classic_easy',180,10000,now() from t`)
assert.equal((await query("select player_name from verified_scores where category='classic_easy'"))[0].player_name,'Hoa Nắng')
const d='44444444-4444-4444-8444-444444444444'
await db.exec(`insert into auth.users(id,raw_user_meta_data) values('${d}','{"display_name":"HOA NẮNG"}')`)
await login(d)
assert.equal((await nickname()).temporary,true)
await db.exec(`reset role;delete from auth.users where id='${d}'`)
assert.equal((await query("select count(*)::int as n from player_names"))[0].n,3)
console.log('PASS unique names, migration priority, canonicalization, rename, release and isolation')
await db.exec(`update player_saves set payload='{"gear":{"pet":"pet-fox","hat":"hat-crown","shirt":"shirt-secret"},"owned":{"pet-fox":1},"private":"hidden"}' where user_id='${a}'`)
await db.exec(fs.readFileSync(new URL('../migrations/202612260001_player_cards.sql',import.meta.url),'utf8'))
const card=async id=>(await query("select * from player_cards(array['"+id+"']::uuid[])"))[0]
await db.exec("set role anon;set request.uid=''")
const base={pet:'fox',hat:'bare',shirt:'mint',pants:'jeans',shoes:'cloud',charm:'none'}
assert.deepEqual(await card(a),{user_id:a,nickname:'Hoa Nắng',look:base,champion:false})
await assert.rejects(query('select * from player_card_looks'))
await assert.rejects(query('select * from player_saves'))
await login(a)
await query(`update player_saves set payload='{"gear":{"pet":"pet-fox","hat":"hat-crown","frame":"frame-season"},"owned":{"pet-fox":1,"hat-crown":2,"frame-season":3}}',revision=revision+1`)
await login(b)
assert.equal((await card(a)).champion,true)
assert.deepEqual((await card(a)).look,{...base,hat:'crown'})
await assert.rejects(query("update player_card_looks set look='{}'"))
await db.exec(`reset role;insert into auth.users(id) values('${d}')`)
await login(d)
await nickname('Bạn mới')
await query("insert into player_saves(payload) values('{}')")
assert.equal((await card(d)).look.pet,'cat')
await login(a)
assert.equal(await card(d),undefined)
await db.exec(`reset role; insert into duels(host,guest) values('${a}','${d}')`)
await login(a)
assert.equal((await card(d)).nickname,'Bạn mới')
await db.exec("set role anon;set request.uid=''")
assert.equal(await card(d),undefined)
console.log('PASS safe appearance projection, backfill, updates, public ranks and duel membership')
await db.close()
