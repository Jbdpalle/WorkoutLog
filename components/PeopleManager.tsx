"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Person } from "@prisma/client";

export function PeopleManager({ people }: { people: Person[] }) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [editingHeight, setEditingHeight] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveHeight(id: string) {
    const raw = editingHeight[id];
    if (raw === undefined) return;
    const heightCm = raw.trim() === "" ? null : Number(raw);
    if (heightCm !== null && !(heightCm > 0)) return;
    setBusy(true);
    try {
      await fetch(`/api/people/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heightCm }),
      });
      setEditingHeight((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function addPerson() {
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    setError(null);
    try {
      await fetch("/api/people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setNewName("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function rename(id: string) {
    const name = (editing[id] ?? "").trim();
    if (!name) return;
    setBusy(true);
    try {
      await fetch(`/api/people/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Remove this person? Only possible if they have no logged data.")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/people/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Couldn't remove this person.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">People</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Everyone who logs weight or joins a workout here. Add your family so you can track
          each person's progress separately.
        </p>
      </div>

      <div className="card flex flex-col gap-3">
        {people.map((p) => {
          const heightValue = editingHeight[p.id] ?? (p.heightCm != null ? String(p.heightCm) : "");
          const heightDirty = heightValue !== (p.heightCm != null ? String(p.heightCm) : "");
          return (
            <div key={p.id} className="flex flex-col gap-2 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <input
                  className="input"
                  value={editing[p.id] ?? p.name}
                  onChange={(e) => setEditing((prev) => ({ ...prev, [p.id]: e.target.value }))}
                />
                <button
                  className="btn-secondary"
                  disabled={busy || (editing[p.id] ?? p.name) === p.name}
                  onClick={() => rename(p.id)}
                >
                  Save
                </button>
                <button className="btn-secondary text-red-500" disabled={busy} onClick={() => remove(p.id)}>
                  Remove
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label className="label w-20">Height</label>
                <input
                  className="input w-24"
                  type="number"
                  placeholder="cm"
                  value={heightValue}
                  onChange={(e) => setEditingHeight((prev) => ({ ...prev, [p.id]: e.target.value }))}
                />
                <span className="text-xs text-slate-500">cm — used only to calculate BMI</span>
                {heightDirty && (
                  <button className="btn-secondary" disabled={busy} onClick={() => saveHeight(p.id)}>
                    Save
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card flex gap-2">
        <input
          className="input"
          placeholder="e.g. Wife, Son, or their name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addPerson()}
        />
        <button className="btn-primary" disabled={busy || !newName.trim()} onClick={addPerson}>
          Add person
        </button>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}
