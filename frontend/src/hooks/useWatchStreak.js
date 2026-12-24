import { useMemo } from "react";
import { useAnime } from "../context/AnimeContext.jsx";
import {
    deriveActiveMonths,
    calculateStreak,
    calculateActiveMonths,
} from "../utils/watchStreak";

export default function useWatchStreak() {
    const { animeData, activityLog } = useAnime();

    const activeMonthSet = useMemo(
        () => deriveActiveMonths(animeData, activityLog),
        [animeData, activityLog]
    );

    const streak = useMemo(
        () => calculateStreak(activeMonthSet),
        [activeMonthSet]
    );

    const activeMonths = useMemo(
        () => calculateActiveMonths(activeMonthSet),
        [activeMonthSet]
    );

    return { streak, activeMonths, activeMonthSet };
}