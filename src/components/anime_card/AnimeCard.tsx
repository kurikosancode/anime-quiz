import style from "./AnimeCard.module.css";

interface AnimeCardProps {
    animeImage: string;
    animeName: string;
    animeUrl: string;
    onDelete: () => void;
}

function AnimeCard({ animeImage, animeName, animeUrl, onDelete }: AnimeCardProps) {
    return (
        <div className={style.animeCard}>
            <a href={animeUrl} target="_blank" rel="noopener noreferrer">
                <img src={animeImage} alt={animeName} />
                <span className={style.name}>{animeName}</span>
            </a>
            <button
                type="button"
                className={style.deleteButton}
                onClick={onDelete}
                aria-label={`Remove ${animeName}`}
                title="Remove"
            >
                ×
            </button>
        </div>
    );
}

export default AnimeCard;
