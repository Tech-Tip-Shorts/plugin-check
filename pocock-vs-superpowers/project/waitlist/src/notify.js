// Messages to people. Nothing is sent from here; the office mailer drains store.outbox.

function send(store, message) {
  store.outbox.push(message);
  return message;
}

module.exports = { send };
