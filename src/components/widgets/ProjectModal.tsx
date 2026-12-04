"use client";

import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';

export type Task = {
 id: string;
 title: string;
 isCompleted: boolean;
 completedAt?: string; // ISO date string
 dueDate?: string; // YYYY-MM-DD
 startDate?: string; // YYYY-MM-DD, when work can begin (optional)
 plannedFor?: string; // YYYY-MM-DD, the day it was put on Today's plan
 groupId?: string; // TaskGroup.id; missing (or pointing at a deleted group) = Ungrouped
 order?: number; // position inside its group, used only when project.taskSort is 'manual'
};

// Optional per-project task section. Tasks link to it by id, never by name.
export type TaskGroup = {
 id: string;
 name: string;
 order: number; // manual position among the project's groups
 collapsed: boolean;
};

// Tasks with a due date come first (earliest first); undated tasks keep their
// original relative order and are listed after all dated tasks.
export const sortTasksByDueDate = (tasks: Task[]): Task[] => {
 return [...tasks].sort((a, b) => {
  if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  if (a.dueDate) return -1;
  if (b.dueDate) return 1;
  return 0;
 });
};

export type ProjectPriority = 'critical' | 'important' | 'normal';

export type Project = {
 id: string;
 bucketId: string;
 title: string;
 startDate?: string; // YYYY-MM-DD
 dueDate: string; // YYYY-MM-DD
 priority?: ProjectPriority;
 isImportant?: boolean; // legacy field, kept so existing stored projects still resolve a priority
 waitingOn?: string;
 status: 'not-started' | 'in-progress' | 'completed' | 'on-hold';
 createdAt: string; // ISO date string
 isCompleted?: boolean;
 completedAt?: string; // ISO date string
 tasks: Task[];
 // Task grouping: all optional, only written once the user groups tasks in this project.
 groups?: TaskGroup[];
 taskSort?: 'due' | 'manual'; // order inside each group; default 'due'
 groupSort?: 'manual' | 'due'; // order of the groups; default 'manual'
};

export const PRIORITY_RANK: Record<ProjectPriority, number> = { critical: 0, important: 1, normal: 2 };

export const getProjectPriority = (p: { priority?: ProjectPriority; isImportant?: boolean }): ProjectPriority => {
 if (p.priority) return p.priority;
 return p.isImportant ? 'important' : 'normal';
};

const DAY_MS = 1000 * 60 * 60 * 24;
// A task more than this many days past its due date turns the project red.
const OVERDUE_RED_AFTER_DAYS = 7;
// Due within 7 days and less than this share of tasks done -> At Risk.
const AT_RISK_PROGRESS_THRESHOLD = 0.5;

const startOfToday = () => {
 const d = new Date();
 d.setHours(0, 0, 0, 0);
 return d;
};

// Parses a YYYY-MM-DD string as local midnight; null when missing or invalid.
const parseLocalDate = (s?: string) => {
 if (!s) return null;
 const d = new Date(s + 'T00:00:00');
 return isNaN(d.getTime()) ? null : d;
};

// Open tasks whose own due date is before today. Shared by the project cards
// and the Goals summary so both always agree.
export const getOverdueTaskInfo = (tasks: Task[] | undefined, today: Date = startOfToday()) => {
 let count = 0;
 let maxDaysLate = 0;
 (tasks || []).forEach(t => {
  if (t.isCompleted) return;
  const due = parseLocalDate(t.dueDate);
  if (!due || due >= today) return;
  count++;
  maxDaysLate = Math.max(maxDaysLate, Math.round((today.getTime() - due.getTime()) / DAY_MS));
 });
 return { count, maxDaysLate };
};

