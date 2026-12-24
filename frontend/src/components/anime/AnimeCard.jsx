import React from "react";
import PosterImage from "../ui/PosterImage.jsx";

export default function AnimeCard({ anime, onClick }) {
  const score = anime.score ? parseFloat(anime.score).toFixed(1) : null;

  const epLabel = anime.episodes === 1 ? "Ep" : "Eps";
  const episodesText = anime.episodes ? `${anime.episodes} ${epLabel}` : "";

  const totalEpisodes = anime.episodes || 0;
  const progress = anime.progress || 0;
  const percent =
    totalEpisodes > 0
      ? Math.min(100, Math.round((progress / totalEpisodes) * 100))
      : 0;

  const isWatching = anime.userStatus === "Watching" && progress > 0;

  return (
    <div
      className="anime-card fade-in"
      onClick={() => onClick?.(anime)}
      style={{ minWidth: 0 }}
    >
      <div className="anime-img-wrapper">
        <PosterImage anime={anime} alt={anime.title} className="anime-cover" />

        {isWatching && (
          <>
            <span className="watching-ep-badge">EP {progress}</span>
            <span className="watching-count-badge">{percent}%</span>

            <div className="watching-edge-progress">
              <div
                className="watching-edge-progress-fill"
                style={{ width: `${percent}%` }}
              />
            </div>
          </>
        )}
      </div>

      <div className="anime-info" style={{ minWidth: 0 }}>
        <div
          className="anime-title"
          title={anime.title}
          style={{
            display: "block",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            WebkitLineClamp: "unset",
            lineClamp: "unset",
            WebkitBoxOrient: "unset",
            minWidth: 0,
            maxWidth: "100%",
          }}
        >
          {anime.title}
        </div>

        <div className="anime-meta">
          <span>{anime.type || "TV"}</span>
          {episodesText && <span>{episodesText}</span>}
        </div>
      </div>
    </div>
  );
}
