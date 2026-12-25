import test from 'node:test'
import assert from 'node:assert/strict'
import { accountName, authErrorMessage, readAuthReturn, returnUrl } from '../src/utils/authFlow.js'
import { cleanPlayerName, nameError, playerName } from '../src/utils/playerName.js'

test('Public nicknames normalize Vietnamese, enforce the score limit and keep OAuth identity private',()=>{
  const user={id:'abcde-123',email:'mail@example.invalid',user_metadata:{full_name:'Personal Name'}}
  assert.equal(playerName(user),'Người chơi abcde')
  assert.equal(cleanPlayerName('  Mèo    Mướp  '.normalize('NFD')),'Mèo Mướp')
  assert.equal(cleanPlayerName('Mè\u200bo  Mướp'),'Mèo Mướp')
  assert.match(authErrorMessage({code:'name_taken'}),/đã có người sử dụng/)
  for(const invalid of ['   ','\u200b','a'.repeat(21),'a|b',user.email]) assert(nameError(invalid))
  assert.equal(nameError('Ánh Trăng 🌙'),'')
  user.user_metadata.display_name='  Ánh  Trăng 🌙 '
  assert.equal(playerName(user),'Ánh Trăng 🌙')
  user.user_metadata.display_name=user.email
  assert.equal(playerName(user),'Người chơi abcde')
})

const site = 'http://127.0.0.1:5173'

test('An OAuth callback consumes the code once and preserves unrelated parameters', () => {
  const result = readAuthReturn(site + '/?campaign=sky&code=sample%2Bcode#home')
  assert.equal(result.code, 'sample+code')
  assert.equal(result.clean, site + '/?campaign=sky#home')
  assert.equal(readAuthReturn(result.clean), null)
  assert.equal(returnUrl(site, '/'), site + '/')
  assert.equal(returnUrl('https://example.org', '/game/'), 'https://example.org/game/')
})

test('A declined request never exchanges a code or displays untrusted error text', () => {
  for (const suffix of ['?error=access_denied', '#error=access_denied', '?code=bad#error=access_denied']) {
    const result = readAuthReturn(site + '/' + suffix + '&error_description=private')
    assert.equal(result.cancelled, true)
    assert.equal(result.code, null)
    assert.equal(result.clean, site + '/')
  }
  assert.equal(readAuthReturn(site + '/?code=&error_code=expired').code, null)
  assert.doesNotMatch(authErrorMessage({ message: 'private' }), /private/)
})

test('Display names prefer a chosen nickname, then Google profile, without showing mail on the home screen', () => {
  assert.equal(accountName({user_metadata: {display_name: 'An', full_name: 'Nguyễn An'}}), 'An')
  assert.equal(accountName({user_metadata: {full_name: 'Nguyễn An'}}), 'Nguyễn An')
  assert.equal(accountName({email: 'demo@example.invalid'}), 'Người chơi')
})
