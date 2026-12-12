import { messages } from './messages.js'

export const englishMessages = messages['en-US']
export async function loadMessages (lang) {
  return messages[lang]
}
