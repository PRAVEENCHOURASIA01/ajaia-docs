import { beforeEach, describe, expect, it } from "vitest";
import { createPgliteDb, migrateAndSeed, type Db } from "../src/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  listShares,
  revokeShare,
  shareDocument,
  updateDocument,
} from "../src/lib/documents";
import { AppError } from "../src/lib/errors";

const ALICE = "u_alice";
const BOB = "u_bob";
const CAROL = "u_carol";

async function expectAppError(p: Promise<unknown>, status: number) {
  await expect(p).rejects.toBeInstanceOf(AppError);
  await expect(p).rejects.toMatchObject({ status });
}

let db: Db;

beforeEach(async () => {
  db = await createPgliteDb();
  await migrateAndSeed(db);
});

describe("document lifecycle", () => {
  it("creates, renames, edits and reopens a document with formatting preserved", async () => {
    const doc = await createDocument(db, ALICE, { title: "Plan" });
    expect(doc.role).toBe("owner");
    expect(doc.version).toBe(1);

    await updateDocument(db, ALICE, doc.id, { title: "Q3 Plan" });
    const saved = await updateDocument(db, ALICE, doc.id, {
      content: "<h2>Goals</h2><ul><li><strong>Ship</strong> <u>v1</u></li></ul>",
      baseVersion: 1,
    });

    const reopened = await getDocument(db, ALICE, doc.id);
    expect(reopened.title).toBe("Q3 Plan");
    expect(reopened.version).toBe(2);
    expect(reopened.content).toBe(saved.content);
    expect(reopened.content).toContain("<h2>Goals</h2>");
    expect(reopened.content).toContain("<strong>Ship</strong>");
    expect(reopened.content).toContain("<u>v1</u>");
  });

  it("strips unsafe markup before persisting", async () => {
    const doc = await createDocument(db, ALICE, {
      content: '<p onclick="x()">Hi<script>alert(1)</script><img src=x onerror=alert(1)></p>',
    });
    expect(doc.content).toBe("<p>Hi</p>");
  });

  it("rejects a stale save instead of silently overwriting newer content", async () => {
    const doc = await createDocument(db, ALICE, {});
    await shareDocument(db, ALICE, doc.id, { email: "bob@ajaia.dev", role: "editor" });

    await updateDocument(db, BOB, doc.id, { content: "<p>Bob's edit</p>", baseVersion: 1 });
    await expectAppError(updateDocument(db, ALICE, doc.id, { content: "<p>Alice stale</p>", baseVersion: 1 }), 409);

    expect((await getDocument(db, ALICE, doc.id)).content).toBe("<p>Bob's edit</p>");
  });
});

describe("sharing and access control", () => {
  it("hides a private document from other users as not found", async () => {
    const doc = await createDocument(db, ALICE, { title: "Private" });
    await expectAppError(getDocument(db, BOB, doc.id), 404);
    expect((await listDocuments(db, BOB)).shared).toHaveLength(0);
  });

  it("separates owned and shared documents in each user's list", async () => {
    const doc = await createDocument(db, ALICE, { title: "Roadmap" });
    await shareDocument(db, ALICE, doc.id, { email: "bob@ajaia.dev", role: "viewer" });

    const alice = await listDocuments(db, ALICE);
    const bob = await listDocuments(db, BOB);
    expect(alice.owned.map((d) => d.id)).toEqual([doc.id]);
    expect(alice.shared).toHaveLength(0);
    expect(bob.owned).toHaveLength(0);
    expect(bob.shared).toMatchObject([{ id: doc.id, role: "viewer", owner: { id: ALICE } }]);
  });

  it("lets a viewer read but not edit, rename, share or delete", async () => {
    const doc = await createDocument(db, ALICE, { content: "<p>v1</p>" });
    await shareDocument(db, ALICE, doc.id, { email: "bob@ajaia.dev", role: "viewer" });

    expect((await getDocument(db, BOB, doc.id)).content).toBe("<p>v1</p>");
    await expectAppError(updateDocument(db, BOB, doc.id, { content: "<p>hack</p>", baseVersion: 1 }), 403);
    await expectAppError(updateDocument(db, BOB, doc.id, { title: "renamed" }), 403);
    await expectAppError(shareDocument(db, BOB, doc.id, { email: "carol@ajaia.dev", role: "editor" }), 403);
    await expectAppError(deleteDocument(db, BOB, doc.id), 403);
  });

  it("lets an editor edit and rename but not reshare or delete", async () => {
    const doc = await createDocument(db, ALICE, {});
    await shareDocument(db, ALICE, doc.id, { email: "bob@ajaia.dev", role: "editor" });

    await updateDocument(db, BOB, doc.id, { title: "Bob renamed", content: "<p>ok</p>", baseVersion: 1 });
    expect((await getDocument(db, ALICE, doc.id)).title).toBe("Bob renamed");
    await expectAppError(shareDocument(db, BOB, doc.id, { email: "carol@ajaia.dev", role: "viewer" }), 403);
    await expectAppError(deleteDocument(db, BOB, doc.id), 403);
  });

  it("upgrades a role in place and revokes access completely", async () => {
    const doc = await createDocument(db, ALICE, {});
    await shareDocument(db, ALICE, doc.id, { email: "carol@ajaia.dev", role: "viewer" });
    const shares = await shareDocument(db, ALICE, doc.id, { email: "carol@ajaia.dev", role: "editor" });
    expect(shares).toMatchObject([{ user: { id: CAROL }, role: "editor" }]);

    await revokeShare(db, ALICE, doc.id, CAROL);
    expect(await listShares(db, ALICE, doc.id)).toHaveLength(0);
    await expectAppError(getDocument(db, CAROL, doc.id), 404);
  });

  it("rejects sharing with unknown users or the owner", async () => {
    const doc = await createDocument(db, ALICE, {});
    await expectAppError(shareDocument(db, ALICE, doc.id, { email: "nobody@ajaia.dev", role: "viewer" }), 404);
    await expectAppError(shareDocument(db, ALICE, doc.id, { email: "alice@ajaia.dev", role: "viewer" }), 400);
  });

  it("removes shares when the owner deletes the document", async () => {
    const doc = await createDocument(db, ALICE, {});
    await shareDocument(db, ALICE, doc.id, { email: "bob@ajaia.dev", role: "editor" });
    await deleteDocument(db, ALICE, doc.id);
    expect((await listDocuments(db, BOB)).shared).toHaveLength(0);
  });
});
