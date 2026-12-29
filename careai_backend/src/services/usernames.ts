import { HttpError } from '../lib/httpError.js';
import { cleanText } from '../lib/input.js';
import { User, type IUser } from '../models/User.js';

/** "Priya" and "priya" count as the same name, so nobody can pose as somebody else */
const isTaken = (username: string) => User.exists({ username }).collation({ locale: 'en', strength: 2 });

/** The username somebody chose, when it is well formed and free. Their own is always fine. */
export async function chosenUsername(wanted: unknown, owner?: IUser): Promise<string> {
  const username = cleanText(wanted, 60);
  if (owner && username === owner.username) return username;
  if (!/^\w{3,20}$/.test(username)) throw new HttpError(400, 'A username has 3 to 20 letters, numbers or underscores');
  const taken = await isTaken(username);
  if (taken && String(taken._id) !== owner?.id) throw new HttpError(409, 'Username already taken');
  return username;
}

/** A free username made from a name */
export async function usernameFrom(name: string): Promise<string> {
  const base = name.toLowerCase().replace(/\W/g, '').slice(0, 16).padEnd(3, '0');
  let username = base;
  for (let suffix = 1; await isTaken(username); suffix++) username = `${base}${suffix}`;
  return username;
}
