export interface AnimeCharacterNode {
    name?: {
        full?: string | null;
    };
    image?: {
        large?: string | null;
    };
    favourites?: number | null;
}

export interface AniListMediaTitle {
    english?: string | null;
    romaji?: string | null;
    native?: string | null;
}

export interface AniListMedia {
    id?: number;
    title?: AniListMediaTitle;
    synonyms?: string[] | null;
    characters?: {
        nodes?: AnimeCharacterNode[];
    };
}

export interface AniListCharactersResponse {
    data?: {
        Page?: {
            media?: AniListMedia[];
        };
    };
}
