import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiClient } from '../src/services/api/apiClient.ts';
import { getUserDetails } from '../src/services/api/authApi.ts';

function useUserResponse(t, response) {
  const previousAdapter = apiClient.defaults.adapter;
  apiClient.defaults.adapter = async config => ({
    data: response,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });
  t.after(() => {
    apiClient.defaults.adapter = previousAdapter;
  });
}

test('user details combine trimmed names and uppercase their first letters', async t => {
  useUserResponse(t, {
    id: 2,
    username: 'demo-user',
    name: { firstname: ' dEmo ', lastname: ' user ' },
  });

  assert.deepEqual(await getUserDetails({ id: 2, username: 'demo-user' }), {
    id: 2,
    username: 'demo-user',
    fullName: 'DEmo User',
  });
});

test('missing or partial API names do not prevent returning the verified user', async t => {
  let response = { id: 2, username: 'demo-user' };
  useUserResponse(t, response);

  assert.deepEqual(await getUserDetails({ id: 2, username: 'demo-user' }), {
    id: 2,
    username: 'demo-user',
  });

  response = {
    id: 2,
    username: 'demo-user',
    name: { firstname: 'Demo' },
  };
  apiClient.defaults.adapter = async config => ({
    data: response,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });

  assert.deepEqual(await getUserDetails({ id: 2, username: 'demo-user' }), {
    id: 2,
    username: 'demo-user',
  });
});

test('blank name parts leave the full name absent', async t => {
  useUserResponse(t, {
    id: 2,
    username: 'demo-user',
    name: { firstname: ' demo ', lastname: '  ' },
  });

  assert.deepEqual(await getUserDetails({ id: 2, username: 'demo-user' }), {
    id: 2,
    username: 'demo-user',
  });
});
