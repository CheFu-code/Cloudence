"use client";

import React, { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
    scale,
    transition as motionTransition,
    useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { Clock3, Loader2, ScanText, Search as SearchIcon, X } from "lucide-react";
import { useFileSearch } from "@/hooks/use-file-search";
import { useSearchHistory } from "@/hooks/use-search-history";

import { Input } from "@/components/ui/input";
import PresenceSurface, { PresenceGroup } from "@/components/PresenceSurface";
import Thumbnail from "@/components/Thumbnail";
import FormattedDateTime from "@/components/FormattedDateTime";
import { useContentIndex } from "./ContentIndexProvider";
const ContentSearchPanel = dynamic(() => import("./ContentSearchPanel"), {
    loading: () => (
        <p className="p-2 text-xs text-slate-500">Opening content search…</p>
    ),
});
const Search = () => {
    const [contentMode, setContentMode] = useState(false);
    const [visible, setVisible] = useState(false);
    const searchInput = useRef<HTMLInputElement>(null);
    const { jobs } = useContentIndex();
    const { history, saveSearch, removeSearch, clearHistory } = useSearchHistory();
    const [historyMessage, setHistoryMessage] = useState("");
    const indexing = jobs.filter(
        (job) => job.state === "processing" || job.stage === "Waiting to index",
    ).length;
    const { query, setQuery, results, open, loading, error, handleClickItem } =
        useFileSearch(!contentMode);
    const dropdownTransition = useTempoTransition(motionTransition.menu);
    const returnFocusToSearch = useCallback(
        () => searchInput.current?.focus(),
        [],
    );
    return (
        <div
            className="search"
            role="search"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                    setVisible(false);
            }}
            onKeyDown={(event) => {
                if (event.key === "Escape") setVisible(false);
                if (
                    event.key === "Enter" &&
                    event.target instanceof HTMLInputElement &&
                    query.trim()
                ) {
                    saveSearch(query);
                    setHistoryMessage("Saved to recent searches");
                }
            }}
        >
            <div className="search-input-wrapper">
                {contentMode ? (
                    <ScanText
                        className="size-[18px] shrink-0 text-teal-700"
                        aria-hidden="true"
                    />
                ) : (
                    <SearchIcon
                        className="size-[18px] shrink-0 text-slate-600"
                        aria-hidden="true"
                    />
                )}
                <Input
                    ref={searchInput}
                    value={query}
                    placeholder={
                        contentMode ? "Search inside files…" : "Search files…"
                    }
                    aria-label={
                        contentMode ? "Search file contents" : "Search files"
                    }
                    aria-expanded={visible && (
                        contentMode || open || loading || query.trim().length === 0
                    )}
                    onFocus={() => setVisible(true)}
                    className="search-input min-w-0"
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setHistoryMessage("");
                        setVisible(true);
                    }}
                />
                <button
                    type="button"
                    aria-label={
                        contentMode
                            ? "Switch to filename search"
                            : "Switch to content search"
                    }
                    aria-pressed={contentMode}
                    onClick={() => {
                        setContentMode((value) => !value);
                        setVisible(true);
                    }}
                    className="shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 outline-none hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                    {contentMode
                        ? "Contents"
                        : indexing
                          ? `Indexing · ${indexing}`
                          : "File names"}
                </button>

                <PresenceGroup initial={false}>
                    {visible && contentMode && (
                        <PresenceSurface
                            key="content-search"
                            className="search-result !max-h-[min(65dvh,560px)] !gap-0 overflow-y-auto !p-3"
                            style={{ transformOrigin: "top left" }}
                            initial={{ opacity: 0, scale: scale.menu }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{
                                opacity: 0,
                                scale: scale.menu,
                                transition: dropdownTransition,
                            }}
                            transition={dropdownTransition}
                            onExitStart={returnFocusToSearch}
                        >
                            <ContentSearchPanel query={query} />
                            {query.trim() && !historyMessage && (
                                <p className="px-2 pt-2 text-xs text-slate-500">
                                    Press Enter to save this search to recent searches.
                                </p>
                            )}
                            {historyMessage && (
                                <p className="px-2 pt-2 text-xs text-teal-700" role="status">{historyMessage}</p>
                            )}
                        </PresenceSurface>
                    )}
                    {visible && !contentMode && (open || loading || query.trim().length === 0) && (
                        <PresenceSurface
                            key="file-search"
                            className="search-result !max-h-[min(65dvh,560px)] !gap-2 overflow-y-auto"
                            style={{ transformOrigin: "top left" }}
                            initial={{ opacity: 0, scale: scale.menu }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{
                                opacity: 0,
                                scale: scale.menu,
                                transition: dropdownTransition,
                            }}
                            transition={dropdownTransition}
                            onExitStart={returnFocusToSearch}
                        >
                        {loading ? (
                            <p className="flex items-center gap-2 p-2 text-sm text-slate-500" role="status">
                                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                                Searching files…
                            </p>
                        ) : error ? (
                            <p className="p-2 text-sm text-error" role="status">
                                Couldn’t load file results. Check your connection and try again.
                            </p>
                        ) : query.trim().length === 0 && history.length > 0 ? (
                            <>
                                <div className="flex items-center justify-between px-2 pb-1">
                                    <p className="text-xs font-semibold text-slate-500">Recent searches</p>
                                    <button
                                        type="button"
                                        className="text-xs text-teal-700 hover:underline"
                                        onClick={clearHistory}
                                    >
                                        Clear history
                                    </button>
                                </div>
                                <ul className="space-y-1">
                                    {history.map((item) => (
                                        <li key={item} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50">
                                            <button
                                                type="button"
                                                className="flex min-w-0 flex-1 items-center gap-3 text-left text-sm text-slate-700"
                                                onClick={() => {
                                                    setQuery(item);
                                                    setVisible(true);
                                                }}
                                            >
                                                <Clock3 className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                                                <span className="truncate">{item}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                                                aria-label={`Remove ${item} from search history`}
                                                onClick={() => removeSearch(item)}
                                            >
                                                <X className="size-4" aria-hidden="true" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        ) : results.length > 0 ? (
                            <ul className="space-y-1">
                            {results.map((file) => (
                                <li
                                    className="flex items-center justify-between"
                                    key={file.$id}
                                >
                                    <button
                                        type="button"
                                        className="flex min-w-0 flex-1 items-center gap-4 text-left"
                                        onClick={() => {
                                            saveSearch(query);
                                            handleClickItem(file);
                                            setVisible(false);
                                        }}
                                    >
                                        <Thumbnail
                                            type={file.type}
                                            extension={file.extension}
                                            url={file.url}
                                            className="size-9 min-w-9"
                                        />
                                        <p className="subtitle-2 line-clamp-1 text-light-100">
                                            {file.name}
                                        </p>
                                    </button>

                                    <FormattedDateTime
                                        date={file.$createdAt}
                                        className="caption line-clamp-1 text-light-200"
                                    />
                                </li>
                            ))}
                            </ul>
                        ) : query.trim().length > 0 ? (
                            <p className="empty-result p-2" role="status">
                                No files found for “{query.trim()}”.
                            </p>
                        ) : (
                            <p className="p-2 text-sm text-slate-500">
                                Type to search your files.
                            </p>
                        )}
                        {query.trim() && !historyMessage && (
                            <p className="px-2 text-xs text-slate-500">
                                Press Enter to save this search to recent searches.
                            </p>
                        )}
                        {historyMessage && (
                            <p className="px-2 text-xs text-teal-700" role="status">{historyMessage}</p>
                        )}
                        </PresenceSurface>
                    )}
                </PresenceGroup>
            </div>
        </div>
    );
};

export default Search;
