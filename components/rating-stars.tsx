import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({
    rating,
    className,
    size = "sm",
}: {
    rating: number;
    className?: string;
    size?: "sm" | "md";
}) {
    const rounded = Math.round(rating);
    const dimension = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

    return (
        <span
            className={cn("inline-flex items-center gap-0.5", className)}
            aria-label={`${rating} out of 5 stars`}
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    className={cn(
                        dimension,
                        star <= rounded ? "fill-[#f2a93b] text-[#f2a93b]" : "text-[#e8e8e5]",
                    )}
                />
            ))}
        </span>
    );
}
