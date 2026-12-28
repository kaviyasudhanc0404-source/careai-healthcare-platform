/** Why Nalan cannot do something. The message can be shown to the person who asked. */
export class ChatProblem extends Error {
  constructor(message: string, public status = 503) {
    super(message);
  }
}
