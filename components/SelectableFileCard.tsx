"use client";

import { memo } from "react";
import Card from "./Card";
import LazyFileActions from "./LazyFileActions";

interface Props {
  file: CloudenceFile;
  folders?: CloudenceFolder[];
  selected?: boolean;
  selectionDisabled?: boolean;
  onSelect: (id: string) => void;
}

function SelectableFileCard({
  file,
  folders,
  selected = false,
  selectionDisabled,
  onSelect,
}: Props) {
  return (
    <Card
      file={file}
      folders={folders}
      selection={
        <input
          type="checkbox"
          aria-label={`Select ${file.name}`}
          checked={selected}
          disabled={selectionDisabled || file.pending}
          onChange={() => onSelect(file.$id)}
          className="size-3.5 shrink-0 rounded accent-teal-700"
        />
      }
      actions={<LazyFileActions file={file} folders={folders} />}
    />
  );
}

// Changing the parent's layout does not re-render all the interactive cards.
export default memo(SelectableFileCard);
