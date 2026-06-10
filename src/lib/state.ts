// Estado transitório de conversa por chat (login, envio de exercício).
type Flow =
  | { kind: "login_email" }
  | { kind: "login_password"; email: string }
  | { kind: "exercise_upload"; exId: string; objective: string }
  | { kind: "broadcast" }
  | { kind: "set_plan" };

const states = new Map<number, Flow>();

export const getFlow = (chatId: number) => states.get(chatId);
export const setFlow = (chatId: number, flow: Flow) => states.set(chatId, flow);
export const clearFlow = (chatId: number) => states.delete(chatId);
