"use client";

import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LayoutGrid, List } from "lucide-react";

export type ViewType = "list" | "grid";

interface ViewToggleProps {
    view: ViewType;
    onChange: (view: ViewType) => void;
    className?: string;
}

const VIEWS = [
    { id: "list", label: "List View", Icon: List },
    { id: "grid", label: "Grid View", Icon: LayoutGrid },
] as const;

export const ViewToggle = ({
    view = "list",
    onChange,
    className,
}: ViewToggleProps) => {
    return (
        <TooltipProvider>
            <div
                className={cn(
                    "inline-flex h-10 shrink-0 items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white sm:h-9",
                    className
                )}
            >
                {VIEWS.map(({ id, label, Icon }, index) => {
                    const isActive = view === id;

                    return (
                        <Tooltip key={id}>
                            <TooltipTrigger asChild>
                                <button
                                    onClick={() => onChange(id)}
                                    type="button"
                                    aria-label={`Switch to ${id} view`}
                                    aria-pressed={isActive}
                                    data-ui-sound={isActive ? "none" : "select"}
                                    className={cn(
                                        "relative flex w-10 items-center justify-center transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600",
                                        index !== VIEWS.length - 1 && "border-r border-gray-200",
                                        isActive ? "bg-teal-50 text-teal-800" : "text-slate-500 hover:bg-slate-50"
                                    )}
                                >
                                    <Icon
                                        className="size-4"
                                        strokeWidth={2}
                                    />
                                </button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p className="text-xs">{label}</p>
                            </TooltipContent>
                        </Tooltip>
                    );
                })}
            </div>
        </TooltipProvider>
    );
};
