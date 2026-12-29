import { HttpError } from './httpError.js';

/** Why Nalan cannot do something. The message can be shown to the person who asked. */
export class ChatProblem extends HttpError {
  constructor(message: string, status = 503) {
    super(status, message);
  }
}
