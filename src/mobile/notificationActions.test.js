import test from "node:test";
import assert from "node:assert/strict";
import {
  markAllNotifications,
  markNotificationRead,
} from "./notificationActions.js";

function createState(notifications, count) {
  const state = { notifications, count, errors: [], notices: [] };
  state.setError = (value) => state.errors.push(value);
  state.setNotifications = (update) => {
    state.notifications =
      typeof update === "function" ? update(state.notifications) : update;
  };
  state.setNotificationCount = (update) => {
    state.count = typeof update === "function" ? update(state.count) : update;
  };
  state.setNotice = (value) => state.notices.push(value);
  return state;
}

test("markNotificationRead patches only the selected notification", async () => {
  const calls = [];
  const state = createState(
    [
      { id: 1, titulo: "Primeira", lida: false },
      { id: 2, titulo: "Segunda", lida: false },
    ],
    2,
  );
  const apiRequest = async (path, options) => {
    calls.push([path, options]);
    return {};
  };

  await markNotificationRead({
    apiRequest,
    notification: state.notifications[0],
    setError: state.setError,
    setNotifications: state.setNotifications,
    setNotificationCount: state.setNotificationCount,
  });

  assert.deepEqual(calls, [["/notificacoes/1/lida", { method: "PATCH" }]]);
  assert.equal(state.notifications[0].lida, true);
  assert.ok(state.notifications[0].lidaEm);
  assert.equal(state.notifications[1].lida, false);
  assert.equal(state.count, 1);
});

test("markNotificationRead ignores already read notifications", async () => {
  let called = false;
  const state = createState([{ id: 3, lida: true }], 0);
  await markNotificationRead({
    apiRequest: async () => {
      called = true;
    },
    notification: state.notifications[0],
    setError: state.setError,
    setNotifications: state.setNotifications,
    setNotificationCount: state.setNotificationCount,
  });
  assert.equal(called, false);
});

test("markAllNotifications uses PUT and clears the unread count", async () => {
  const calls = [];
  const state = createState(
    [
      { id: 1, lida: false },
      { id: 2, lida: true },
    ],
    1,
  );
  await markAllNotifications({
    apiRequest: async (path, options) => {
      calls.push([path, options]);
      return {};
    },
    setError: state.setError,
    setNotifications: state.setNotifications,
    setNotificationCount: state.setNotificationCount,
    setNotice: state.setNotice,
  });
  assert.deepEqual(calls, [["/notificacoes", { method: "PUT" }]]);
  assert.ok(state.notifications.every((item) => item.lida));
  assert.equal(state.count, 0);
  assert.equal(state.notices[0], "Todas as notificações foram marcadas como lidas.");
});
