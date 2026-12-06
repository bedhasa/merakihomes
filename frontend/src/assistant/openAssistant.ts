/** Lets any page open the chat window, for pages that hide the floating chat button (the booking flow). */
export const OPEN_ASSISTANT_EVENT = 'meraki:open-assistant';

export function openAssistant() {
  window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT));
}
