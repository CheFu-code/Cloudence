import React from "react";
import Image from "next/image";
import ImageHoverPreview from "@/components/ImageHoverPreview";
import { cn, getFileIcon, getOptimizedThumbnailUrl } from "@/lib/utils";

interface Props {
    type: string;
    extension: string;
    url?: string;
    imageClassName?: string;
    className?: string;
    previewName?: string;
    previewVersion?: string;
}

export const Thumbnail = ({
    type,
    extension,
    url = "",
    imageClassName,
    className,
    previewName,
    previewVersion,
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

    const thumbnail = (
        <figure className={cn("thumbnail flex !min-w-0 shrink-0 items-center justify-center overflow-hidden", className)}>
            <Image
                src={imageSrc}
                alt={altText}
                width={100}
                height={100}
                sizes="80px"
                unoptimized={isProtected || url.startsWith('blob:')}
                crossOrigin={isProtected ? "use-credentials" : undefined}
                className={cn(
                    shouldGeneratePreview
                        ? "thumbnail-image"
                        : cn("size-8 object-contain", imageClassName)
                )}
            />
        </figure>
    );

    return isImage && url && previewName ? (
        <ImageHoverPreview src={url} name={previewName} version={previewVersion}>
            {thumbnail}
        </ImageHoverPreview>
    ) : thumbnail;

};
export default Thumbnail;