// Action-Oriented Priority Logic
export const getProjectPriorityInfo = (p: Project): {
 label: string;
 color: string;
 reason?: string;
 bg: string;
 text: string;
 classes: string;
} => {
 // 1. Completed
  if (p.isCompleted || p.status === 'completed') {
    return {
      label: 'Completed',
      color: 'teal',
      bg: 'bg-teal-50 dark:bg-teal-500/10',
      text: 'text-teal-700 dark:text-teal-400',
      classes: 'border border-teal-200 dark:border-teal-900/50 opacity-80'
    };
  }

 // 2. On Hold
  if (p.status === 'on-hold') {
    return {
      label: 'On Hold',
      color: 'gray',
      bg: 'bg-zinc-100 dark:bg-zinc-800/50',
      text: 'text-zinc-500 dark:text-zinc-400',
      classes: 'border border-dashed border-zinc-300 dark:border-zinc-700 opacity-80'
    };
  }

 const today = startOfToday();

 // Parse dates safely
 const due = parseLocalDate(p.dueDate);
 const start = parseLocalDate(p.startDate);

 const diffDays = due ? Math.round((due.getTime() - today.getTime()) / DAY_MS) : Infinity;
 const isPastStart = start ? today >= start : true;

 // Calculate Progress based on tasks
 const totalTasks = p.tasks?.length || 0;
 const completedTasks = p.tasks?.filter(t => t.isCompleted).length || 0;
 const taskProgress = totalTasks > 0 ? completedTasks / totalTasks : (p.status === 'in-progress' ? 0.5 : 0);

 // Open tasks whose own due date has passed (a task due today is not overdue yet)
 const overdue = getOverdueTaskInfo(p.tasks, today);
 const overdueReason = overdue.count > 0
  ? `${overdue.count} task${overdue.count === 1 ? '' : 's'} overdue · ${overdue.maxDaysLate} day${overdue.maxDaysLate === 1 ? '' : 's'} late`
  : undefined;

 // 3. Off Track (Past due date OR missed start date OR a task more than 7 days late)
  if ((due && diffDays < 0) || (p.status === 'not-started' && isPastStart) || overdue.maxDaysLate > OVERDUE_RED_AFTER_DAYS) {
    const reason = due && diffDays < 0
      ? 'Project due date passed'
      : overdue.maxDaysLate > OVERDUE_RED_AFTER_DAYS
        ? overdueReason
        : 'Start date passed, not started';
    return {
      label: 'Off Track',
      color: 'red',
      reason,
      bg: 'bg-red-50 dark:bg-red-500/10',
      text: 'text-red-700 dark:text-red-400',
      classes: 'border border-red-200 dark:border-red-900/50 font-semibold focus-within:ring-red-500'
    };
  }

 // 4. At Risk (Any task 1-7 days late, OR due in <= 7 days with under half the tasks done)
  const dueSoonAndBehind = !!due && diffDays <= 7 && taskProgress < AT_RISK_PROGRESS_THRESHOLD;
  if (overdue.count > 0 || dueSoonAndBehind) {
    return {
      label: 'At Risk',
      color: 'orange',
      reason: overdueReason ?? `Due in ${diffDays} day${diffDays === 1 ? '' : 's'} · ${Math.round(taskProgress * 100)}% done`,
      bg: 'bg-orange-50 dark:bg-orange-500/10',
      text: 'text-orange-700 dark:text-orange-400',
      classes: 'border border-orange-200 dark:border-orange-900/50 font-semibold'
    };
  }

 // 5. On Track (Everything else)
  return {
    label: 'On Track',
    color: 'green',
    bg: 'bg-emerald-50 dark:bg-emerald-500/10',
    text: 'text-emerald-700 dark:text-emerald-400',
    classes: 'border border-emerald-200 dark:border-emerald-900/50 font-medium'
  };
};

// Unified Sorting Logic
export const sortProjects = (projects: Project[]) => {
 return [...projects].sort((a, b) => {
 const pA = getProjectPriorityInfo(a);
 const pB = getProjectPriorityInfo(b);

 const score = (label: string) => {
 switch (label) {
 case 'Off Track': return 1;
 case 'At Risk': return 2;
 case 'On Track': return 3;
 case 'On Hold': return 4;
 case 'Completed': return 5;
 default: return 99;
 }
 };

 const sA = score(pA.label);
 const sB = score(pB.label as string);

 if (sA !== sB) return sA - sB;

 // Secondary Sort: Due Date (Earliest first)
 const dA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
 const dB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
 
 if (dA !== dB) return dA - dB;

 // Tertiary Sort: Priority (Critical > Important > Normal)
 const rA = PRIORITY_RANK[getProjectPriority(a)];
 const rB = PRIORITY_RANK[getProjectPriority(b)];
 if (rA !== rB) return rA - rB;

 return 0;
 });
};


import { Modal } from '../ui/Modal';
import { DynamicForm } from '../ui/DynamicForm';
import {
 UNGROUPED_ID, GROUPING_PROMPT_MIN_TASKS, type TaskSection,
 hasGroups, buildSections, validateGroupName, cleanOrphanGroupRefs,
 addGroup, renameGroup, deleteGroup, setGroupCollapsed, moveTasksToGroup,
 completeTasks, sortGroupTasks,
} from '@/lib/task-groups';

interface ProjectModalProps {
 project: Project;
 onClose: () => void;
 onUpdateProject: (updatedProject: Project) => void;
 onDeleteProject: (projectId: string) => void;
 mode?: 'edit' | 'create';
}

