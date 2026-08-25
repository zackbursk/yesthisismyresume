// LinkedIn's messaging DOM changes without notice, and this file was
// written without a live LinkedIn session to verify against. If the
// watcher stops seeing messages or sending stops working, run
// `npm run debug:linkedin` (see README) to dump the live DOM and update
// these selectors to match.
module.exports = {
  // Each element in the conversation's message list.
  messageItem: 'li[data-event-urn], .msg-s-event-listitem',
  // Modifier class present on message items sent by the OTHER person
  // (i.e. not you). Absence of this class means you sent it.
  otherPersonClass: 'msg-s-event-listitem--other',
  // Text content of a single message bubble, relative to messageItem.
  messageBody: '.msg-s-event-listitem__body',
  // The contenteditable box you type into.
  messageInput: '.msg-form__contenteditable',
  // The send button.
  sendButton: '.msg-form__send-button',
  // Present when logged out / session expired.
  loginForm: 'form.login__form, #username',
};
