import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "./client";
import { abideBlueprints, abideCheckpoints } from "./schema";

const memoryBlueprints = new Map<string, any>();
const memoryCheckpoints = new Map<string, any>();

export async function saveBlueprint(id: string, blueprint: any): Promise<void> {
  if (!process.env.DATABASE_URL) {
    memoryBlueprints.set(id, blueprint);
    return;
  }

  try {
    await getDb().insert(abideBlueprints).values({
      id,
      blueprint,
      updatedAt: sql`NOW()`
    }).onConflictDoUpdate({
      target: abideBlueprints.id,
      set: {
        blueprint,
        updatedAt: sql`NOW()`
      }
    });
    console.log(`[DB Connector] Successfully persisted blueprint ${id} to PostgreSQL.`);
  } catch (err: any) {
    console.warn(`[DB Connector] PostgreSQL save failed (${err.message}) — falling back to in-memory store.`);
    memoryBlueprints.set(id, blueprint);
  }
}

export async function getBlueprint(id: string): Promise<any | null> {
  if (!process.env.DATABASE_URL) return memoryBlueprints.get(id) ?? null;
  try {
    const rows = await getDb().select({ blueprint: abideBlueprints.blueprint })
      .from(abideBlueprints)
      .where(eq(abideBlueprints.id, id))
      .limit(1);
    return rows[0]?.blueprint ?? memoryBlueprints.get(id) ?? null;
  } catch (err: any) {
    console.error("[DB Connector] PostgreSQL fetch failed:", err.message);
    return memoryBlueprints.get(id) ?? null;
  }
}

export async function deleteBlueprint(id: string): Promise<boolean> {
  if (!process.env.DATABASE_URL) return memoryBlueprints.delete(id);
  try {
    const rows = await getDb().delete(abideBlueprints)
      .where(eq(abideBlueprints.id, id))
      .returning({ id: abideBlueprints.id });
    memoryBlueprints.delete(id);
    return rows.length > 0;
  } catch (err: any) {
    console.error("[DB Connector] PostgreSQL delete failed:", err.message);
    return memoryBlueprints.delete(id);
  }
}

export async function loadAllCheckpoints(): Promise<any[]> {
  if (!process.env.DATABASE_URL) return Array.from(memoryCheckpoints.values());
  try {
    const rows = await getDb().select()
      .from(abideCheckpoints)
      .orderBy(asc(abideCheckpoints.timestamp));
    return rows.map((row) => row.checkpoint);
  } catch (err: any) {
    console.error("[PG Checkpoint] Failed to load checkpoints:", err.message);
    return Array.from(memoryCheckpoints.values());
  }
}

export async function saveCheckpoint(checkpoint: any): Promise<void> {
  if (!process.env.DATABASE_URL) {
    memoryCheckpoints.set(checkpoint.checkpointId, checkpoint);
    return;
  }
  try {
    await getDb().insert(abideCheckpoints).values({
      checkpointId: checkpoint.checkpointId,
      checkpoint,
      timestamp: sql`NOW()`
    });
  } catch (err: any) {
    console.warn("[PG Checkpoint] Save failed, storing in memory:", err.message);
    memoryCheckpoints.set(checkpoint.checkpointId, checkpoint);
  }
}

export async function getCheckpointFromDatabase(checkpointId: string): Promise<any | null> {
  if (!process.env.DATABASE_URL) return memoryCheckpoints.get(checkpointId) ?? null;
  try {
    const rows = await getDb().select({ checkpoint: abideCheckpoints.checkpoint })
      .from(abideCheckpoints)
      .where(eq(abideCheckpoints.checkpointId, checkpointId))
      .limit(1);
    return rows[0]?.checkpoint ?? memoryCheckpoints.get(checkpointId) ?? null;
  } catch (err: any) {
    console.error("[PG Checkpoint] Failed to get checkpoint:", err.message);
    return memoryCheckpoints.get(checkpointId) ?? null;
  }
}