export function ProjectModal({ project, onClose, onUpdateProject, onDeleteProject, mode = 'edit' }: ProjectModalProps) {
 const [isEditing, setIsEditing] = useState(mode === 'create');
 
 const [formData, setFormData] = useState({
 title: project.title,
 startDate: project.startDate || new Date().toISOString().split('T')[0],
 dueDate: project.dueDate || '',
 priority: getProjectPriority(project),
 waitingOn: project.waitingOn || '',
 status: project.status || 'not-started'
 });
 
 const [newTaskTitle, setNewTaskTitle] = useState('');
 const [newTaskDueDate, setNewTaskDueDate] = useState('');
 const [newTaskStartDate, setNewTaskStartDate] = useState('');
 const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
 const [editingTaskTitle, setEditingTaskTitle] = useState('');
 const [editingTaskDueDate, setEditingTaskDueDate] = useState('');
 const [editingTaskStartDate, setEditingTaskStartDate] = useState('');

 const sortedTasks = useMemo(() => sortTasksByDueDate(project.tasks || []), [project.tasks]);

 // --- Task groups (optional; a project without groups renders exactly as before) ---
 const isGrouped = hasGroups(project);
 const sections = useMemo(() => buildSections(project), [project]);
 const [showAddGroup, setShowAddGroup] = useState(false);
 const [newGroupName, setNewGroupName] = useState('');
 const [groupError, setGroupError] = useState<string | null>(null);
 const [ungroupedCollapsed, setUngroupedCollapsed] = useState(false);

 // Every task/group change goes through here so stale groupIds are cleaned on save.
 const update = (next: Project) => onUpdateProject(cleanOrphanGroupRefs(next));

 const handleAddGroup = () => {
   const err = validateGroupName(newGroupName, project.groups);
   if (err) { setGroupError(err); return; }
   update(addGroup(project, newGroupName));
   setNewGroupName('');
   setGroupError(null);
   setShowAddGroup(false);
 };

 const handleAddTaskToSection = (sectionId: string, title: string, dueDate: string) => {
   const newTask: Task = {
     id: crypto.randomUUID(),
     title: title.trim(),
     isCompleted: false,
     dueDate: dueDate || undefined,
     ...(sectionId !== UNGROUPED_ID ? { groupId: sectionId } : {}),
   };
   update({ ...project, tasks: [...project.tasks, newTask] });
 };

 const moveTargets = sections
   .filter(s => s.group || s.id === UNGROUPED_ID)
   .map(s => ({ id: s.id, name: s.group ? s.group.name : 'Ungrouped' }));

 // --- Bulk select (grouped projects only) ---
 const [selectMode, setSelectMode] = useState(false);
 const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
 const exitSelectMode = () => { setSelectMode(false); setSelectedIds(new Set()); };
 const toggleSelected = (taskId: string) => setSelectedIds(prev => {
   const next = new Set(prev);
   if (next.has(taskId)) next.delete(taskId); else next.add(taskId);
   return next;
 });
 const setSectionSelected = (taskIds: string[], selected: boolean) => setSelectedIds(prev => {
   const next = new Set(prev);
   taskIds.forEach(id => (selected ? next.add(id) : next.delete(id)));
   return next;
 });
 const handleBulkMove = (targetId: string) => {
   if (selectedIds.size === 0) return;
   update(moveTasksToGroup(project, [...selectedIds], targetId));
   exitSelectMode();
 };
 const handleBulkComplete = () => {
   if (selectedIds.size === 0) return;
   update(completeTasks(project, [...selectedIds]));
   exitSelectMode();
 };

 const startEditingTask = (task: Task) => {
   setEditingTaskId(task.id);
   setEditingTaskTitle(task.title);
   setEditingTaskDueDate(task.dueDate || '');
   setEditingTaskStartDate(task.startDate || '');
 };

 const saveEditedTask = (taskId: string) => {
   if (!editingTaskTitle.trim()) return;
   const updatedTasks = project.tasks.map(t =>
     t.id === taskId ? { ...t, title: editingTaskTitle.trim(), dueDate: editingTaskDueDate || undefined, startDate: editingTaskStartDate || undefined } : t
   );
   update({ ...project, tasks: updatedTasks });
   setEditingTaskId(null);
 };

 const handleToggleTask = (taskId: string) => {
 const updatedTasks = project.tasks.map(t =>
 t.id === taskId ? { 
 ...t, 
 isCompleted: !t.isCompleted, 
 completedAt: !t.isCompleted ? new Date().toISOString() : undefined 
 } : t
 );
 update({ ...project, tasks: updatedTasks });
 };

 const handleDeleteTask = (taskId: string) => {
 const updatedTasks = project.tasks.filter(t => t.id !== taskId);
 update({ ...project, tasks: updatedTasks });
 };

 const handleCreateTask = (e: React.FormEvent) => {
 e.preventDefault();
 if (!newTaskTitle.trim()) return;
 const newTask: Task = { id: crypto.randomUUID(), title: newTaskTitle.trim(), isCompleted: false, dueDate: newTaskDueDate || undefined, startDate: newTaskStartDate || undefined };
 update({ ...project, tasks: [...project.tasks, newTask] });
 setNewTaskTitle('');
 setNewTaskDueDate('');
 setNewTaskStartDate('');
 };

  const handleToggleProjectCompletion = () => {
    const isNowCompleted = !project.isCompleted;
    onUpdateProject({ 
      ...project, 
      isCompleted: isNowCompleted, 
      status: isNowCompleted ? 'completed' : 'in-progress',
      completedAt: isNowCompleted ? new Date().toISOString() : undefined 
    });
  };

  const handleStatusChange = (newStatus: Project['status']) => {
    onUpdateProject({ 
      ...project, 
      status: newStatus,
      isCompleted: newStatus === 'completed',
      completedAt: newStatus === 'completed' ? (project.completedAt || new Date().toISOString()) : undefined
    });
  };

  const handleDueDateChange = (newDate: string) => {
    onUpdateProject({ 
      ...project, 
      dueDate: newDate
    });
  };

 const saveEdits = (e: React.FormEvent) => {
 e.preventDefault();
 if (!formData.title.trim()) return;
 onUpdateProject({
 ...project,
 title: formData.title.trim(),
 startDate: formData.startDate,
 dueDate: formData.dueDate,
 priority: formData.priority,
 waitingOn: formData.waitingOn.trim() || undefined,
 status: formData.status as any,
 // If status changed to completed, mark isCompleted
 isCompleted: formData.status === 'completed' ? true : project.isCompleted,
 completedAt: formData.status === 'completed' && !project.completedAt ? new Date().toISOString() : project.completedAt
 });
 setIsEditing(false);
 if (mode === 'create') onClose();
 };

  const priority = getProjectPriorityInfo(project);
  const projectPriority = getProjectPriority(project);

  const detailActions = !isEditing && (
    <div className="flex gap-2">
      {!project.isCompleted && (
        <button
          onClick={handleToggleProjectCompletion}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95"
        >
          Complete
        </button>
      )}
      <button
        onClick={() => {
          setFormData({
            title: project.title,
            startDate: project.startDate || '',
            dueDate: project.dueDate,
            priority: getProjectPriority(project),
            waitingOn: project.waitingOn || '',
            status: project.status || 'not-started'
          });
          setIsEditing(true);
        }}
        className="px-4 py-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-300 transition-colors border border-zinc-200 dark:border-zinc-700"
      >
        Edit
      </button>
      <button
        onClick={() => {
          if (confirm('Are you sure you want to delete this project?')) {
            onDeleteProject(project.id);
          }
        }}
        className="px-4 py-2 bg-rose-50 dark:bg-rose-900/10 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold hover:bg-rose-100 dark:hover:bg-rose-900/20 transition-colors border border-rose-100 dark:border-rose-900/20"
      >
        Delete
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={true}
      onClose={isEditing && mode !== 'create' ? () => setIsEditing(false) : onClose}
      title={isEditing ? (mode === 'create' ? 'Create New Project' : 'Edit Project Details') : project.title}
      onSubmit={isEditing ? saveEdits : undefined}
      submitText={mode === 'create' ? 'Create Project' : 'Save Changes'}
      accentColor="blue"
      footerControls={detailActions}
    >
 {isEditing ? (
 <DynamicForm
 sections={[
 {
 id: 'project_details',
 title: '',
 fields: [
 { name: 'title', label: 'Project Title', type: 'text', required: true, fullWidth: true, placeholder: 'Project Title' },
 { name: 'startDate', label: 'Start Date', type: 'date' },
 { name: 'dueDate', label: 'Due Date', type: 'date', required: true },
 {
 name: 'status', label: 'Status', type: 'select',
 options: [
 { value: 'not-started', label: 'Not Started' },
 { value: 'in-progress', label: 'In Progress' },
 { value: 'on-hold', label: 'On Hold' },
 { value: 'completed', label: 'Completed' }
 ]
 },
 {
 name: 'priority', label: 'Priority', type: 'select',
 options: [
 { value: 'critical', label: 'Critical' },
 { value: 'important', label: 'Important' },
 { value: 'normal', label: 'Normal' }
 ]
 },
 { name: 'waitingOn', label: 'Waiting On', type: 'text', fullWidth: true, placeholder: 'e.g. Client feedback, approval, another task…' }
 ]
 }
 ]}
 formData={formData}
 accentColor="blue"
 onChange={(name, value) => setFormData(prev => ({ ...prev, [name]: value }))}
 />
 ) : (
 <div className="flex flex-col gap-6">
 <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-white dark:bg-zinc-900/40 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-sm">
  <div className="flex flex-col gap-1.5">
    <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest leading-none">Bucket</span>
    <span className="text-[13px] font-bold text-teal-600 dark:text-teal-400">{project.bucketId}</span>
  </div>
  <div className="flex flex-col gap-1.5">
    <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest leading-none">Status</span>
    <select
      value={project.status}
      onChange={(e) => handleStatusChange(e.target.value as any)}
      className="text-[13px] font-bold text-zinc-700 dark:text-zinc-200 bg-zinc-50/50 dark:bg-zinc-800/50 border border-zinc-200/50 dark:border-zinc-700/50 rounded-lg px-2 py-0.5 -ml-2 w-fit cursor-pointer hover:border-teal-500/50 transition-colors outline-none focus:ring-1 focus:ring-teal-500/30 appearance-none"
    >
      <option value="not-started">Not Started</option>
      <option value="in-progress">In Progress</option>
      <option value="on-hold">On Hold</option>
      <option value="completed">Completed</option>
    </select>
  </div>
  <div className="flex flex-col gap-1.5">
    <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest leading-none">Health</span>
    <span className={`text-[13px] font-bold ${priority.text}`}>{priority.label}</span>
    {priority.reason && (
      <span className={`text-[11px] font-medium opacity-80 ${priority.text}`}>{priority.reason}</span>
    )}
  </div>
  <div className="flex flex-col gap-1.5">
    <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest leading-none">Priority</span>
    <div className="flex items-center gap-1.5">
      {projectPriority === 'critical' && (
        <>
          <svg className="text-rose-500 shrink-0" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
          <span className="text-[13px] font-bold text-rose-500">Critical</span>
        </>
      )}
      {projectPriority === 'important' && (
        <>
          <svg className="text-amber-500 shrink-0" xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
          <span className="text-[13px] font-bold text-amber-500">Important</span>
        </>
      )}
      {projectPriority === 'normal' && (
        <span className="text-[13px] font-bold text-zinc-400">Normal</span>
      )}
    </div>
  </div>

  <div className="col-span-2 flex flex-col gap-1.5 border-t border-zinc-100 dark:border-zinc-800/50 pt-3 mt-1">
    <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest leading-none">Period</span>
    <div className="flex items-center gap-2 text-[13px] font-bold text-zinc-600 dark:text-zinc-400">
      <span>{project.startDate ? new Date(project.startDate + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No start'}</span>
      <span className="opacity-30">→</span>
      <input
        type="date"
        value={project.dueDate}
        onChange={(e) => handleDueDateChange(e.target.value)}
        className={`bg-zinc-50/50 dark:bg-zinc-800/50 border border-zinc-200/50 dark:border-zinc-700/50 rounded-lg px-2 py-0.5 -ml-1 cursor-pointer hover:border-teal-500/50 transition-colors outline-none focus:ring-1 focus:ring-teal-500/30 text-[12px] ${priority.label === 'Off Track' ? 'text-rose-500' : 'text-zinc-800 dark:text-zinc-200'}`}
      />
    </div>
  </div>

  {project.waitingOn && (
    <div className="col-span-2 flex flex-col gap-1.5 border-t border-zinc-100 dark:border-zinc-800/50 pt-3 mt-1">
      <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest leading-none">Waiting On</span>
      <div className="flex items-center gap-1.5 text-[13px] font-bold text-amber-600 dark:text-amber-400">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
        <span className="break-words">{project.waitingOn}</span>
      </div>
    </div>
  )}
 </div>

 <div className="flex flex-col gap-4">
 <h3 className="text-sm font-semibold uppercase text-zinc-400 flex justify-between items-center gap-2">
 Tasks
 <span className="flex items-center gap-3">
   {!isGrouped && !showAddGroup && (project.tasks?.length || 0) < GROUPING_PROMPT_MIN_TASKS && (
     <button type="button" onClick={() => setShowAddGroup(true)} className="normal-case text-xs font-semibold text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
       Group tasks
     </button>
   )}
   {isGrouped && !showAddGroup && !selectMode && (
     <>
       <button type="button" onClick={() => setSelectMode(true)} className="normal-case text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors">
         Select
       </button>
       <button type="button" onClick={() => setShowAddGroup(true)} className="normal-case text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 transition-colors">
         + Add group
       </button>
     </>
   )}
   <span className="text-zinc-500">{project.tasks?.filter(t => t.isCompleted).length || 0} / {project.tasks?.length || 0}</span>
 </span>
 </h3>

 {!isGrouped && !showAddGroup && (project.tasks?.length || 0) >= GROUPING_PROMPT_MIN_TASKS && (
   <button
     type="button"
     onClick={() => setShowAddGroup(true)}
     className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 text-left text-xs text-zinc-500 dark:text-zinc-400 hover:border-teal-500/50 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
   >
     <span>{project.tasks.length} tasks. Easier to scan in groups.</span>
     <span className="font-semibold shrink-0">Organise into groups</span>
   </button>
 )}

 {showAddGroup && (
   <div className="flex flex-col gap-1.5">
     <div className="flex items-center gap-2">
       <input
         autoFocus
         value={newGroupName}
         onChange={(e) => { setNewGroupName(e.target.value); setGroupError(null); }}
         onKeyDown={(e) => {
           if (e.key === 'Enter') { e.preventDefault(); handleAddGroup(); }
           if (e.key === 'Escape') { setShowAddGroup(false); setNewGroupName(''); setGroupError(null); }
         }}
         placeholder="Group name, e.g. Shop setup"
         aria-label="New group name"
         aria-invalid={!!groupError}
         className="flex-1 min-w-0 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
       />
       <button type="button" onClick={handleAddGroup} disabled={!newGroupName.trim()} className="px-3 py-2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg text-sm font-semibold disabled:opacity-50">Add</button>
       <button type="button" onClick={() => { setShowAddGroup(false); setNewGroupName(''); setGroupError(null); }} className="px-2 py-2 text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300">Cancel</button>
     </div>
     {groupError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{groupError}</p>}
     {!isGrouped && <p className="text-xs text-zinc-400">Existing tasks start in Ungrouped. Move them with the folder icon on each task.</p>}
   </div>
 )}

 {isGrouped && selectMode && (
   <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border border-teal-200 dark:border-teal-900/50 bg-teal-50 dark:bg-zinc-900 shadow-sm" role="toolbar" aria-label="Bulk actions">
     <span className="text-sm font-semibold text-teal-700 dark:text-teal-300 mr-auto" aria-live="polite">
       {selectedIds.size === 0 ? 'Tick tasks to select them' : `${selectedIds.size} selected`}
     </span>
     <label className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 ${selectedIds.size === 0 ? 'opacity-50' : 'cursor-pointer hover:border-teal-500/50'}`}>
       Move selected to group…
       <select
         value=""
         disabled={selectedIds.size === 0}
         onChange={(e) => { if (e.target.value) handleBulkMove(e.target.value); }}
         aria-label="Move selected tasks to group"
         className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
       >
         <option value="" disabled>Move selected to group…</option>
         {moveTargets.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
       </select>
     </label>
     <button type="button" onClick={handleBulkComplete} disabled={selectedIds.size === 0} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50">
       Mark done
     </button>
     <button type="button" onClick={exitSelectMode} className="px-2 py-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300">
       Cancel
     </button>
   </div>
 )}

 {isGrouped ? (
   <div className="flex flex-col gap-3">
     {sections.map(section => {
       if (!section.group && section.tasks.length === 0) return null; // hide empty Ungrouped
       return (
         <TaskGroupSection
           key={section.id}
           section={section}
           collapsed={section.group ? section.group.collapsed : ungroupedCollapsed}
           onToggleCollapsed={() => section.group
             ? update(setGroupCollapsed(project, section.group.id, !section.group.collapsed))
             : setUngroupedCollapsed(c => !c)}
           validateName={(name: string) => validateGroupName(name, project.groups, section.group?.id)}
           onRename={(name: string) => section.group && update(renameGroup(project, section.group.id, name))}
           onDelete={() => {
             if (!section.group) return;
             const n = section.tasks.length;
             const msg = n > 0
               ? `Delete the group "${section.group.name}"? Its ${n} task${n === 1 ? '' : 's'} will move to Ungrouped. No tasks are deleted.`
               : `Delete the empty group "${section.group.name}"?`;
             if (confirm(msg)) update(deleteGroup(project, section.group.id));
           }}
           onAddTask={(title: string, due: string) => handleAddTaskToSection(section.id, title, due)}
           selectMode={selectMode}
           selectedIds={selectedIds}
           onSelectSection={setSectionSelected}
           renderTask={(task: Task, index: number) => (
             <TaskRow
               key={task.id}
               task={task}
               index={index}
               onToggle={handleToggleTask}
               onDelete={handleDeleteTask}
               onEditStart={startEditingTask}
               isEditing={editingTaskId === task.id}
               editTitle={editingTaskTitle}
               setEditTitle={setEditingTaskTitle}
               editDueDate={editingTaskDueDate}
               setEditDueDate={setEditingTaskDueDate}
               editStartDate={editingTaskStartDate}
               setEditStartDate={setEditingTaskStartDate}
               onEditSave={saveEditedTask}
               onEditCancel={() => setEditingTaskId(null)}
               moveTargets={moveTargets.filter(m => m.id !== section.id)}
               onMove={(taskId: string, targetId: string) => update(moveTasksToGroup(project, [taskId], targetId))}
               selectMode={selectMode}
               selected={selectedIds.has(task.id)}
               onSelect={toggleSelected}
             />
           )}
         />
       );
     })}
   </div>
 ) : (
 <>
 {!project.tasks || project.tasks.length === 0 ? (
 <div className="text-center py-6 border border-dashed rounded-xl border-zinc-200 dark:border-zinc-800 text-zinc-500">
 No tasks defined.
 </div>
 ) : (
   <div className="space-y-2">
   {sortedTasks.map((task, index) => (
     <TaskRow
       key={task.id}
       task={task}
       index={index}
       onToggle={handleToggleTask}
       onDelete={handleDeleteTask}
       onEditStart={startEditingTask}
       isEditing={editingTaskId === task.id}
       editTitle={editingTaskTitle}
       setEditTitle={setEditingTaskTitle}
       editDueDate={editingTaskDueDate}
       setEditDueDate={setEditingTaskDueDate}
       editStartDate={editingTaskStartDate}
       setEditStartDate={setEditingTaskStartDate}
       onEditSave={saveEditedTask}
       onEditCancel={() => setEditingTaskId(null)}
     />
   ))}
   </div>
 )}

 <div className="space-y-2">
 <GrowingTextarea
 placeholder="New task..."
 value={newTaskTitle}
 onChange={setNewTaskTitle}
 onKeyDown={(e) => {
 if (e.key === 'Enter') {
 e.preventDefault();
 handleCreateTask(e as any);
 }
 }}
 className="w-full bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
 />
 <div className="flex flex-wrap items-center gap-2">
 <DateField label="Start" value={newTaskStartDate} onChange={setNewTaskStartDate} />
 <DateField label="Due" value={newTaskDueDate} onChange={setNewTaskDueDate} />
 <button onClick={handleCreateTask} disabled={!newTaskTitle} type="button" className="ml-auto px-4 py-2 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg text-sm font-semibold disabled:opacity-50">Add</button>
 </div>
 </div>
 </>
 )}
 </div>
 </div>
 )}
 </Modal>
 );
}

/** One collapsible group of tasks: header with name, done/total and progress, then its tasks and an add box. */
function TaskGroupSection({
  section,
  collapsed,
  onToggleCollapsed,
  validateName,
  onRename,
  onDelete,
  onAddTask,
  renderTask,
  selectMode = false,
  selectedIds,
  onSelectSection,
}: {
  section: TaskSection;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  validateName: (name: string) => string | null;
  onRename: (name: string) => void;
  onDelete: () => void;
  onAddTask: (title: string, dueDate: string) => void;
  renderTask: (task: Task, index: number) => React.ReactNode;
  selectMode?: boolean;
  selectedIds?: Set<string>;
  onSelectSection?: (taskIds: string[], selected: boolean) => void;
}) {
  const isUngrouped = !section.group;
  const name = section.group ? section.group.name : 'Ungrouped';
  const done = section.tasks.filter(t => t.isCompleted).length;
  const total = section.tasks.length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  // Open tasks first (nearest due date), undated after, completed folded away at the bottom.
  const { open: openTasks, completed: completedTasks } = useMemo(() => sortGroupTasks(section.tasks), [section.tasks]);
  const [showCompleted, setShowCompleted] = useState(false);
  const completedId = `task-group-${section.id}-completed`;
  const visibleIds = [...openTasks, ...(showCompleted ? completedTasks : [])].map(t => t.id);
  const selectedHere = visibleIds.filter(id => selectedIds?.has(id)).length;
  const allSelected = visibleIds.length > 0 && selectedHere === visibleIds.length;
  const bodyId = `task-group-${section.id}`;

  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDue, setNewDue] = useState('');

  const saveRename = () => {
    if (draftName.trim() === name) { setRenaming(false); setRenameError(null); return; }
    const err = validateName(draftName);
    if (err) { setRenameError(err); return; }
    onRename(draftName);
    setRenaming(false);
    setRenameError(null);
  };

  const addTask = () => {
    if (!newTitle.trim()) return;
    onAddTask(newTitle, newDue);
    setNewTitle('');
    setNewDue('');
  };

  return (
    <section className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30">
      <div className="flex items-center gap-2 px-3 py-2">
        {selectMode && visibleIds.length > 0 && (
          <input
            type="checkbox"
            checked={allSelected}
            ref={(el) => { if (el) el.indeterminate = selectedHere > 0 && !allSelected; }}
            onChange={() => onSelectSection?.(visibleIds, !allSelected)}
            aria-label={`Select all shown tasks in ${name}`}
            className="w-4 h-4 shrink-0 accent-teal-600 cursor-pointer"
          />
        )}
        {renaming ? (
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={draftName}
                onChange={(e) => { setDraftName(e.target.value); setRenameError(null); }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); saveRename(); }
                  if (e.key === 'Escape') { setRenaming(false); setDraftName(name); setRenameError(null); }
                }}
                aria-label="Group name"
                aria-invalid={!!renameError}
                className="flex-1 min-w-0 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button type="button" onClick={saveRename} className="text-teal-600 dark:text-teal-400 p-1.5 bg-teal-50 dark:bg-teal-500/10 rounded-md" aria-label="Save group name">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
              </button>
              <button type="button" onClick={() => { setRenaming(false); setDraftName(name); setRenameError(null); }} className="text-zinc-500 p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-md" aria-label="Cancel rename">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            {renameError && <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{renameError}</p>}
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls={bodyId}
            title={name}
            className="flex-1 min-w-0 flex items-center gap-2 text-left"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-zinc-400 transition-transform ${collapsed ? '-rotate-90' : ''}`}><polyline points="6 9 12 15 18 9" /></svg>
            {/* Truncated while collapsed; the full name shows once the section is open, or on hover. */}
            <span className={`text-sm font-semibold min-w-0 ${collapsed ? 'truncate' : 'break-words'} ${isUngrouped ? 'text-zinc-500 dark:text-zinc-400 italic' : 'text-zinc-800 dark:text-zinc-200'}`}>{name}</span>
            <span className="ml-auto shrink-0 text-xs font-semibold text-zinc-500 tabular-nums">{done}/{total}</span>
          </button>
        )}
        {!isUngrouped && !renaming && !selectMode && (
          <div className="flex items-center shrink-0">
            <button type="button" onClick={() => { setDraftName(name); setRenaming(true); }} className="p-1.5 text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors" title="Rename group" aria-label={`Rename group ${name}`}>
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
            </button>
            <button type="button" onClick={onDelete} className="p-1.5 text-zinc-400 hover:text-rose-500 transition-colors" title="Delete group (tasks move to Ungrouped)" aria-label={`Delete group ${name}`}>
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
            </button>
          </div>
        )}
      </div>
      <div className="mx-3 mb-2 h-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden" role="progressbar" aria-label={`${name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="h-full bg-teal-500 transition-all" style={{ width: `${pct}%` }} />
      </div>

      {!collapsed && (
        <div id={bodyId} className="px-3 pb-3 flex flex-col gap-2">
          {section.tasks.length === 0 && (
            <p className="text-xs text-zinc-400 italic px-1">No tasks in this group yet.</p>
          )}
          {section.tasks.length > 0 && openTasks.length === 0 && (
            <p className="text-xs text-zinc-400 italic px-1">All tasks in this group are done.</p>
          )}
          {openTasks.map((task, i) => renderTask(task, i))}
          {completedTasks.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setShowCompleted(v => !v)}
                aria-expanded={showCompleted}
                aria-controls={completedId}
                className="flex items-center gap-1.5 px-1 py-1 text-xs font-semibold text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors w-fit"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${showCompleted ? '' : '-rotate-90'}`} aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>
                Completed ({completedTasks.length})
              </button>
              {showCompleted && (
                <div id={completedId} className="flex flex-col gap-2">
                  {completedTasks.map((task, i) => renderTask(task, openTasks.length + i))}
                </div>
              )}
            </>
          )}
          {!selectMode && (
          <div className="flex items-center gap-2 pt-1">
            <GrowingTextarea
              placeholder="+ Add task"
              value={newTitle}
              onChange={setNewTitle}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTask(); } }}
              aria-label={`Add task to ${name}`}
              className="flex-1 min-w-0 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {newTitle.trim() && (
              <>
                <DateField label="Due" value={newDue} onChange={setNewDue} compact />
                <button type="button" onClick={addTask} className="px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-lg text-sm font-semibold">Add</button>
              </>
            )}
          </div>
          )}
        </div>
      )}
    </section>
  );
}

