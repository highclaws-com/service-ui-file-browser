# PgBouncer Transaction Mode Leaks Session Advisory Locks — Script

> **Status:** Working English script; revise until approved.
> **Tone:** Direct, concise, lightly playful
> **Visual grammar (all scenes):** one persistent state board, top to bottom:
> `CLIENTS` panel (APP A / APP B / APP C rows with status pills) ⬇ `PGBOUNCER · pool_mode = transaction` ⬇ `POSTGRES` panel (backend `pid 101`, backend `pid 102`, each showing `client = …` and its `pg_locks` row). A terminal-style SQL window at the bottom shows the statement currently executing. A thick red border marks the item under discussion.

---

## 1. One transaction, one backend

**On screen**
- Badge: `STEP 1 · THE POOL 🔁`
- Title: `One transaction, one backend`
- Visual: APP A runs `BEGIN;` → PgBouncer assigns backend `pid 101` (`client = APP A`). `UPDATE jobs …;` runs. On `COMMIT;` the assignment clears and `pid 101` returns to the pool (`client = —`).

**Voice-over**
> In PgBouncer transaction mode, your app never owns a Postgres connection. It borrows a server backend for one transaction, and gives it back at commit.

---

## 2. The session lock belongs to the backend

**On screen**
- Badge: `STEP 2 · SESSION LOCK 🔒`
- Title: `The lock belongs to the backend`
- Visual: APP A: `BEGIN;` on `pid 101` → `SELECT pg_advisory_lock(123);` → a `pg_locks` row appears on `pid 101`: `advisory · 123 · granted` with a `SESSION` tag. `COMMIT;` → APP A detaches; the lock row stays on `pid 101` (red border).

**Voice-over**
> Now take a session-level advisory lock. Postgres tracks it per backend session, so it belongs to backend one-oh-one, not to your app. Commit does not release it.

---

## 3. Another client inherits the lock

**On screen**
- Badge: `STEP 3 · MUTEX BROKEN 🚨`
- Title: `Another client walks right in`
- Visual: APP A is still doing its multi-transaction work (`APP A · believes it holds 123`). APP B's transaction lands on `pid 101` and runs `SELECT pg_advisory_lock(123);` → `granted instantly`. Both client rows now show `inside critical section`.

**Voice-over**
> While App A is still working, App B lands on backend one-oh-one and asks for the same lock. Advisory locks are re-entrant within a session, so it is granted instantly. Two clients are now inside your critical section.

---

## 4. The unlock misses

**On screen**
- Badge: `STEP 4 · UNLOCK MISSES ⚠️`
- Title: `Your unlock lands elsewhere`
- Visual: APP A's next transaction is routed to `pid 102` and runs `SELECT pg_advisory_unlock(123);` → result `false` and `WARNING: you don't own a lock of type ExclusiveLock`. The lock row on `pid 101` stays, now with no client attached (red border, `orphaned`).

**Voice-over**
> When App A unlocks, PgBouncer may route that call to backend one-oh-two. That backend holds nothing, so unlock returns false with a warning. The lock on one-oh-one stays.

---

## 5. Everyone else waits

**On screen**
- Badge: `STEP 5 · STUCK ⏳`
- Title: `Everyone else waits`
- Visual: APP C lands on `pid 102` and runs `SELECT pg_advisory_lock(123);` → `pg_locks` row on `pid 102`: `advisory · 123 · waiting`. APP C row: `waiting`.
- Card: `Not a deadlock — no cycle to detect. Waits until pid 101 unlocks or its server connection closes.`

**Voice-over**
> Now App C lands on backend one-oh-two and requests lock one-two-three. It waits. This is not a deadlock Postgres can detect. It waits until backend one-oh-one releases the lock, or PgBouncer closes that server connection.

---

## 6. The fix: transaction-level lock

**On screen**
- Badge: `STEP 6 · THE FIX 🛡️`
- Title: `Lock per transaction 🛡️`
- Visual: Board resets. APP A: `BEGIN;` on `pid 101` → `SELECT pg_advisory_xact_lock(123);` → lock row appears inside a dashed `TRANSACTION` box, tag `XACT`. `-- critical section` runs. `COMMIT;` → the box and the lock row disappear; `pid 101` returns with `pg_locks: none ✅`.

**Voice-over**
> The fix: use pg advisory x act lock. Postgres releases it automatically at commit or rollback, so the backend returns to the pool clean, and there is no unlock call to misroute.

---

## 7. The constraint

**On screen**
- Badge: `STEP 7 · THE LIMIT 📏`
- Title: `One transaction, one lock`
- Visual: two stacked cards, each with lifetime bars.
  - `01 · Critical section fits in one BEGIN … COMMIT`: a `transaction` bar and an equal-length `xact lock ✅` bar → `pg_advisory_xact_lock(123)`
  - `02 · Lock must outlive the transaction`: `txn 1 · txn 2` split bar with a `lock needed across both ⚠️` bar spanning both → `session-mode pool or a direct connection`

**Voice-over**
> The trade-off: the lock lives only as long as the transaction. If your critical section spans several transactions, take the lock through a session-mode pool or a direct connection.

---

## Editorial notes (changes from the original draft)

- **"Deadlock" removed.** A blocked `pg_advisory_lock` behind an orphaned lock has no wait-for cycle; Postgres's deadlock detector never fires. It is an indefinite wait until the owning backend unlocks or disconnects.
- **"Because you didn't explicitly unlock it" was wrong.** In transaction mode, an explicit `pg_advisory_unlock` in a later transaction can be routed to a different backend, where it returns `false` with a warning. Unlocking correctly is not possible without backend affinity. This is now Step 4.
- **The worst failure was missing:** advisory locks are re-entrant per session, so a second client that lands on the same backend gets the lock **instantly**, which breaks mutual exclusion. This is now Step 3.
- **"Guaranteeing safe isolation" removed.** That claim was too strong. The xact lock releases at transaction end; it doesn't isolate anything else.
- **The xact-lock limitation was added** (Step 7): it cannot hold a lock across transactions.
- **"Blue App client" was dropped** in favor of the channel palette. The diagram now shows literal state (`pid`, `client =`, `pg_locks` rows) instead of floating padlocks.
