/** What the browser keeps: the session of this tab, and the chat each assistant had open last */
const TOKEN = 'nalvia_token';
const USER = 'nalvia_user';
export const LAST_CHAT = { patient: 'nalvia_patient_chat', doctor: 'nalvia_doctor_chat' };

export const getToken = () => sessionStorage.getItem(TOKEN);
export const saveToken = (token: string) => sessionStorage.setItem(TOKEN, token);

export const getSavedUser = () => JSON.parse(sessionStorage.getItem(USER) ?? 'null');
export const saveUser = (user: object) => sessionStorage.setItem(USER, JSON.stringify(user));

export function clearSession() {
  [TOKEN, USER].forEach((key) => sessionStorage.removeItem(key));
  Object.values(LAST_CHAT).forEach((key) => [localStorage, sessionStorage].forEach((storage) => storage.removeItem(key)));
}
