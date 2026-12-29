import mongoose from 'mongoose';

/** The id of a record, as text or as MongoDB keeps it */
export type Id = string | mongoose.Types.ObjectId;

export async function connectToDatabase(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(uri);
}




