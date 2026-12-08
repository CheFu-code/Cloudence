import React from "react";
import Image from "next/image";
import { cn, getFileIcon, getOptimizedThumbnailUrl } from "@/lib/utils";

interface Props {
    type: string;
    extension: string;
    url?: string;
    imageClassName?: string;
    className?: string;
}

export const Thumbnail = ({
    type,
    extension,
    url = "",
    imageClassName,
    className,
}: Props) => {
    // Determine if it's a standard image or a PDF that needs a thumbnail
    const isImage = type === "image" && extension !== "svg";
    const isProtected = /\/cloudence\/files\/[^/]+\/content(?:\?|$)/.test(url);
    const isPdf = extension === "pdf" && !isProtected;
    const shouldGeneratePreview = (isImage || isPdf) && url !== "";

    // Get the Cloudinary URL or fallback to the local SVG icon
    const imageSrc = shouldGeneratePreview
        ? isProtected ? `${url}${url.includes('?') ? '&' : '?'}preview=1` : getOptimizedThumbnailUrl(url, 160, 160, isPdf)
        : getFileIcon(extension, type);

    const altText = extension ? `${extension.toUpperCase()} file preview` : "File preview";

    return (
        <figure className={cn("thumbnail flex !min-w-0 shrink-0 items-center justify-center overflow-hidden", className)}>
            <Image
                src={imageSrc}
                alt={altText}
                width={100}
                height={100}
                sizes="80px"
                unoptimized={isProtected || url.startsWith('blob:')}
                className={cn(
                    shouldGeneratePreview
                        ? "thumbnail-image"
                        : cn("size-8 object-contain", imageClassName)
                )}
            />
        </figure>
    );

};
export default Thumbnail;
