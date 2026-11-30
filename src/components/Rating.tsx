import { useState } from "react";
import { Heart, Star } from "lucide-react";
import { setRating, toggleLiked, useStat } from "@/lib/stats";
import { cn } from "@/lib/utils";

/** Keeps clicks on a control from also selecting or playing the row under it. */
const stop = {
  onMouseDown: (e: React.MouseEvent) => e.stopPropagation(),
  onClick: (e: React.MouseEvent) => e.stopPropagation(),
  onDoubleClick: (e: React.MouseEvent) => e.stopPropagation(),
};

export function LikeButton({ path, className, always }: { path: string; className?: string; always?: boolean }) {
  const { liked } = useStat(path);
  return (
    <button
      {...stop}
      aria-label={liked ? "Unlike" : "Like"}
      aria-pressed={!!liked}
      onClick={(e) => {
        e.stopPropagation();
        toggleLiked(path);
      }}
      className={cn(
        "inline-flex items-center justify-center transition-[color,opacity,transform] active:scale-90",
        liked ? "text-brand" : "text-muted-foreground hover:text-foreground",
        !liked && !always && "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100",
        className,
      )}
    >
      <Heart className={cn(liked && "fill-current")} />
    </button>
  );
}

/** Five stars; clicking the current rating clears it. */
export function Stars({ path, className, always }: { path: string; className?: string; always?: boolean }) {
  const rating = useStat(path).rating ?? 0;
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  return (
    <span
      {...stop}
      role="radiogroup"
      aria-label="Rating"
      onMouseLeave={() => setHover(0)}
      className={cn("inline-flex items-center", className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          role="radio"
          aria-checked={rating === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(n)}
          onClick={(e) => {
            e.stopPropagation();
            setRating([path], n);
          }}
          className={cn(
            "inline-flex items-center justify-center transition-colors",
            n <= shown ? "text-brand" : "text-muted-foreground/40",
            !rating && !hover && !always && "opacity-0 group-hover/row:opacity-100",
          )}
        >
          <Star className={cn(n <= shown && "fill-current")} />
        </button>
      ))}
    </span>
  );
}
