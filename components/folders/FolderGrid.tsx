"use client";

import { useId, type ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useFolderOrder } from "@/hooks/use-folder-order";
import SortableFolderCard from "./SortableFolderCard";

export default function FolderGrid({ section, folders, location, actions, disabled, children }: {
  section: string; folders: CloudenceFolder[]; location: (id: string) => string;
  actions: (folder: CloudenceFolder) => ReactNode; disabled: boolean; children: ReactNode;
}) {
  const id = useId();
  const { ordered, reorder, ready, error } = useFolderOrder(section, folders);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  return (
    <>
      <DndContext id={id} sensors={sensors} collisionDetection={closestCenter}
        onDragEnd={({ active, over }) => { if (over && !disabled) reorder(String(active.id), String(over.id)); }}
        accessibility={{ screenReaderInstructions: { draggable: "Press Space to pick up a folder. Use the arrow keys to move it, Space to drop, or Escape to cancel." } }}>
        <SortableContext items={ordered.map((folder) => folder.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {ordered.map((folder) => <SortableFolderCard key={folder.id} folder={folder} href={location(folder.id)}
              actions={actions(folder)} disabled={disabled || !ready || ordered.length < 2} />)}
            {children}
          </div>
        </SortableContext>
      </DndContext>
      {error && <p role="status" className="text-xs text-slate-500">{error}</p>}
    </>
  );
}
