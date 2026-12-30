import axios from "axios";
import api from "../constants/api";
import type AnimeResultProps from "../props/AnimeResultProps";

interface AniListSearchMedia {
    id: number;
    title?: {
        english?: string | null;
        romaji?: string | null;
    };
    coverImage?: {
        large?: string | null;
    };
    genres?: string[] | null;
}

interface AniListSearchResponse {
    data?: {
        Page?: {
            media?: AniListSearchMedia[];
        };
    };
}

const SEARCH_QUERY = `
  query ($search: String, $perPage: Int) {
    Page(perPage: $perPage) {
      media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
        id
        title { english romaji }
        coverImage { large }
        genres
      }
    }
  }
`;

/**
 * Search anime via AniList (also used for the default "popular" list when the
 * query is empty). Returns [] on any failure so the lobby degrades gracefully.
 */
export async function fetchAnime(query: string, limit: number): Promise<AnimeResultProps[]> {
    try {
        const response = await axios.post<AniListSearchResponse>(
            api.apiUrl,
            {
                query: SEARCH_QUERY,
                variables: { search: query.trim() ? query.trim() : null, perPage: limit },
            },
            { timeout: 10_000 },
        );

        const media = response.data.data?.Page?.media ?? [];
        return media
            .filter((anime) => anime.coverImage?.large)
            .map((anime) => ({
                animeId: anime.id,
                animeName: anime.title?.english || anime.title?.romaji || "Unknown",
                imagePath: anime.coverImage!.large!,
                genres: anime.genres?.join(", ") || "",
                animeUrl: `https://anilist.co/anime/${anime.id}`,
            }));
    } catch {
        return [];
    }
}

export default fetchAnime;