/** "Move to group..." control. A native select sits over the icon so it works with mouse, touch and keyboard. */
function MoveToGroupButton({ targets, onMove }: { targets: { id: string; name: string }[]; onMove: (targetId: string) => void }) {
  if (targets.length === 0) return null;
  return (
    <label className="relative p-1.5 text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 focus-within:text-teal-600 transition-colors cursor-pointer" title="Move to group...">
      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /><polyline points="12 11 15 14 12 17" /><line x1="8" y1="14" x2="15" y2="14" /></svg>
      <select
        value=""
        onChange={(e) => { if (e.target.value) onMove(e.target.value); }}
        aria-label="Move to group"
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        <option value="" disabled>Move to group...</option>
        {targets.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
    </label>
  );
}

function TaskRow({
  task,
  index,
  moveTargets,
  onMove,
  selectMode,
  selected,
  onSelect,
  onToggle,
  onDelete,
  onEditStart,
  isEditing,
  editTitle,
  setEditTitle,
  editDueDate,
  setEditDueDate,
  editStartDate,
  setEditStartDate,
  onEditSave,
  onEditCancel
}: any) {
  const dueBadge = getDueDateBadge(task.dueDate, task.isCompleted);
  const startBadge = getStartBadge(task.startDate, task.isCompleted);

  return (
    <div
      className={`group flex items-center justify-between p-3 rounded-xl border bg-white dark:bg-zinc-900 gap-2 shadow-sm ${selectMode && selected ? 'border-teal-400 dark:border-teal-600 ring-1 ring-teal-400/40' : 'border-zinc-200 dark:border-zinc-800'}`}
    >
      {selectMode && !isEditing ? (
        <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
          <input
            type="checkbox"
            checked={!!selected}
            onChange={() => onSelect(task.id)}
            className="w-4 h-4 shrink-0 accent-teal-600 cursor-pointer"
          />
          <span className={`font-medium text-sm flex items-center gap-2 min-w-0 ${task.isCompleted ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
            <span className="text-zinc-400 shrink-0">{index + 1}.</span>
            <span className="break-words">{task.title}</span>
          </span>
        </label>
      ) : isEditing ? (
        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex items-center gap-2 min-w-0">
          <span className="text-zinc-400 font-medium text-sm shrink-0">{index + 1}.</span>
          <GrowingTextarea
            autoFocus
            value={editTitle}
            onChange={setEditTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); onEditSave(task.id); }
              if (e.key === 'Escape') onEditCancel();
            }}
            className="flex-1 min-w-0 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          </div>
          <div className="flex flex-wrap items-center gap-2">
          <DateField label="Start" value={editStartDate} onChange={setEditStartDate} compact />
          <DateField label="Due" value={editDueDate} onChange={setEditDueDate} compact />
          <div className="ml-auto flex items-center gap-2">
          <button onClick={() => onEditSave(task.id)} className="text-teal-600 hover:text-teal-700 dark:text-teal-400 p-1.5 bg-teal-50 dark:bg-teal-500/10 rounded-md">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
          </button>
          <button onClick={onEditCancel} className="text-zinc-500 hover:text-zinc-700 p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-md">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
          </div>
          </div>
        </div>
      ) : (
        <>
          <button onClick={() => onToggle(task.id)} className="flex items-center gap-3 text-left flex-1 min-w-0">
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${task.isCompleted ? 'bg-teal-500 border-teal-500 text-white' : 'border-zinc-300 dark:border-zinc-600'}`}>
              {task.isCompleted && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg>}
            </div>
            <span className={`font-medium text-sm flex items-center gap-2 ${task.isCompleted ? 'line-through text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
              <span className="text-zinc-400 shrink-0">{index + 1}.</span>
              <span className="break-words">{task.title}</span>
            </span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {startBadge && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300">
                {startBadge}
              </span>
            )}
            {dueBadge && (
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${dueBadge.classes}`}>
                {dueBadge.label}
              </span>
            )}
            {moveTargets && onMove && (
              <MoveToGroupButton targets={moveTargets} onMove={(targetId) => onMove(task.id, targetId)} />
            )}
            <button onClick={() => onEditStart(task)} className="p-1.5 text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 transition-colors" title="Edit Task">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" /></svg>
            </button>
            <button onClick={() => onDelete(task.id)} className="p-1.5 text-zinc-400 hover:text-rose-500 transition-colors" title="Delete Task">
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function getDueDateBadge(dueDate: string | undefined, isCompleted: boolean) {
  if (!dueDate) return null;

  const due = new Date(dueDate + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  const label = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  let classes = 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400';
  if (!isCompleted) {
    if (diffDays < 0) classes = 'bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400';
    else if (diffDays <= 2) classes = 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400';
  }

  return { label, classes };
}

/** "Starts 2 Dec", only while the start date is still ahead. */
function getStartBadge(startDate: string | undefined, isCompleted: boolean): string | null {
  if (!startDate || isCompleted) return null;
  const start = new Date(startDate + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (start.getTime() <= today.getTime()) return null;
  return `Starts ${start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}

/** One-line text box that grows taller to show everything typed, instead of scrolling sideways. */
function GrowingTextarea({ value, onChange, className, ...rest }: Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> & { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      className={`resize-none overflow-hidden leading-snug ${className || ''}`}
      {...rest}
    />
  );
}

function DateField({ label, value, onChange, compact }: { label: string; value: string; onChange: (v: string) => void; compact?: boolean }) {
  return (
    <label className={`flex items-center gap-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg pl-2.5 pr-1 focus-within:ring-2 focus-within:ring-teal-500 ${compact ? 'py-0.5' : 'py-1'}`}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        title={`${label} date (optional)`}
        className="bg-transparent px-1 py-1 text-sm text-zinc-600 dark:text-zinc-300 focus:outline-none"
      />
    </label>
  );
}
