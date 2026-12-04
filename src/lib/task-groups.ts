import type { Project, Task, TaskGroup } from '@/components/widgets/ProjectModal';

/**
 * Optional per-project task groups.
 *
 * Old projects have no `groups`, no `task.groupId` and no sort fields; they
 * must load and save unchanged. These helpers only add the new fields once the
 * user actually groups something, and tasks always link to a group by id
 * (never by name) so renaming a group can't orphan its tasks.
 */

/** Pseudo-id for the "Ungrouped" section. Never stored on a task. */
export const UNGROUPED_ID = '__ungrouped__';

/** At this many tasks an ungrouped project shows the "Organise into groups" prompt. */
export const GROUPING_PROMPT_MIN_TASKS = 10;

export type TaskSection = {
  id: string;
  group: TaskGroup | null; // null = Ungrouped
  tasks: Task[];
};

export const hasGroups = (p: Project) => (p.groups?.length || 0) > 0;

export const sortedGroups = (p: Project): TaskGroup[] =>
  [...(p.groups || [])].sort((a, b) => a.order - b.order);

/** Groups in display order, then Ungrouped. A task whose group no longer exists counts as Ungrouped. */
export function buildSections(p: Project): TaskSection[] {
  const groups = sortedGroups(p);
  const byGroup = new Map<string, Task[]>(groups.map(g => [g.id, []]));
  const ungrouped: Task[] = [];
  (p.tasks || []).forEach(t => {
    const list = t.groupId ? byGroup.get(t.groupId) : undefined;
    if (list) list.push(t);
    else ungrouped.push(t);
  });
  return [
    ...groups.map(g => ({ id: g.id, group: g, tasks: byGroup.get(g.id) || [] })),
    { id: UNGROUPED_ID, group: null, tasks: ungrouped },
  ];
}

/** Returns an error message, or null when the name is fine. Names are unique per project, case-insensitive. */
export function validateGroupName(name: string, groups: TaskGroup[] | undefined, excludeId?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter a group name.';
  if (trimmed.toLowerCase() === 'ungrouped') return '"Ungrouped" is reserved. Choose another name.';
  const clash = (groups || []).some(g => g.id !== excludeId && g.name.trim().toLowerCase() === trimmed.toLowerCase());
  return clash ? 'A group with this name already exists in this project.' : null;
}

/** Copy of a task without its groupId (so the field disappears instead of being stored as null). */
const withoutGroup = (t: Task): Task => {
  const copy = { ...t };
  delete copy.groupId;
  return copy;
};

/** Drops groupIds that point at groups that no longer exist. Returns the same object when nothing changes. */
export function cleanOrphanGroupRefs(p: Project): Project {
  const ids = new Set((p.groups || []).map(g => g.id));
  if (!(p.tasks || []).some(t => t.groupId && !ids.has(t.groupId))) return p;
  return { ...p, tasks: p.tasks.map(t => (t.groupId && !ids.has(t.groupId) ? withoutGroup(t) : t)) };
}

export function addGroup(p: Project, name: string): Project {
  const groups = p.groups || [];
  const order = groups.reduce((max, g) => Math.max(max, g.order), -1) + 1;
  const group: TaskGroup = { id: crypto.randomUUID(), name: name.trim(), order, collapsed: false };
  return { ...p, groups: [...groups, group] };
}

export function renameGroup(p: Project, groupId: string, name: string): Project {
  return { ...p, groups: (p.groups || []).map(g => (g.id === groupId ? { ...g, name: name.trim() } : g)) };
}

export function setGroupCollapsed(p: Project, groupId: string, collapsed: boolean): Project {
  return { ...p, groups: (p.groups || []).map(g => (g.id === groupId ? { ...g, collapsed } : g)) };
}

/** Removes the group and moves its tasks to Ungrouped. Tasks are never deleted. */
export function deleteGroup(p: Project, groupId: string): Project {
  return {
    ...p,
    groups: (p.groups || []).filter(g => g.id !== groupId),
    tasks: (p.tasks || []).map(t => (t.groupId === groupId ? withoutGroup(t) : t)),
  };
}

/** Marks the given tasks done (already-done tasks keep their original completedAt). Groups are unchanged. */
export function completeTasks(p: Project, taskIds: string[]): Project {
  const ids = new Set(taskIds);
  const now = new Date().toISOString();
  return {
    ...p,
    tasks: (p.tasks || []).map(t => (ids.has(t.id) && !t.isCompleted ? { ...t, isCompleted: true, completedAt: now } : t)),
  };
}

/**
 * Order inside a group (taskSort "due", the default): open tasks first by nearest dueDate,
 * open undated tasks after them in their original relative order, completed tasks last
 * (also in their original relative order).
 */
export function sortGroupTasks(tasks: Task[]): { open: Task[]; completed: Task[] } {
  const open = tasks.filter(t => !t.isCompleted);
  const completed = tasks.filter(t => t.isCompleted);
  const dated = open.filter(t => t.dueDate).sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : a.dueDate! > b.dueDate! ? 1 : 0));
  const undated = open.filter(t => !t.dueDate);
  return { open: [...dated, ...undated], completed };
}

/** Moves tasks to a group, or to Ungrouped when targetGroupId is UNGROUPED_ID / null. */
export function moveTasksToGroup(p: Project, taskIds: string[], targetGroupId: string | null): Project {
  const ids = new Set(taskIds);
  const toUngrouped = !targetGroupId || targetGroupId === UNGROUPED_ID;
  return {
    ...p,
    tasks: (p.tasks || []).map(t => {
      if (!ids.has(t.id)) return t;
      return toUngrouped ? withoutGroup(t) : { ...t, groupId: targetGroupId };
    }),
  };
}
